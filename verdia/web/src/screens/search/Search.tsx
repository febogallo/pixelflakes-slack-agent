import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { TopBar } from "../../components/TopBar";
import { Icon, type IconName } from "../../components/Icon";
import { Moss } from "../../components/Moss";
import { Sheet } from "../../components/Sheet";
import { Skeleton } from "../../components/States";
import { PhotoImg } from "../../components/PhotoImg";
import * as api from "../../api/endpoints";
import type { SearchResult } from "../../api/types";
import { getDb } from "../../db/db";
import { getMeta, setMeta } from "../../db/repos/meta";
import { addToWishlist } from "../../domain/wishlistService";
import type { JournalEntry, Plant } from "../../domain/types";
import { useSettings } from "../../state/SettingsContext";
import { useToast } from "../../state/ToastContext";
import { useOnline } from "../../hooks/useOnline";

type Item = SearchResult["items"][number];
const KIND_ICON: Record<Item["kind"], IconName> = { species: "garden", care_tip: "sparkle", disease: "flask" };
const MIN_CHARS = 2;
const DEBOUNCE_MS = 400;

interface Local {
  plants: Plant[];
  journal: Array<{ entry: JournalEntry; plant: Plant }>;
}

async function searchLocal(q: string): Promise<Local> {
  const needle = q.toLowerCase();
  const db = await getDb();
  const plants = (await db.getAll("plants")).filter((p) => !p.archivedAt);
  const byId = new Map(plants.map((p) => [p.id, p]));
  const hit = (s: string | null | undefined) => !!s && s.toLowerCase().includes(needle);
  const journal = (await db.getAll("journal"))
    .filter((j) => hit(j.text) && byId.has(j.plantId))
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .slice(0, 8)
    .map((entry) => ({ entry, plant: byId.get(entry.plantId)! }));
  return { plants: plants.filter((p) => hit(p.nickname) || hit(p.commonName) || hit(p.scientificName) || hit(p.notes)), journal };
}

