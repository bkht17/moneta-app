import { getLang, locale, t, type MessageKey } from "../i18n";
import type { MarketGroupId, MarketItem, MarketRange } from "./types";

export const MARKET_RANGES: MarketRange[] = ["5d", "1mo", "6mo", "1y", "5y"];

export function marketName(id: string) {
  return t(`markets.name.${id}` as MessageKey);
}

export function marketGroupName(id: MarketGroupId) {
  return t(`markets.group.${id}` as MessageKey);
}

/** Digits after the point: a 5 ₸ rouble needs two, a $66 000 bitcoin none. */
function fractionDigits(value: number) {
  const size = Math.abs(value);
  if (size >= 10_000) return 0;
  if (size >= 1) return 2;
  if (size >= 0.01) return 4;
  return 6;
}

function number(value: number, digits = fractionDigits(value)) {
  return new Intl.NumberFormat(locale(), {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

/**
 * A price in its own currency: "458,75 ₸", "$66 000", "6 812,40" for an index (points).
 * Currencies the browser doesn't know are written after the number.
 */
export function formatPrice(value: number, currency: string, index = false) {
  if (index || !currency) return number(value);
  if (currency === "KZT") return `${number(value)} ₸`;
  try {
    return new Intl.NumberFormat(locale(), {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol",
      minimumFractionDigits: fractionDigits(value),
      maximumFractionDigits: fractionDigits(value),
    }).format(value);
  } catch {
    return `${number(value)} ${currency}`;
  }
}

/** "+1,24%" / "−0,80%", with a real minus sign. */
export function formatChangePct(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return "—";
  const text = number(Math.abs(value), 2);
  if (value > 0) return `+${text}%`;
  if (value < 0) return `−${text}%`;
  return `${text}%`;
}

/** Tenge without decimals for large sums, with two below 1 000 ₸. */
export function formatTenge(value: number) {
  return `${number(value, Math.abs(value) >= 1000 ? 0 : 2)} ₸`;
}

export type Trend = "up" | "down" | "flat";

export function trendOf(value: number | null | undefined): Trend {
  if (value == null || value === 0 || !Number.isFinite(value)) return "flat";
  return value > 0 ? "up" : "down";
}

export const TREND_TEXT: Record<Trend, string> = {
  up: "text-ok",
  down: "text-danger",
  flat: "text-muted",
};

export const TREND_STROKE: Record<Trend, string> = {
  up: "var(--ok)",
  down: "var(--danger)",
  flat: "var(--muted)",
};

/** Change from the first to the last price of a series, in per cent. */
export function seriesChangePct(values: number[]) {
  if (values.length < 2 || !values[0]) return null;
  return ((values[values.length - 1] - values[0]) / values[0]) * 100;
}

// Browsers without Kazakh locale data print "M12", so Kazakh month names are ours.
const KK_MONTHS_SHORT = ["қаң.", "ақп.", "нау.", "сәу.", "мам.", "мау.", "шіл.", "там.", "қыр.", "қаз.", "қар.", "жел."];

/** A chart point's time: "3 Dec, 14:00" for a week, "3 Dec 2026" for longer periods. */
export function formatPointTime(iso: string, range: MarketRange) {
  const date = new Date(iso);
  const withTime = range === "5d";
  const time = date.toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" });
  if (getLang() === "kk") {
    const day = `${date.getDate()} ${KK_MONTHS_SHORT[date.getMonth()]}`;
    return withTime ? `${day}, ${time}` : `${day} ${date.getFullYear()}`;
  }
  const day = date.toLocaleDateString(locale(), {
    day: "numeric",
    month: "short",
    ...(withTime ? {} : { year: "numeric" }),
  });
  return withTime ? `${day}, ${time}` : day;
}

/** The value of one unit in tenge, for a tooltip: a dollar price times today's rate. */
export function inTenge(item: Pick<MarketItem, "currency" | "index">, price: number, usdKzt: number | null) {
  if (item.index || item.currency !== "USD" || !usdKzt) return null;
  return price * usdKzt;
}
