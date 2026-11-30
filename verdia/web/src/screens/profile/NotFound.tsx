import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { EmptyState } from "../../components/States";

export default function NotFound() {
  const { t } = useTranslation();
  return (
    <div className="page" style={{ paddingTop: 60 }}>
      <EmptyState mood="worried" title={t("notFound.title")} text={t("notFound.text")}>
        <Link to="/" className="btn">{t("notFound.home")}</Link>
      </EmptyState>
    </div>
  );
}
