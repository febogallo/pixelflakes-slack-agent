import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Moss } from "../../components/Moss";
import { Icon } from "../../components/Icon";
import { Markdown } from "../../components/Markdown";
import { PhotoImg } from "../../components/PhotoImg";
import { ProposalCard } from "../../components/ProposalCard";
import { Skeleton } from "../../components/States";
import { streamChat } from "../../api/chatStream";
import type { ChatDoneEvent, ChatRequest, ImageInput } from "../../api/types";
import { getDb } from "../../db/db";
import { getPhoto, savePhoto } from "../../db/repos/photos";
import { getPlant, listPlants } from "../../db/repos/plants";
import { getThread, listMessages, listThreads, putMessage, putThread } from "../../db/repos/chat";
import { blobToBase64, processImage, type ProcessedImage } from "../../lib/image";
import { logCare } from "../../domain/care/careService";
import { buildTurns, trimTurns } from "../../domain/chatTurns";
import { loadGardenSummary } from "../../domain/gardenSummary";
import { checkMilestones } from "../../domain/milestones";
import { canUse, consume } from "../../domain/quota";
import { nowISO, today as todayFn, uuid } from "../../domain/dates";
import type { CareLogProposal, ChatMessage, ChatThread } from "../../domain/types";
import { useSettings } from "../../state/SettingsContext";
import { useToast } from "../../state/ToastContext";
import { useOnline } from "../../hooks/useOnline";
import { useLiveQuery } from "../../hooks/useLiveQuery";
import { useQuota } from "../../hooks/useQuota";

const SUGGESTIONS = ["week", "yellow", "pets", "watered"] as const;

interface Draft {
  text: string;
  proposals: CareLogProposal[];
}

async function photoToImage(photoId: string): Promise<ImageInput | null> {
  const p = await getPhoto(photoId);
  if (!p) return null;
  return { mediaType: "image/jpeg", data: await blobToBase64(p.blob) };
}

