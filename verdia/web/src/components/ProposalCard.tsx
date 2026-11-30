import { Trans, useTranslation } from "react-i18next";
import type { CareLogProposal } from "../domain/types";
import { addDays, today as todayFn } from "../domain/dates";
import { fmtDate } from "../lib/format";
import { Icon } from "./Icon";

/** Chat care-log proposal (SPEC 2.3): nothing is logged until Confirm. */
export function ProposalCard({
  proposal,
  plantName,
  plantMissing,
  busy,
  onConfirm,
  onDecline,
}: {
  proposal: CareLogProposal;
  plantName: string | null;
  plantMissing: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onDecline: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { input, status } = proposal;
  const today = todayFn();
  const dateLabel =
    input.date === today ? t("moss.proposal.today") : input.date === addDays(today, -1) ? t("moss.proposal.yesterday") : fmtDate(input.date, i18n.language);
  return (
    <div className={"proposal proposal--" + status} data-testid="proposal-card" role="group" aria-label={t("moss.proposal.label")}>
      <div className="proposal__head">
        <Icon name="check" size={18} strokeWidth={2.6} />
        <p>
          <Trans
            i18nKey="moss.proposal.ask"
            values={{ type: t(`moss.proposal.type.${input.careType}`), plant: plantName ?? t("moss.proposal.unknownPlant"), date: dateLabel }}
            components={{ b: <strong /> }}
          />
        </p>
      </div>
      {input.note && <p className="proposal__note small muted">{input.note}</p>}
      {status === "pending" && plantMissing && <p className="proposal__state proposal__state--warn">{t("moss.proposal.plantMissing")}</p>}
      {status === "pending" ? (
        <div className="proposal__actions">
          <button type="button" className="btn btn--sm" onClick={onConfirm} disabled={busy || plantMissing}>
            {t("moss.proposal.confirm")}
          </button>
          <button type="button" className="btn btn--sm btn--secondary" onClick={onDecline} disabled={busy}>
            {t("moss.proposal.decline")}
          </button>
        </div>
      ) : (
        <p className="proposal__state" role="status">
          {status === "confirmed" ? t("moss.proposal.logged") : t("moss.proposal.dismissed")}
        </p>
      )}
    </div>
  );
}
