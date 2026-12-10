import { NavLink } from "react-router";

import { t } from "../../i18n";
import { TAB_BAR } from "./menu";

/**
 * Top-level navigation on phones and tablets: a bottom tab bar within thumb reach
 * instead of a hamburger menu, so every section is one tap away and always visible.
 */
export default function TabBar() {
  return (
    <nav
      aria-label={t("nav.main")}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl backdrop-saturate-150 lg:hidden"
    >
      <ul className="mx-auto flex max-w-xl">
        {TAB_BAR.map((item) => (
          <li key={item.path} className="flex-1">
            <NavLink
              to={item.path}
              end
              className={({ isActive }) =>
                `flex min-h-14 flex-col items-center justify-center gap-0.5 pt-1.5 pb-1 text-[0.6875rem] font-medium transition-colors ${
                  isActive ? "text-primary" : "text-muted hover:text-ink"
                }`
              }
            >
              <item.icon className="text-[1.375rem]" aria-hidden="true" />
              {t(item.short ?? item.label)}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
