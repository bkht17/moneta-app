import { useSyncExternalStore } from "react";

/**
 * Light / dark appearance. Until the user picks one, the theme follows the device ("system")
 * and changes with it.
 * The resolved theme is written to <html data-theme="…">, which index.css reads; an
 * inline script in index.html does the same before the app loads, so there is no flash
 * of the wrong theme. The choice is kept in this browser, like the language.
 */
export type ThemeChoice = "system" | "light" | "dark";
export type Theme = "light" | "dark";

export const THEME_KEY = "moneta.theme";

/** Canvas colours from index.css, for the browser UI around the page (theme-color). */
const BROWSER_BAR: Record<Theme, string> = { light: "#f2f3ef", dark: "#0c110f" };

const listeners = new Set<() => void>();
const darkQuery = () => (typeof window !== "undefined" ? window.matchMedia("(prefers-color-scheme: dark)") : null);

function savedChoice(): ThemeChoice {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "light" || saved === "dark" || saved === "system") return saved;
  } catch {
    // Storage blocked (private mode) or not in a browser.
  }
  return "system";
}

let choice: ThemeChoice = savedChoice();

export function resolveTheme(value: ThemeChoice, systemDark: boolean): Theme {
  if (value === "system") return systemDark ? "dark" : "light";
  return value;
}

function currentTheme(): Theme {
  return resolveTheme(choice, darkQuery()?.matches ?? false);
}

function apply() {
  if (typeof document === "undefined") return;
  const theme = currentTheme();
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
    meta.setAttribute("content", BROWSER_BAR[theme]);
  });
}

function notify() {
  apply();
  listeners.forEach((listener) => listener());
}

darkQuery()?.addEventListener("change", () => {
  if (choice === "system") notify();
});
apply();

export function getThemeChoice() {
  return choice;
}

export function setThemeChoice(next: ThemeChoice) {
  if (next === choice) return;
  choice = next;
  try {
    if (next === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, next);
  } catch {
    // The choice still applies for this visit.
  }
  notify();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The user's choice ("system", "light" or "dark"); re-renders when it changes. */
export function useThemeChoice() {
  return useSyncExternalStore(subscribe, getThemeChoice, () => "system" as ThemeChoice);
}

/** The theme actually shown ("light" or "dark"), following the device in "system" mode. */
export function useTheme() {
  return useSyncExternalStore(subscribe, currentTheme, () => "light" as Theme);
}
