import type { IconType } from "react-icons";
import {
  LuFilePlus2,
  LuGraduationCap,
  LuHistory,
  LuLayoutDashboard,
  LuNewspaper,
  LuSettings,
} from "react-icons/lu";

import { features } from "../../lib/features";

export interface MenuItem {
  label: string;
  /** Shorter label for the phone tab bar, where five items share the width. */
  short?: string;
  path: string;
  icon: IconType;
  /** Left out of the phone tab bar when more than five sections would share it. */
  overflow?: boolean;
}

export const MENU: MenuItem[] = [
  { label: "Overview", path: "/", icon: LuLayoutDashboard },
  { label: "New review", short: "New", path: "/reviews/new", icon: LuFilePlus2 },
  { label: "History", path: "/reviews", icon: LuHistory },
  ...(features.learn ? [{ label: "Learn", path: "/learn", icon: LuGraduationCap }] : []),
  ...(features.news ? [{ label: "News", path: "/news", icon: LuNewspaper, overflow: true }] : []),
  { label: "Settings", path: "/settings", icon: LuSettings },
];

/**
 * The phone tab bar holds at most five sections. News moves out of it when there would be
 * six; it stays in the sidebar and the ⌘K menu, and the overview and Learn link to it.
 */
export const TAB_BAR = MENU.length > 5 ? MENU.filter((item) => !item.overflow) : MENU;
