import type { IconType } from "react-icons";
import { LuFilePlus2, LuGraduationCap, LuHistory, LuLayoutDashboard, LuSettings } from "react-icons/lu";

import { features } from "../../lib/features";

export interface MenuItem {
  label: string;
  /** Shorter label for the phone tab bar, where five items share the width. */
  short?: string;
  path: string;
  icon: IconType;
}

export const MENU: MenuItem[] = [
  { label: "Overview", path: "/", icon: LuLayoutDashboard },
  { label: "New review", short: "New", path: "/reviews/new", icon: LuFilePlus2 },
  { label: "History", path: "/reviews", icon: LuHistory },
  ...(features.learn ? [{ label: "Learn", path: "/learn", icon: LuGraduationCap }] : []),
  { label: "Settings", path: "/settings", icon: LuSettings },
];