/** SPEC 2.3 Moss chat: streamed replies, image attach, care-log proposals that only log on Confirm. */
export default function MossChat() {
  const { t } = useTranslation();
  const { settings } = useSettings();
  const toast = useToast();
  const navigate = useNavigate();
  const online = useOnline();
  const { threadId: paramId } = useParams();
  const [qs] = useSearchParams();
  const plantParam = qs.get("plantId");
  const wantFresh = paramId === "new" || (!paramId && !!plantParam);

  const [threadId, setThreadId] = useState<string | null>(null);
  const [resolved, setResolved] = useState(false);
  const threadRef = useRef<string | null>(null);
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState<{ img: ProcessedImage; url: string } | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const resolving = useRef(new Set<string>());
  const endRef = useRef<HTMLDivElement>(null);
  const chatQuota = useQuota("chat");
  const outOfQuota = chatQuota.remaining === 0;

  const messages = useLiveQuery(() => (threadId ? listMessages(threadId) : Promise.resolve([] as ChatMessage[])), [threadId]);
  const plants = useLiveQuery(() => listPlants({ includeArchived: true }), []);
  const plantMap = useMemo(() => new Map((plants.data ?? []).map((p) => [p.id, p])), [plants.data]);

  // Which thread is on screen: the route's, a fresh one, or the most recent.
  useEffect(() => {
    let alive = true;
    (async () => {
      if (paramId && paramId !== "new") {
        if (paramId === threadRef.current) return; // we just created it ourselves: keep the live stream
        const th = await getThread(paramId);
        if (!alive) return;
        if (!th) return navigate("/moss", { replace: true });
        threadRef.current = th.id;
        setThreadId(th.id);
      } else if (wantFresh) {
        threadRef.current = null;
        setThreadId(null);
        if (plantParam) {
          const p = await getPlant(plantParam);
          if (alive && p) setText(t("moss.aboutPlant", { name: p.nickname }));
        }
      } else {
        const latest = (await listThreads())[0];
        if (!alive) return;
        threadRef.current = latest?.id ?? null;
        setThreadId(latest?.id ?? null);
      }
      if (alive) setResolved(true);
    })().catch(() => setResolved(true));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paramId, plantParam]);

  useEffect(() => () => abortRef.current?.abort(), []);
  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo.url);
  }, [photo]);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.data?.length, draft?.text, busy]);

  const list = messages.data ?? [];

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    try {
      const img = await processImage(file);
      if (photo) URL.revokeObjectURL(photo.url);
      setPhoto({ img, url: URL.createObjectURL(img.thumb) });
    } catch {
      toast(t("plant.photoError"));
    }
  };

  /** Runs one assistant turn for the given history and persists the outcome. */
  const runTurn = useCallback(
    async (tid: string, history: ChatMessage[]) => {
      const ac = new AbortController();
      abortRef.current = ac;
      setBusy(true);
      const acc: Draft = { text: "", proposals: [] };
      setDraft({ text: "", proposals: [] });
      let done: ChatDoneEvent | null = null;
      let failure: { code: string; message: string } | null = null;
      try {
        const lastUser = [...history].reverse().find((m) => m.role === "user");
        const lastImage = lastUser?.photoId ? await photoToImage(lastUser.photoId) : null;
        const today = todayFn();
        const req: ChatRequest = {
          messages: trimTurns(buildTurns(history, { lastImage })),
          gardenSummary: await loadGardenSummary(today),
          locale: settings.locale,
          today,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
        };
        await streamChat(
          req,
          {
            onDelta: (e) => {
              acc.text += e.text;
              setDraft({ text: acc.text, proposals: acc.proposals });
            },
            onProposal: (e) => {
              acc.proposals.push({ toolUseId: e.toolUseId, input: e.input, status: "pending", careLogId: null, resolvedAt: null });
            },
            onDone: (e) => {
              done = e;
            },
            onError: (e) => {
              failure = e;
            },
          },
          { signal: ac.signal },
        );
        const base = { id: uuid(), threadId: tid, role: "assistant" as const, photoId: null, createdAt: nowISO() };
        if (done) {
          const d = done as ChatDoneEvent;
          await putMessage({ ...base, text: d.text || acc.text, status: "complete", apiContent: d.apiContent ?? null, proposals: acc.proposals });
          consume("chat");
          void checkMilestones();
        } else if (failure) {
          const f = failure as { code: string; message: string };
          await putMessage({ ...base, text: f.message, status: f.code === "REFUSED" ? "refused" : "error", apiContent: null, proposals: [] });
        } else if (ac.signal.aborted && acc.text.trim()) {
          await putMessage({ ...base, text: acc.text, status: "aborted", apiContent: null, proposals: [] });
        }
        const th = await getThread(tid);
        if (th) await putThread({ ...th, updatedAt: nowISO() });
      } catch {
        await putMessage({ id: uuid(), threadId: tid, role: "assistant", text: "error", photoId: null, createdAt: nowISO(), status: "error", apiContent: null, proposals: [] });
      } finally {
        setDraft(null);
        setBusy(false);
        abortRef.current = null;
      }
    },
    [settings.locale],
  );

  const send = async (override?: string) => {
    const body = (override ?? text).trim();
    const img = override ? null : photo;
    if ((!body && !img) || busy) return;
    if (!online) {
      toast(t("common.needsConnection"));
      return;
    }
    if (!canUse("chat").allowed) return;
    let tid = threadRef.current;
    const content = body || t("moss.photoPrompt");
    if (!tid) {
      const th: ChatThread = { id: uuid(), title: content.slice(0, 40), createdAt: nowISO(), updatedAt: nowISO() };
      await putThread(th);
      tid = th.id;
      threadRef.current = tid;
      setThreadId(tid);
      navigate(`/moss/${tid}`, { replace: true });
    }
    let photoId: string | null = null;
    if (img) photoId = (await savePhoto(img.img, null)).id;
    setText("");
    setPhoto(null);
    await putMessage({ id: uuid(), threadId: tid, role: "user", text: content, photoId, createdAt: nowISO(), status: "complete", apiContent: null, proposals: [] });
    const th = await getThread(tid);
    if (th) await putThread({ ...th, updatedAt: nowISO() });
    await runTurn(tid, await listMessages(tid));
  };

  const retry = async (failed: ChatMessage) => {
    if (!threadRef.current || busy) return;
    await (await getDb()).delete("chatMessages", failed.id);
    const tid = threadRef.current;
    await runTurn(tid, await listMessages(tid));
  };

  const stop = () => abortRef.current?.abort();

  const resolveProposal = async (messageId: string, toolUseId: string, status: "confirmed" | "declined") => {
    // A double tap must not log twice: one resolution per proposal at a time.
    if (resolving.current.has(toolUseId)) return;
    resolving.current.add(toolUseId);
    try {
      await resolveProposalOnce(messageId, toolUseId, status);
    } finally {
      resolving.current.delete(toolUseId);
    }
  };
  const resolveProposalOnce = async (messageId: string, toolUseId: string, status: "confirmed" | "declined") => {
    const db = await getDb();
    const cur = await db.get("chatMessages", messageId);
    const idx = cur?.proposals.findIndex((p) => p.toolUseId === toolUseId) ?? -1;
    if (!cur || idx < 0 || cur.proposals[idx].status !== "pending") return;
    const prop = cur.proposals[idx];
    let careLogId: string | null = null;
    if (status === "confirmed") {
      const plant = await getPlant(prop.input.plantId);
      if (!plant) {
        toast(t("moss.proposal.plantMissing"));
        return;
      }
      setConfirming(toolUseId);
      try {
        const today = todayFn();
        const d = /^\d{4}-\d{2}-\d{2}$/.test(prop.input.date) && prop.input.date <= today ? prop.input.date : today;
        const res = await logCare(plant.id, prop.input.careType, { forDate: d, note: prop.input.note, source: "chat" });
        careLogId = res.log.id;
      } catch {
        toast(t("errors.generic"));
        setConfirming(null);
        return;
      }
      setConfirming(null);
    }
    // Re-read: another proposal on the same message may have been resolved while logCare ran;
    // writing the stale copy would flip it back to "pending" (and allow logging it twice).
    const fresh = (await db.get("chatMessages", messageId)) ?? cur;
    const proposals = fresh.proposals.map((p) => (p.toolUseId === toolUseId ? { ...p, status, careLogId, resolvedAt: nowISO() } : p));
    await putMessage({ ...fresh, proposals });
    if (status === "confirmed") toast(t("moss.proposal.loggedToast"));
  };

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void send();
    }
  };

  const lastMsg = list[list.length - 1];
  const empty = resolved && !messages.loading && list.length === 0 && !draft;

  return (
    <>
      <header className="topbar">
        <Moss mood={busy ? "thinking" : "happy"} size={40} decorative />
        <h1 className="topbar__title">Moss</h1>
        <div className="topbar__actions">
          <Link to="/moss/new" className="icon-btn" aria-label={t("moss.newThread")}>
            <Icon name="plus" />
          </Link>
          <Link to="/moss/history" className="icon-btn" aria-label={t("moss.history")}>
            <Icon name="list" />
          </Link>
        </div>
      </header>

      <div className="page chat">
        {!resolved ? (
          <div className="stack"><Skeleton h={56} r={18} /><Skeleton h={80} r={18} /></div>
        ) : empty ? (
          <div className="chat__empty">
            <Moss mood="happy" size={104} decorative hop />
            <h2>{t("moss.emptyTitle")}</h2>
            <p className="muted">{t("moss.emptyText")}</p>
            <div className="chip-wrap" style={{ justifyContent: "center" }}>
              {SUGGESTIONS.map((s) => (
                <button key={s} type="button" className="chip" onClick={() => void send(t(`moss.suggest.${s}`))} disabled={!online || outOfQuota}>
                  {t(`moss.suggest.${s}`)}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="chat__log" role="log" aria-live="polite" aria-label={t("moss.log")} data-testid="chat-log">
            {list.map((m) => (
              <div key={m.id} className={"msg msg--" + m.role}>
                {m.role === "user" ? (
                  <div className="bubble bubble--user">
                    {m.photoId && <PhotoImg photoId={m.photoId} variant="thumb" alt={t("moss.yourPhoto")} className="bubble__photo" size={28} />}
                    <p className="bubble__text">{m.text}</p>
                  </div>
                ) : m.status === "error" || m.status === "refused" ? (
                  <div className="bubble bubble--assistant bubble--error" role="alert">
                    <p>{m.status === "refused" ? t("errors.refused") : t("moss.error")}</p>
                    {m.status === "error" && m === lastMsg && (
                      <button type="button" className="btn btn--sm btn--secondary" onClick={() => void retry(m)} disabled={busy || !online}>
                        {t("common.retry")}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="bubble bubble--assistant">
                    <Markdown text={m.text} />
                    {m.status === "aborted" && <p className="small muted">{t("moss.stopped")}</p>}
                    {m.proposals.map((p) => {
                      const plant = plantMap.get(p.input.plantId);
                      return (
                        <ProposalCard
                          key={p.toolUseId}
                          proposal={p}
                          plantName={plant?.nickname ?? null}
                          plantMissing={plants.data != null && !plant}
                          busy={confirming === p.toolUseId}
                          onConfirm={() => void resolveProposal(m.id, p.toolUseId, "confirmed")}
                          onDecline={() => void resolveProposal(m.id, p.toolUseId, "declined")}
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
            {draft && (
              <div className="msg msg--assistant">
                <div className="bubble bubble--assistant" aria-busy="true">
                  {draft.text ? (
                    <Markdown text={draft.text} />
                  ) : (
                    <span className="typing" role="status" aria-label={t("moss.typing")}>
                      <i /><i /><i />
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
        <div ref={endRef} />

        <div className="composer">
          {outOfQuota && (
            <div className="banner banner--warn" data-testid="chat-paywall">
              <Icon name="crown" size={20} />
              <div>
                <strong>{t("premium.reason.chat", { count: 15 })}</strong>
                <Link to="/premium?reason=chat" className="btn btn--sm btn--accent" style={{ marginTop: 8 }}>{t("profile.goPremium")}</Link>
              </div>
            </div>
          )}
          {photo && (
            <div className="composer__photo">
              <img src={photo.url} alt={t("moss.attached")} />
              <button type="button" className="thumbs__x" onClick={() => setPhoto(null)} aria-label={t("moss.removePhoto")}>
                <Icon name="close" size={14} strokeWidth={3} />
              </button>
            </div>
          )}
          <div className="composer__row">
            <label className={"icon-btn icon-btn--filled" + (busy || outOfQuota ? " is-disabled" : "")} aria-label={t("moss.attach")}>
              <Icon name="camera" />
              <input type="file" accept="image/*" className="sr-only" data-testid="chat-photo-input" disabled={busy || outOfQuota} onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                void pickPhoto(f);
              }} />
            </label>
            <textarea
              className="input composer__input"
              rows={1}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={onKey}
              placeholder={t("moss.placeholder")}
              aria-label={t("moss.messageLabel")}
              maxLength={4000}
              disabled={outOfQuota}
            />
            {busy ? (
              <button type="button" className="btn btn--secondary" onClick={stop}>{t("moss.stop")}</button>
            ) : (
              <button type="button" className="btn" onClick={() => void send()} disabled={(!text.trim() && !photo) || !online || outOfQuota} title={!online ? t("common.needsConnection") : undefined}>
                {t("moss.send")}
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
