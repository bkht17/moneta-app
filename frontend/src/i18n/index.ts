import { Fragment, createElement, type ReactNode } from "react";

import { en, type MessageKey } from "./en";
import { KK_CARDS, KK_CATEGORIES, KK_VIDEOS, kk } from "./kk";
import { RU_CARDS, RU_CATEGORIES, RU_VIDEOS, ru } from "./ru";

export type Lang = "en" | "kk" | "ru";
export type { MessageKey };

export const LANGS: { value: Lang; label: string }[] = [
  { value: "en", label: "English" },
  { value: "kk", label: "Қазақша" },
  { value: "ru", label: "Русский" },
];

const KEY = "moneta.lang";
const MESSAGES: Record<Lang, Record<MessageKey, string>> = { en, kk, ru };
const CATEGORIES: Partial<Record<Lang, Record<string, string>>> = { kk: KK_CATEGORIES, ru: RU_CATEGORIES };
const LEARN: Partial<Record<Lang, Record<"card" | "video", Record<string, { title: string; text: string }>>>> = {
  kk: { card: KK_CARDS, video: KK_VIDEOS },
  ru: { card: RU_CARDS, video: RU_VIDEOS },
};
const listeners = new Set<() => void>();

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "en" || saved === "kk" || saved === "ru") return saved;
  } catch {
    // Storage blocked (private mode) or not in a browser: fall through.
  }
  const browser = typeof navigator !== "undefined" ? navigator.language?.toLowerCase() : "";
  if (browser?.startsWith("kk")) return "kk";
  if (browser?.startsWith("ru")) return "ru";
  return "en";
}

let current: Lang = initialLang();

function applyToDocument() {
  if (typeof document !== "undefined") document.documentElement.lang = current;
}
applyToDocument();

export function getLang(): Lang {
  return current;
}

export function setLang(lang: Lang) {
  if (lang === current) return;
  current = lang;
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    // The choice still applies for this visit.
  }
  applyToDocument();
  listeners.forEach((notify) => notify());
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

type Values = Record<string, string | number>;

/** Text for `key` in the current language, with `{name}` placeholders filled in. */
export function t(key: MessageKey, values?: Values): string {
  const template = MESSAGES[current][key] ?? en[key];
  if (!values) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in values ? String(values[name]) : match,
  );
}

/** Like t(), but placeholders can be elements: tRich("confirm.done", { email: <b>{email}</b> }). */
export function tRich(key: MessageKey, values: Record<string, ReactNode>): ReactNode {
  const template = MESSAGES[current][key] ?? en[key];
  const parts = template.split(/\{(\w+)\}/g);
  return parts.map((part, i) =>
    createElement(Fragment, { key: i }, i % 2 === 1 ? (part in values ? values[part] : `{${part}}`) : part),
  );
}

/** Display name of a category; the API keeps the English name as its value. */
export function categoryLabel(name: string) {
  return CATEGORIES[current]?.[name] ?? name;
}

/** Operation names are stored in Russian by the parsers ("Покупка", "Перевод"). */
const OPERATIONS: Record<string, Record<Lang, string>> = {
  "Покупка": { en: "Purchase", kk: "Сатып алу", ru: "Покупка" },
  "Пополнение": { en: "Top-up", kk: "Толықтыру", ru: "Пополнение" },
  "Перевод": { en: "Transfer", kk: "Аударым", ru: "Перевод" },
  "Снятие": { en: "Cash withdrawal", kk: "Ақша шешу", ru: "Снятие наличных" },
  "Возврат": { en: "Refund", kk: "Қайтарым", ru: "Возврат" },
  "Разное": { en: "Other", kk: "Әртүрлі", ru: "Разное" },
  // Between the student's own Kaspi accounts, e.g. a Kaspi Deposit.
  "Поступление со своего счёта": {
    en: "From your account",
    kk: "Өз шотыңыздан",
    ru: "Со своего счёта",
  },
  "Перевод на свой счёт": { en: "To your account", kk: "Өз шотыңызға", ru: "На свой счёт" },
};

export function operationLabel(operation: string) {
  return OPERATIONS[operation]?.[current] ?? operation;
}

/** Title and text of a Learn card or video in the current language, or the English ones. */
export function learnText(kind: "card" | "video", id: string, title: string, text: string) {
  return LEARN[current]?.[kind][id] ?? { title, text };
}

/** BCP 47 locale for dates and numbers. */
export function locale() {
  return { en: "en-GB", kk: "kk-KZ", ru: "ru-RU" }[current];
}
