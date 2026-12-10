import { locale, t, type MessageKey } from "../i18n";
import type { NewsItem } from "./types";

/**
 * Finance headlines helpers. Headlines come from public news sources in Russian; MONETA
 * only labels and dates them and never adds advice of its own.
 */

export type NewsTopic = "rate" | "inflation" | "gold" | "deposits" | "investing" | "tenge" | "prices";

/** Topics in the fixed order used for the filter. */
export const NEWS_TOPICS: NewsTopic[] = ["rate", "inflation", "gold", "deposits", "investing", "tenge", "prices"];

/** The topic's label in the current language. */
export function newsTopicLabel(topic: NewsTopic) {
  return t(`newsTopic.${topic}` as MessageKey);
}

// Checked in this order: the first match is the headline's topic. Russian, Kazakh and
// English stems, since headlines come in the language chosen in MONETA.
const TOPIC_RULES: [NewsTopic, RegExp][] = [
  ["rate", /базов\S* ставк|ставк\S* рефинанс|мөлшерлеме|base rate|interest rate|policy rate|key rate/],
  ["inflation", /инфляц|inflation/],
  ["gold", /золот|алтын|\bgold\b/],
  ["deposits", /депозит|вклад|салым|deposit|savings/],
  [
    "investing",
    /инвест|акци[йияю]|облигац|фондов\S* рын|госбумаг|гцб|ipo|бирж|kase|aix|бағалы қағаз|stock|shares|bond|securities/,
  ],
  ["tenge", /тенге|теңге|бағам|₸|курс|доллар|евро|рубл|юан|валют|tenge|dollar|euro|ruble|yuan|currenc|exchange rate/],
  ["prices", /цен[аыуеойя]|подорож|дорожа|дешеве|тариф|баға|қымбат|арзанда|price|tariff/],
];

// "Gold" in sport is a medal, not the metal.
const SPORT = /медал|олимп|чемпион|кубок|турнир|бокс|борьб|medal|olympic|champion|tournament/;

export function newsTopic(title: string): NewsTopic | null {
  const text = title.toLowerCase();
  for (const [topic, pattern] of TOPIC_RULES) {
    if (topic === "gold" && SPORT.test(text)) continue;
    if (pattern.test(text)) return topic;
  }
  return null;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** "just now", "5 min ago", "3 h ago", "yesterday", "28 Nov" in the current language. Empty for a missing date. */
export function formatRelativeTime(iso: string | null | undefined, now = new Date()) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const diff = now.getTime() - date.getTime();
  if (diff < MINUTE) return t("news.justNow");
  if (diff < HOUR) return t("news.minAgo", { n: Math.floor(diff / MINUTE) });
  const days = Math.round((startOfDay(now) - startOfDay(date)) / (24 * HOUR));
  // Hours within the same day, and just after midnight, so 23:50 isn't "yesterday" at 00:10.
  if (days <= 0 || diff < 6 * HOUR) return t("news.hoursAgo", { n: Math.floor(diff / HOUR) });
  if (days === 1) return t("news.yesterdayLower");
  return date.toLocaleDateString(locale(), { day: "numeric", month: "short" });
}

export type NewsDay = "Today" | "Yesterday" | "Earlier";

const DAY_LABELS: Record<NewsDay, MessageKey> = {
  Today: "news.today",
  Yesterday: "news.yesterday",
  Earlier: "news.earlier",
};

/** "Today", "Yesterday" or "Earlier" in the current language. */
export function newsDayLabel(day: NewsDay) {
  return t(DAY_LABELS[day]);
}

/** Headlines under "Today", "Yesterday" and "Earlier" (also those without a date), in order. */
export function groupByDay(items: NewsItem[], now = new Date()): { day: NewsDay; items: NewsItem[] }[] {
  const today = startOfDay(now);
  const groups: Record<NewsDay, NewsItem[]> = { Today: [], Yesterday: [], Earlier: [] };
  for (const item of items) {
    const time = item.published_at ? new Date(item.published_at) : null;
    const days = time && !Number.isNaN(time.getTime()) ? Math.round((today - startOfDay(time)) / (24 * HOUR)) : null;
    groups[days === null || days > 1 ? "Earlier" : days === 1 ? "Yesterday" : "Today"].push(item);
  }
  return (["Today", "Yesterday", "Earlier"] as const)
    .filter((day) => groups[day].length)
    .map((day) => ({ day, items: groups[day] }));
}

/** True when some headlines aren't in the language the news was picked for. */
export function hasOtherLanguage(items: NewsItem[], lang: string) {
  return items.some((item) => item.lang !== lang);
}

/** Topics present in these headlines, in the fixed order used for the filter. */
export function topicsIn(items: NewsItem[]): NewsTopic[] {
  const found = new Set(items.map((i) => newsTopic(i.title)));
  return NEWS_TOPICS.filter((topic) => found.has(topic));
}

/** Word stems of a headline: the first five letters of each word of four letters or more. */
function stems(title: string) {
  const words = title.toLocaleLowerCase().match(/\p{L}{4,}/gu) ?? [];
  return new Set(words.map((w) => w.slice(0, 5)));
}

/**
 * Drops headlines that repeat one already kept: many outlets run the same story ("Нацбанк
 * выпустит монеты…" ten times). Two headlines are the same story when at least three word
 * stems match and they make up 70% of the shorter one. `alreadyShown` are headlines shown
 * elsewhere on the page (the picture cards), so the list doesn't repeat them either.
 */
export function withoutRepeats<T extends { title: string; image?: string | null }>(
  items: T[],
  alreadyShown: { title: string }[] = [],
) {
  const kept: Set<string>[] = alreadyShown.map((i) => stems(i.title));
  // Of one story's headlines, the one with a picture is kept; the list keeps its order.
  const pictured = items.filter((item) => item.image);
  const plain = items.filter((item) => !item.image);
  const keep = new Set(
    [...pictured, ...plain].filter((item) => {
      const own = stems(item.title);
      const repeat = kept.some((other) => {
        let shared = 0;
        for (const s of own) if (other.has(s)) shared += 1;
        return shared >= 3 && shared >= 0.7 * Math.min(own.size, other.size);
      });
      if (!repeat) kept.push(own);
      return !repeat;
    }),
  );
  return items.filter((item) => keep.has(item));
}
