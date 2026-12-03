import { getLang, locale } from "../i18n";

const kzt = new Intl.NumberFormat("ru-KZ", { maximumFractionDigits: 0 });

/** 35000 -> "35 000 ₸"; negative values keep their sign. */
export function formatKzt(value: number | null | undefined) {
  if (value == null || Number.isNaN(value)) return "—";
  return `${kzt.format(Math.round(value))} ₸`;
}

export function parseIsoDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

// Browsers without Kazakh locale data print "M10" for a month, so Kazakh names are ours.
const KK_MONTHS = [
  "қаңтар",
  "ақпан",
  "наурыз",
  "сәуір",
  "мамыр",
  "маусым",
  "шілде",
  "тамыз",
  "қыркүйек",
  "қазан",
  "қараша",
  "желтоқсан",
];
const KK_MONTHS_SHORT = ["қаң.", "ақп.", "нау.", "сәу.", "мам.", "мау.", "шіл.", "там.", "қыр.", "қаз.", "қар.", "жел."];
// Sunday first, as Date.getDay() counts.
const KK_WEEKDAYS_SHORT = ["жс", "дс", "сс", "ср", "бс", "жм", "сб"];

export function formatDay(iso: string | null | undefined) {
  if (!iso) return "—";
  const date = parseIsoDate(iso);
  if (getLang() === "kk") return `${date.getDate()} ${KK_MONTHS_SHORT[date.getMonth()]}`;
  return date.toLocaleDateString(locale(), { day: "numeric", month: "short" });
}

/** "15 Oct, Wed": a day heading in the transaction list. */
export function formatDayWithWeekday(iso: string) {
  const date = parseIsoDate(iso);
  if (getLang() === "kk") return `${formatDay(iso)}, ${KK_WEEKDAYS_SHORT[date.getDay()]}`;
  return date.toLocaleDateString(locale(), { day: "numeric", month: "short", weekday: "short" });
}

export function formatMonth(iso: string) {
  const date = parseIsoDate(iso);
  if (getLang() === "kk") return `${KK_MONTHS[date.getMonth()]} ${date.getFullYear()}`;
  return date.toLocaleDateString(locale(), { month: "long", year: "numeric" });
}

/** "October" in English, "қазан" in Kazakh. */
export function formatMonthName(iso: string) {
  const date = parseIsoDate(iso);
  if (getLang() === "kk") return KK_MONTHS[date.getMonth()];
  return date.toLocaleDateString(locale(), { month: "long" });
}

/** A full date for timestamps such as "finished on". */
export function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(locale());
}

export function firstOfMonth(date = new Date()) {
  const m = String(date.getMonth() + 1).padStart(2, "0");
  return `${date.getFullYear()}-${m}-01`;
}

export function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("");
}

/** Digits only, so "100 000" and "100,000" both become "100000". Empty stays empty. */
export function digitsOnly(value: string) {
  return value.replace(/\D/g, "");
}
