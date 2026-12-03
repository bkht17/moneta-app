import { LuLogOut } from "react-icons/lu";
import { NavLink, useNavigate } from "react-router";

import { useAuth } from "../../context/AuthContext";
import { t } from "../../i18n";
import CharAvatar from "../cards/CharAvatar";
import LanguageSwitcher from "../ui/LanguageSwitcher";
import { ThemeToggle } from "../ui/ThemeSwitcher";
import Logo from "../ui/Logo";
import { MENU } from "./menu";

/** Desktop sidebar: navigation on top, the signed-in person at the bottom. */
export default function SideMenu({ onOpenCommand }: { onOpenCommand: () => void }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const name = user?.full_name || user?.email || "";

  return (
    <aside className="sticky top-0 flex h-screen w-60 flex-col border-r border-line bg-surface/60 px-3 py-5 backdrop-blur-xl">
      <div className="px-3 pb-5">
        <Logo />
      </div>

      <button
        type="button"
        onClick={onOpenCommand}
        className="mb-4 flex h-9 cursor-pointer items-center justify-between rounded-[10px] bg-surface-2 px-3 text-sm text-faint ring-1 ring-line hover:text-muted"
      >
        {t("nav.goTo")}
        <kbd className="font-sans text-xs">⌘K</kbd>
      </button>

      <nav aria-label={t("nav.main")} className="flex flex-col gap-0.5">
        {MENU.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end
            className={({ isActive }) =>
              `flex h-10 items-center gap-3 rounded-[10px] px-3 text-[0.9375rem] transition-colors ${
                isActive ? "bg-primary-soft font-semibold text-primary" : "text-ink hover:bg-surface-2"
              }`
            }
          >
            <item.icon className="text-lg" aria-hidden="true" />
            {t(item.label)}
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto flex items-center gap-2 px-1 pb-3">
        <LanguageSwitcher size="sm" short className="min-w-0 flex-1" />
        <ThemeToggle />
      </div>

      <div className="flex items-center gap-3 rounded-xl px-3 py-2">
        <CharAvatar fullName={name} className="h-9 w-9 text-sm" />
        <p className="min-w-0 grow truncate text-sm font-medium">{name}</p>
        <button
          type="button"
          className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-ink"
          aria-label={t("menu.logout")}
          title={t("menu.logout")}
          onClick={() => {
            logout();
            navigate("/login");
          }}
        >
          <LuLogOut />
        </button>
      </div>
    </aside>
  );
}
