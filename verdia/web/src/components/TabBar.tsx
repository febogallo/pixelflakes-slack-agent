import { NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Icon, type IconName } from "./Icon";

const TABS: Array<{ to: string; key: string; icon: IconName; end?: boolean; scan?: boolean }> = [
  { to: "/", key: "today", icon: "today", end: true },
  { to: "/garden", key: "garden", icon: "garden" },
  { to: "/scan", key: "scan", icon: "scan", scan: true },
  { to: "/moss", key: "moss", icon: "chat" },
  { to: "/profile", key: "profile", icon: "profile" },
];

export function TabBar() {
  const { t } = useTranslation();
  return (
    <nav className="tabbar" aria-label={t("nav.main")}>
      {TABS.map((tab) => (
        <NavLink key={tab.to} to={tab.to} end={tab.end} className={"tab" + (tab.scan ? " tab--scan" : "")}>
          {tab.scan ? (
            <>
              <span className="tab__orb">
                <Icon name={tab.icon} size={28} strokeWidth={2.2} />
              </span>
              <span className="tab__label">{t(`nav.${tab.key}`)}</span>
            </>
          ) : (
            <>
              <Icon name={tab.icon} size={24} />
              <span className="tab__label">{t(`nav.${tab.key}`)}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
