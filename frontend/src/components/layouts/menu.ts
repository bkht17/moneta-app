import type { IconType } from "react-icons";
import {
  LuFilePlus2,
  LuGraduationCap,
  LuHistory,
  LuLayoutDashboard,
  LuNewspaper,
  LuSettings,
} from "react-icons/lu";

import type { MessageKey } from "../../i18n";
import { features } from "../../lib/features";

export interface MenuItem {
  label: MessageKey;
  /** Shorter label for the phone tab bar, where five items share the width. */
  short?: MessageKey;
  path: string;
  icon: IconType;
  /** Left out of the phone tab bar when more than five sections would share it. */
  overflow?: boolean;
}

export const MENU: MenuItem[] = [
  { label: "menu.overview", path: "/", icon: LuLayoutDashboard },
  { label: "menu.newReview", short: "menu.newShort", path: "/reviews/new", icon: LuFilePlus2 },
  { label: "menu.history", path: "/reviews", icon: LuHistory },
  ...(features.learn ? [{ label: "menu.learn" as const, path: "/learn", icon: LuGraduationCap }] : []),
  ...(features.news ? [{ label: "menu.news" as const, path: "/news", icon: LuNewspaper, overflow: true }] : []),
  { label: "menu.settings", path: "/settings", icon: LuSettings },
];

/**
 * The phone tab bar holds at most five sections. News moves out of it when there would be
 * six; it stays in the sidebar and the ⌘K menu, and the overview and Learn link to it.
 */
export const TAB_BAR = MENU.length > 5 ? MENU.filter((item) => !item.overflow) : MENU;
