import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { TopBar } from "../../components/TopBar";
import { EmptyState, ErrorState, SkeletonList } from "../../components/States";
import { PhotoImg } from "../../components/PhotoImg";
import { Icon } from "../../components/Icon";
import { Moss } from "../../components/Moss";
import { Sheet } from "../../components/Sheet";
import { useLiveQuery } from "../../hooks/useLiveQuery";
import { getDb } from "../../db/db";
import { listMemories, putMemory } from "../../db/repos/memories";
import { nowISO, today as todayFn, uuid } from "../../domain/dates";
import { fmtDate } from "../../lib/format";
import { useToast } from "../../state/ToastContext";

/** SPEC 2.3 /memories: milestone and chapter cards, plus "New chapter". */
export default function Memories() {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const memories = useLiveQuery(() => listMemories(), []);
  const photos = useLiveQuery(async () => {
    const all = await (await getDb()).getAll("photos");
    return all.sort((a, b) => (a.takenAt < b.takenAt ? 1 : -1)).slice(0, 30).map((p) => ({ id: p.id, plantId: p.plantId }));
  }, []);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [date, setDate] = useState(todayFn());
  const [picked, setPicked] = useState<string[]>([]);
  const [titleErr, setTitleErr] = useState(false);

  const togglePhoto = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id].slice(0, 6)));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setTitleErr(true);
      document.getElementById("m-title")?.focus();
      return;
    }
    const plantIds = [...new Set((photos.data ?? []).filter((p) => picked.includes(p.id) && p.plantId).map((p) => p.plantId as string))];
    await putMemory({
      id: uuid(),
      kind: "chapter",
      milestoneKey: null,
      title: title.trim(),
      body: body.trim(),
      date: date || todayFn(),
      plantIds,
      photoIds: picked,
      coverPhotoId: picked[0] ?? null,
      createdAt: nowISO(),
      lastSharedAt: null,
    });
    setOpen(false);
    setTitle("");
    setBody("");
    setPicked([]);
    setTitleErr(false);
    toast(t("memories.created"));
  };

  return (
    <>
      <TopBar
        title={t("profile.memories")}
        back
        actions={
          <button type="button" className="icon-btn" onClick={() => setOpen(true)} aria-label={t("memories.newChapter")}>
            <Icon name="plus" />
          </button>
        }
      />
      <div className="page stack">
        {memories.loading && !memories.data ? (
          <SkeletonList rows={3} h={160} />
        ) : memories.error ? (
          <ErrorState onRetry={memories.reload} />
        ) : memories.data && memories.data.length === 0 ? (
          <EmptyState mood="happy" title={t("memories.emptyTitle")} text={t("memories.emptyText")}>
            <Link to="/plant/new" className="btn">{t("today.addManually")}</Link>
            <button type="button" className="btn btn--secondary" onClick={() => setOpen(true)}>{t("memories.newChapter")}</button>
          </EmptyState>
        ) : (
          <ul className="memgrid">
            {memories.data?.map((m) => (
              <li key={m.id}>
                <Link to={`/memories/${m.id}`} className="memcard">
                  <div className="memcard__cover">
                    {m.coverPhotoId ? <PhotoImg photoId={m.coverPhotoId} alt="" size={30} /> : <Moss mood="celebrating" size={72} decorative />}
                    <span className={"tag memcard__kind" + (m.kind === "milestone" ? " tag--clay" : "")}>{t(`memories.kind.${m.kind}`)}</span>
                  </div>
                  <div className="memcard__body">
                    <strong className="memcard__title">{m.title}</strong>
                    <span className="small muted">{fmtDate(m.date, i18n.language, { day: "numeric", month: "short", year: "numeric" })}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Sheet open={open} onClose={() => setOpen(false)} title={t("memories.newChapter")}>
        <form className="stack" onSubmit={submit} noValidate>
          <div className="field">
            <label htmlFor="m-title">{t("memories.titleLabel")}</label>
            <input id="m-title" className="input" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} aria-invalid={titleErr} aria-describedby={titleErr ? "m-title-err" : undefined} />
            {titleErr && <span id="m-title-err" className="field__error" role="alert">{t("memories.titleError")}</span>}
          </div>
          <div className="field">
            <label htmlFor="m-body">{t("memories.bodyLabel")}</label>
            <textarea id="m-body" className="input" rows={3} maxLength={400} value={body} onChange={(e) => setBody(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="m-date">{t("memories.dateLabel")}</label>
            <input id="m-date" type="date" className="input" value={date} max={todayFn()} onChange={(e) => setDate(e.target.value)} />
          </div>
          <fieldset className="fieldset">
            <legend>{t("memories.photosLabel")}</legend>
            {photos.data && photos.data.length === 0 ? (
              <p className="small muted">{t("memories.noPhotos")}</p>
            ) : (
              <ul className="photopick">
                {(photos.data ?? []).map((p, i) => (
                  <li key={p.id}>
                    <button type="button" className="photopick__btn" aria-pressed={picked.includes(p.id)} onClick={() => togglePhoto(p.id)} aria-label={t("memories.photoN", { n: i + 1 })}>
                      <PhotoImg photoId={p.id} alt="" size={20} />
                      {picked.includes(p.id) && <span className="photopick__tick"><Icon name="check" size={16} strokeWidth={3} /></span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </fieldset>
          <div className="form-actions">
            <button type="submit" className="btn">{t("common.save")}</button>
            <button type="button" className="btn btn--secondary" onClick={() => setOpen(false)}>{t("common.cancel")}</button>
          </div>
        </form>
      </Sheet>
    </>
  );
}
