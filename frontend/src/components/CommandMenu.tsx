import { Command } from "cmdk";
import { useEffect } from "react";
import { LuLogOut } from "react-icons/lu";
import { useNavigate } from "react-router";

import { useAuth } from "../context/AuthContext";
import { t } from "../i18n";
import { MENU } from "./layouts/menu";

const itemClass =
  "flex h-11 cursor-pointer items-center gap-3 rounded-[10px] px-3 text-[0.9375rem] text-ink data-[selected=true]:bg-primary-soft data-[selected=true]:text-primary";

/** ⌘K / Ctrl+K: jump to any section or log out without reaching for the mouse. */
export default function CommandMenu({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const navigate = useNavigate();
  const { logout } = useAuth();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  const run = (action: () => void) => {
    onOpenChange(false);
    action();
  };

  return (
    <Command.Dialog
      open={open}
      onOpenChange={onOpenChange}
      label={t("nav.goToLabel")}
      overlayClassName="fixed inset-0 z-50 bg-black/30"
      contentClassName="fixed top-[18vh] left-1/2 z-50 w-[min(32rem,calc(100vw-2rem))] -translate-x-1/2 overflow-hidden rounded-[20px] bg-surface shadow-2xl ring-1 ring-line"
    >
      <Command.Input
        placeholder={t("nav.goTo")}
        className="h-14 w-full border-b border-line bg-transparent px-5 text-[1.0625rem] text-ink outline-none placeholder:text-faint"
      />
      <Command.List className="max-h-80 overflow-y-auto p-2">
        <Command.Empty className="px-3 py-6 text-center text-sm text-muted">{t("nav.nothing")}</Command.Empty>
        <Command.Group>
          {MENU.map((item) => (
            <Command.Item key={item.path} value={t(item.label)} onSelect={() => run(() => navigate(item.path))} className={itemClass}>
              <item.icon className="text-lg text-muted" aria-hidden="true" />
              {t(item.label)}
            </Command.Item>
          ))}
          <Command.Item
            value={t("menu.logout")}
            onSelect={() =>
              run(() => {
                logout();
                navigate("/login");
              })
            }
            className={itemClass}
          >
            <LuLogOut className="text-lg text-muted" aria-hidden="true" />
            {t("menu.logout")}
          </Command.Item>
        </Command.Group>
      </Command.List>
    </Command.Dialog>
  );
}