/** SPEC 2.3 /search: local plants and journal plus the AI-backed explore results. */
export default function Search() {
  const { t } = useTranslation();
  const { settings } = useSettings();
  const toast = useToast();
  const navigate = useNavigate();
  const online = useOnline();
  const [qs] = useSearchParams();
  const [input, setInput] = useState(qs.get("q") ?? "");
  const [query, setQuery] = useState(qs.get("q") ?? "");
  const [local, setLocal] = useState<Local | null>(null);
  const [remote, setRemote] = useState<{ state: "idle" | "loading" | "done" | "error"; items: Item[] }>({ state: "idle", items: [] });
  const [recent, setRecent] = useState<string[]>([]);
  const [sheet, setSheet] = useState<Item | null>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => {
    void getMeta("recentSearches").then((r) => setRecent(r ?? []));
  }, []);

  // debounce the input into `query`
  useEffect(() => {
    const q = input.trim();
    const id = window.setTimeout(() => setQuery(q.length >= MIN_CHARS ? q : ""), q === query ? 0 : DEBOUNCE_MS);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input]);

  const remember = useCallback(async (q: string) => {
    const next = [q, ...((await getMeta("recentSearches")) ?? []).filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 10);
    await setMeta("recentSearches", next);
    setRecent(next);
  }, []);

  const runRemote = useCallback(
    async (q: string) => {
      abort.current?.abort();
      const ac = new AbortController();
      abort.current = ac;
      setRemote({ state: "loading", items: [] });
      try {
        const res = await api.search(q, settings.locale, { signal: ac.signal, timeoutMs: 30_000 });
        setRemote({ state: "done", items: res.result.items });
        void remember(q);
      } catch {
        if (!ac.signal.aborted) setRemote({ state: "error", items: [] });
      }
    },
    [settings.locale, remember],
  );

  useEffect(() => {
    if (!query) {
      abort.current?.abort();
      setLocal(null);
      setRemote({ state: "idle", items: [] });
      return;
    }
    let alive = true;
    void searchLocal(query).then((l) => alive && setLocal(l));
    if (online) void runRemote(query);
    else setRemote({ state: "error", items: [] });
    return () => {
      alive = false;
    };
  }, [query, online, runRemote]);
  useEffect(() => () => abort.current?.abort(), []);

  const wish = async (item: Item) => {
    const { added } = await addToWishlist({ commonName: item.title, scientificName: item.scientificName, source: "search", note: "" });
    setSheet(null);
    toast(added ? t("wishlist.added", { name: item.title }) : t("wishlist.exists", { name: item.title }));
  };

  const localCount = (local?.plants.length ?? 0) + (local?.journal.length ?? 0);
  const noResults = !!query && remote.state === "done" && remote.items.length === 0 && local != null && localCount === 0;

  return (
    <>
      <TopBar title={t("nav.search")} back />
      <div className="page stack">
        <div className="searchbox">
          <Icon name="search" size={20} />
          <input
            type="search"
            className="input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") setQuery(input.trim().length >= MIN_CHARS ? input.trim() : "");
            }}
            placeholder={t("search.placeholder")}
            aria-label={t("search.label")}
            autoFocus
            enterKeyHint="search"
          />
          {input && (
            <button type="button" className="icon-btn" onClick={() => { setInput(""); setQuery(""); }} aria-label={t("search.clear")}>
              <Icon name="close" size={18} />
            </button>
          )}
        </div>

        {!query && (
          <section className="stack" style={{ gap: 8 }}>
            {recent.length > 0 ? (
              <>
                <div className="row row--between">
                  <h2 className="section-title">{t("search.recent")}</h2>
                  <button type="button" className="link-btn" onClick={() => { void setMeta("recentSearches", []); setRecent([]); }}>{t("search.clearRecent")}</button>
                </div>
                <div className="chip-wrap">
                  {recent.map((r) => (
                    <button key={r} type="button" className="chip" onClick={() => { setInput(r); setQuery(r); }}>
                      <Icon name="clock" size={14} /> {r}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <p className="muted center" style={{ marginTop: 24 }}>{t("search.hint")}</p>
            )}
          </section>
        )}

        {query && local && localCount > 0 && (
          <section className="stack" style={{ gap: 8 }} aria-labelledby="s-local">
            <h2 className="section-title" id="s-local">{t("search.inGarden")}</h2>
            <ul className="results">
              {local.plants.map((p) => (
                <li key={p.id}>
                  <Link to={`/plant/${p.id}`} className="result-row">
                    <span className="picker-thumb"><PhotoImg photoId={p.coverPhotoId} alt="" size={20} /></span>
                    <span className="grow"><strong>{p.nickname}</strong><span className="small muted italic" style={{ display: "block" }}>{p.scientificName ?? p.commonName}</span></span>
                    <Icon name="chevron" size={18} />
                  </Link>
                </li>
              ))}
              {local.journal.map(({ entry, plant }) => (
                <li key={entry.id}>
                  <Link to={`/plant/${plant.id}?tab=journal`} className="result-row">
                    <Icon name="book" size={22} />
                    <span className="grow"><strong>{plant.nickname}</strong><span className="small muted" style={{ display: "block" }}>{entry.text}</span></span>
                    <Icon name="chevron" size={18} />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {query && (
          <section className="stack" style={{ gap: 8 }} aria-labelledby="s-explore">
            <h2 className="section-title" id="s-explore">{t("search.explore")}</h2>
            {remote.state === "loading" && <div className="stack" role="status" aria-label={t("common.loading")}><Skeleton h={76} r={18} /><Skeleton h={76} r={18} /></div>}
            {remote.state === "error" && (
              <div className="card card--flat stack" role="alert">
                <p className="small">{online ? t("search.error") : t("common.needsConnection")}</p>
                {online && <button type="button" className="btn btn--sm btn--secondary" onClick={() => void runRemote(query)}>{t("common.retry")}</button>}
              </div>
            )}
            {remote.state === "done" && (
              <ul className="results">
                {remote.items.map((it, i) => (
                  <li key={it.title + i}>
                    <button type="button" className="result-row result-row--card" onClick={() => setSheet(it)}>
                      <Icon name={KIND_ICON[it.kind]} size={24} />
                      <span className="grow" style={{ textAlign: "left" }}>
                        <span className="small muted">{t(`search.kind.${it.kind}`)}</span>
                        <strong style={{ display: "block" }}>{it.title}</strong>
                        <span className="small" style={{ display: "block" }}>{it.summary}</span>
                        {it.tags.length > 0 && <span className="chip-wrap" style={{ marginTop: 6 }}>{it.tags.map((tg) => <span key={tg} className="tag">{tg}</span>)}</span>}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {noResults && (
          <div className="empty" data-testid="no-results">
            <Moss mood="thinking" size={96} decorative />
            <h2>{t("search.nothingTitle")}</h2>
            <p>{t("search.nothingText")}</p>
          </div>
        )}
      </div>

      <Sheet open={!!sheet} onClose={() => setSheet(null)} title={sheet?.title ?? ""}>
        {sheet && (
          <div className="stack">
            {sheet.scientificName && <p className="italic muted">{sheet.scientificName}</p>}
            <p>{sheet.summary}</p>
            {sheet.tags.length > 0 && <div className="chip-wrap">{sheet.tags.map((tg) => <span key={tg} className="tag">{tg}</span>)}</div>}
            {sheet.kind === "species" ? (
              <div className="stack">
                <button type="button" className="btn btn--block" onClick={() => navigate(`/plant/new?species=${encodeURIComponent(sheet.title)}`)}>
                  <Icon name="plus" size={20} /> {t("search.addToGarden")}
                </button>
                <button type="button" className="btn btn--soft btn--block" onClick={() => void wish(sheet)}>
                  <Icon name="heart" size={20} /> {t("scan.identify.addToWishlist")}
                </button>
                <button type="button" className="btn btn--secondary btn--block" onClick={() => navigate(`/scan/toxicity?name=${encodeURIComponent(sheet.scientificName ?? sheet.title)}`)}>
                  <Icon name="paw" size={20} /> {t("search.checkToxicity")}
                </button>
              </div>
            ) : null}
          </div>
        )}
      </Sheet>
    </>
  );
}
