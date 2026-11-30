import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { TopBar } from "../../components/TopBar";
import { EmptyState, ErrorState, Skeleton } from "../../components/States";
import { PhotoImg } from "../../components/PhotoImg";
import { Icon } from "../../components/Icon";
import { Moss } from "../../components/Moss";
import { ConfirmSheet } from "../../components/Sheet";
import { useLiveQuery } from "../../hooks/useLiveQuery";
import { deleteMemory, getMemory, putMemory } from "../../db/repos/memories";
import { getPhoto } from "../../db/repos/photos";
import { renderShareCard, shareOrDownload } from "../../lib/shareCard";
import { fmtDate } from "../../lib/format";
import { nowISO } from "../../domain/dates";
import { useToast } from "../../state/ToastContext";

/** SPEC 2.3 /memories/:id: big card plus Share (1080x1350 PNG via canvas). */
export default function MemoryDetail() {
  const { t, i18n } = useTranslation();
  const { memoryId } = useParams();
  const toast = useToast();
  const navigate = useNavigate();
  const mem = useLiveQuery(() => (memoryId ? getMemory(memoryId) : Promise.resolve(undefined)), [memoryId]);
  const [sharing, setSharing] = useState(false);
  const [del, setDel] = useState(false);

  if (mem.loading && !mem.data) {
    return (
      <>
        <TopBar title={t("profile.memories")} backTo="/memories" />
        <div className="page stack"><Skeleton h={300} r={26} /><Skeleton h={48} /></div>
      </>
    );
  }
  if (mem.error) {
    return (
      <>
        <TopBar title={t("profile.memories")} backTo="/memories" />
        <ErrorState onRetry={mem.reload} />
      </>
    );
  }
  const m = mem.data;
  if (!m) {
    return (
      <>
        <TopBar title={t("profile.memories")} backTo="/memories" />
        <EmptyState mood="worried" title={t("memories.notFound")}>
          <Link to="/memories" className="btn">{t("memories.back")}</Link>
        </EmptyState>
      </>
    );
  }

  const dateLabel = fmtDate(m.date, i18n.language, { day: "numeric", month: "long", year: "numeric" });

  const share = async () => {
    setSharing(true);
    try {
      const cover = m.coverPhotoId ? ((await getPhoto(m.coverPhotoId))?.blob ?? null) : null;
      const blob = await renderShareCard({ title: m.title, body: m.body, dateLabel, cover, badge: t(`memories.kind.${m.kind}`) });
      const out = await shareOrDownload(blob, `verdia-${m.id.slice(0, 8)}.png`, m.title, m.body);
      if (out !== "cancelled") {
        await putMemory({ ...m, lastSharedAt: nowISO() });
        toast(out === "shared" ? t("memories.shared") : t("memories.downloaded"));
      }
    } catch {
      toast(t("memories.shareError"));
    } finally {
      setSharing(false);
    }
  };

  const extra = m.photoIds.filter((id) => id !== m.coverPhotoId);

  return (
    <>
      <TopBar title={t("profile.memories")} backTo="/memories" actions={<button type="button" className="icon-btn" onClick={() => setDel(true)} aria-label={t("memories.delete")}><Icon name="trash" /></button>} />
      <div className="page stack">
        <article className="memhero" data-testid="memory-card">
          <div className="memhero__cover">
            {m.coverPhotoId ? <PhotoImg photoId={m.coverPhotoId} variant="full" alt={t("memories.coverAlt", { title: m.title })} size={44} /> : <Moss mood="celebrating" size={140} decorative />}
            <span className={"tag memcard__kind" + (m.kind === "milestone" ? " tag--clay" : "")}>{t(`memories.kind.${m.kind}`)}</span>
          </div>
          <div className="memhero__body">
            <h2>{m.title}</h2>
            <p className="small muted">{dateLabel}</p>
            {m.body && <p>{m.body}</p>}
          </div>
          <div className="memhero__brand" aria-hidden="true"><Moss mood="happy" size={28} decorative /> Verdia</div>
        </article>

        {extra.length > 0 && (
          <ul className="photopick photopick--view" aria-label={t("memories.photosLabel")}>
            {extra.map((id, i) => <li key={id}><PhotoImg photoId={id} alt={t("memories.photoN", { n: i + 2 })} size={20} /></li>)}
          </ul>
        )}

        <button type="button" className="btn btn--block" onClick={share} disabled={sharing}>
          <Icon name="upload" size={20} /> {sharing ? t("memories.preparing") : t("memories.share")}
        </button>
        {m.lastSharedAt && <p className="small muted center">{t("memories.lastShared", { date: fmtDate(m.lastSharedAt.slice(0, 10), i18n.language) })}</p>}
      </div>
      <ConfirmSheet
        open={del}
        danger
        title={t("memories.deleteTitle")}
        text={t("memories.deleteText")}
        confirmLabel={t("memories.delete")}
        onCancel={() => setDel(false)}
        onConfirm={async () => {
          await deleteMemory(m.id);
          toast(t("memories.deleted"));
          navigate("/memories", { replace: true });
        }}
      />
    </>
  );
}
