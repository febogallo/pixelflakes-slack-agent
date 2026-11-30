import type { ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Icon } from "./Icon";

export function TopBar({
  title,
  back,
  backTo,
  actions,
  search,
  small,
}: {
  title: string;
  back?: boolean;
  backTo?: string;
  actions?: ReactNode;
  search?: boolean;
  small?: boolean;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <header className="topbar">
      {(back || backTo) && (
        <button
          type="button"
          className="icon-btn"
          aria-label={t("common.back")}
          onClick={() => (backTo ? navigate(backTo) : window.history.length > 1 ? navigate(-1) : navigate("/"))}
        >
          <Icon name="back" />
        </button>
      )}
      <h1 className={"topbar__title" + (small ? " topbar__title--small" : "")}>{title}</h1>
      <div className="topbar__actions">
        {actions}
        {search && (
          <Link to="/search" className="icon-btn" aria-label={t("nav.search")}>
            <Icon name="search" />
          </Link>
        )}
      </div>
    </header>
  );
}
