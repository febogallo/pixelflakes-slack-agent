import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { TopBar } from "../../components/TopBar";
import { EmptyState, ErrorState, SkeletonList } from "../../components/States";
import { ConfirmSheet } from "../../components/Sheet";
import { Icon } from "../../components/Icon";
import { useLiveQuery } from "../../hooks/useLiveQuery";
import { deleteThread, listThreads } from "../../db/repos/chat";
import type { ChatThread } from "../../domain/types";
import { fmtDate } from "../../lib/format";
import { localDateOfISO } from "../../domain/dates";
import { useToast } from "../../state/ToastContext";

export default function ChatHistory() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const toast = useToast();
  const threads = useLiveQuery(() => listThreads(), []);
  const [del, setDel] = useState<ChatThread | null>(null);

  return (
    <>
      <TopBar title={t("moss.history")} backTo="/moss" actions={<Link to="/moss/new" className="icon-btn" aria-label={t("moss.newThread")}><Icon name="plus" /></Link>} />
      <div className="page stack">
        {threads.loading && !threads.data ? (
          <SkeletonList rows={4} h={64} />
        ) : threads.error ? (
          <ErrorState onRetry={threads.reload} />
        ) : threads.data && threads.data.length === 0 ? (
          <EmptyState mood="happy" title={t("moss.historyEmpty.title")} text={t("moss.historyEmpty.text")}>
            <Link to="/moss/new" className="btn">{t("moss.newThread")}</Link>
          </EmptyState>
        ) : (
          <ul className="history">
            {threads.data?.map((th) => (
              <li key={th.id} className="history__item">
                <button type="button" className="history__row" onClick={() => navigate(`/moss/${th.id}`)}>
                  <Icon name="chat" size={22} />
                  <span className="grow" style={{ textAlign: "left" }}>
                    <strong className="truncate" style={{ display: "block" }}>{th.title}</strong>
                    <span className="small muted">{fmtDate(localDateOfISO(th.updatedAt), i18n.language)}</span>
                  </span>
                </button>
                <button type="button" className="icon-btn" onClick={() => setDel(th)} aria-label={t("moss.deleteThread", { title: th.title })}>
                  <Icon name="trash" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <ConfirmSheet
        open={!!del}
        danger
        title={t("moss.deleteTitle")}
        text={t("moss.deleteText")}
        confirmLabel={t("moss.deleteConfirm")}
        onCancel={() => setDel(null)}
        onConfirm={async () => {
          if (del) await deleteThread(del.id);
          setDel(null);
          toast(t("moss.deleted"));
        }}
      />
    </>
  );
}
