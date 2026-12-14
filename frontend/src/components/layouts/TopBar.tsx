import { Menu } from "@base-ui/react/menu";
import { LuChartColumn, LuLogOut, LuSearch, LuSettings, LuTicket } from "react-icons/lu";
import { NavLink, useNavigate } from "react-router";

import { useAuth } from "../../context/AuthContext";
import { t } from "../../i18n";
import CharAvatar from "../cards/CharAvatar";
import LanguageSwitcher from "../ui/LanguageSwitcher";
import Logo from "../ui/Logo";
import { ThemeToggle } from "../ui/ThemeSwitcher";
import { MENU } from "./menu";

const menuItem =
  "flex h-10 cursor-pointer items-center gap-2.5 rounded-lg px-3 text-sm text-ink outline-none select-none data-highlighted:bg-surface-2";

/**
 * The app's header. Phones show only the logo (sections are in the bottom tab bar);
 * wider screens get the sections as tabs across the top instead of an admin-style
 * sidebar, with search, language, theme and the account menu on the right.
 */
export default function TopBar({ onOpenCommand }: { onOpenCommand: () => void }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const name = user?.full_name || user?.email || "";
  // Settings and the Pass live in the account menu on wide screens; phones reach them
  // through the tab bar and Settings.
  const sections = MENU.filter((item) => !item.account);

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-canvas/92 backdrop-blur-xl backdrop-saturate-150">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4 sm:px-6 lg:h-16 lg:px-10">
        <Logo />

        <nav aria-label={t("nav.main")} className="hidden h-full min-w-0 items-stretch gap-0.5 lg:flex xl:gap-1">
          {sections.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end
              className={({ isActive }) =>
                `-mb-px flex items-center border-b-2 px-2 text-[0.9375rem] whitespace-nowrap transition-colors xl:px-3 ${
                  isActive ? "border-primary font-semibold text-ink" : "border-transparent text-muted hover:text-ink"
                }`
              }
            >
              {t(item.label)}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto hidden items-center gap-2 lg:flex">
          <button
            type="button"
            onClick={onOpenCommand}
            aria-label={t("nav.goTo")}
            className="flex h-9 cursor-pointer items-center gap-2 rounded-md bg-surface-2 px-3 text-sm text-muted ring-1 ring-line hover:text-ink"
          >
            <LuSearch aria-hidden="true" />
            {/* Seven sections leave no room for the label on narrower desktops. */}
            <span className="hidden whitespace-nowrap 2xl:inline">{t("nav.goTo")}</span>
            <kbd className="font-sans text-xs 2xl:ml-3">⌘K</kbd>
          </button>
          <LanguageSwitcher size="sm" short />
          <ThemeToggle />

          <Menu.Root>
            <Menu.Trigger
              className="ml-1 flex cursor-pointer items-center rounded-full outline-offset-2"
              aria-label={t("nav.account", { name })}
            >
              <CharAvatar fullName={name} className="h-9 w-9 text-sm" />
            </Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner sideOffset={8} align="end" className="z-50 outline-none">
                <Menu.Popup className="min-w-56 origin-[var(--transform-origin)] rounded-lg bg-surface p-1.5 shadow-popover ring-1 ring-line outline-none transition-[scale,opacity] duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
                  <p className="truncate px-3 pt-2 pb-2.5 text-sm font-semibold">{name}</p>
                  <Menu.Separator className="mx-1 mb-1 h-px bg-line" />
                  {user?.is_staff && (
                    <Menu.Item className={menuItem} onClick={() => navigate("/stats")}>
                      <LuChartColumn className="text-muted" aria-hidden="true" />
                      {t("stats.title")}
                    </Menu.Item>
                  )}
                  <Menu.Item className={menuItem} onClick={() => navigate("/pass")}>
                    <LuTicket className="text-muted" aria-hidden="true" />
                    {t("menu.pass")}
                  </Menu.Item>
                  <Menu.Item className={menuItem} onClick={() => navigate("/settings")}>
                    <LuSettings className="text-muted" aria-hidden="true" />
                    {t("menu.settings")}
                  </Menu.Item>
                  <Menu.Item
                    className={menuItem}
                    onClick={() => {
                      logout();
                      navigate("/login");
                    }}
                  >
                    <LuLogOut className="text-muted" aria-hidden="true" />
                    {t("menu.logout")}
                  </Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </div>
      </div>
    </header>
  );
}
