import type { IconType } from "react-icons";
import { LuFilePlus2, LuGraduationCap, LuHistory, LuLayoutDashboard, LuSettings } from "react-icons/lu";

import type { MessageKey } from "../../i18n";
import { features } from "../../lib/features";

export interface MenuItem {
  label: MessageKey;
  /** Shorter label for the phone tab bar, where five items share the width. */
  short?: MessageKey;
  path: string;
  icon: IconType;
}

export const MENU: MenuItem[] = [
  { label: "menu.overview", path: "/", icon: LuLayoutDashboard },
  { label: "menu.newReview", short: "menu.newShort", path: "/reviews/new", icon: LuFilePlus2 },
  { label: "menu.history", path: "/reviews", icon: LuHistory },
  ...(features.learn ? [{ label: "menu.learn" as const, path: "/learn", icon: LuGraduationCap }] : []),
  { label: "menu.settings", path: "/settings", icon: LuSettings },
];
