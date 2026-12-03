import { LuMoon, LuSun } from "react-icons/lu";

import { t } from "../../i18n";
import { setThemeChoice, useTheme, type Theme } from "../../lib/theme";
import SegmentedControl from "./SegmentedControl";

/**
 * Light / Dark for Settings. The theme shown is the one pressed: until a choice is made
 * that is the device's own theme, so there is no separate "system" option to explain.
 */
export default function ThemeSwitcher({ className = "" }: { className?: string }) {
  const theme = useTheme();
  return (
    <SegmentedControl<Theme>
      label={t("theme.label")}
      value={theme}
      onChange={setThemeChoice}
      className={className}
      options={[
        {
          value: "light",
          label: (
            <>
              <LuSun className="shrink-0 text-base" aria-hidden="true" />
              {t("theme.light")}
            </>
          ),
        },
        {
          value: "dark",
          label: (
            <>
              <LuMoon className="shrink-0 text-base" aria-hidden="true" />
              {t("theme.dark")}
            </>
          ),
        },
      ]}
    />
  );
}

/** One button that switches to the other theme, for the sidebar and the sign-in page. */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const theme = useTheme();
  const next: Theme = theme === "dark" ? "light" : "dark";
  const label = t(next === "dark" ? "theme.toDark" : "theme.toLight");
  return (
    <button
      type="button"
      onClick={() => setThemeChoice(next)}
      aria-label={label}
      title={label}
      // h-9 matches the height of the small language control next to it.
      className={`inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-[10px] bg-surface-2 text-muted ring-1 ring-line transition-colors hover:text-ink pointer-coarse:h-11 pointer-coarse:w-11 ${className}`}
    >
      {theme === "dark" ? (
        <LuSun className="text-base" aria-hidden="true" />
      ) : (
        <LuMoon className="text-base" aria-hidden="true" />
      )}
    </button>
  );
}
