/**
 * A10-P09 learning cards and A10-P11 "Money Minute" videos.
 *
 * The cards and videos were made by the team (cards by Madina); the text here repeats
 * what each image says, so it is readable by screen readers and searchable. General
 * education only, not personal financial advice.
 */

export type LearnTopic = "saving" | "budgeting" | "investing" | "debt" | "safety";

export interface LearnCard {
  id: string;
  title: string;
  body: string;
  topic: LearnTopic;
  image: string;
}

export interface LearnVideo {
  id: string;
  episode: number;
  title: string;
  summary: string;
  topic: LearnTopic;
  src: string;
  poster: string;
}

const card = (n: number, slug: string, title: string, body: string, topic: LearnTopic): LearnCard => ({
  id: slug,
  title,
  body,
  topic,
  image: `/learn/cards/${String(n).padStart(2, "0")}-${slug}.webp`,
});

export const CARDS: LearnCard[] = [
  card(1, "pay-yourself-first", "Pay yourself first", "Save 10–20% of every paycheck right away, not whatever is left at the end of the month.", "saving"),
  card(2, "safety-net", "Build a safety net", "Before investing, save 3–6 months of living expenses.", "safety"),
  card(3, "compound-interest", "Compound interest is your friend", "Reinvested returns start earning returns of their own.", "investing"),
  card(4, "start-early", "Start early", "10 years of small investments beat 3 years of big ones.", "investing"),
  card(5, "diversify", "Don't put all your eggs in one basket", "Spread your money across different assets to lower risk.", "investing"),
  card(6, "high-return-high-risk", "High return = high risk", "If someone promises “guaranteed 50% a month”, it's probably a scam.", "safety"),
  card(7, "spare-money-only", "Invest only spare money", "Don't invest what you'll need within a year, and never borrow to invest.", "investing"),
  card(8, "understand-it", "Invest in what you understand", "If you can't explain how it makes money, don't buy it.", "investing"),
  card(9, "consistency", "Consistency beats amount", "Even 5,000 ₸ a month grows into real capital over time.", "saving"),
  card(10, "emotions", "Emotions are an investor's worst enemy", "Don't panic-sell when the market drops or buy into the hype.", "investing"),
  card(11, "inflation", "Inflation eats cash", "Money kept “under the mattress” loses value every year.", "saving"),
  card(12, "fees", "Watch the fees", "1–2% a year quietly takes a big part of your profit over the long run.", "investing"),
  card(13, "expensive-debt", "Pay off expensive debt first", "A loan at 30% will wipe out any investment return.", "debt"),
  card(14, "set-a-goal", "Set a goal", "A specific amount and deadline help you avoid spending your savings.", "saving"),
  card(15, "patience", "Patience pays off", "Investing is a marathon, not a way to get rich in a month.", "investing"),
];

const video = (episode: number, slug: string, title: string, summary: string, topic: LearnTopic): LearnVideo => {
  const base = `/learn/videos/${String(episode).padStart(2, "0")}-${slug}`;
  return { id: slug, episode, title, summary, topic, src: `${base}.mp4`, poster: `${base}.jpg` };
};

export const VIDEOS: LearnVideo[] = [
  video(1, "latte-effect", "The Latte Effect", "Small daily spends add up to a lot over a year.", "saving"),
  video(2, "50-30-20-rule", "The 50/30/20 Rule", "Split income into needs, wants and savings.", "budgeting"),
  video(3, "emergency-fund", "Emergency Fund", "Keep 3–6 months of costs for surprises.", "safety"),
  video(4, "compound-interest", "Compound Interest", "Why starting early grows your money more.", "investing"),
  video(5, "diversification", "Diversification", "Spread money so one drop hurts less.", "investing"),
];

export const TOPIC_LABELS: Record<LearnTopic, string> = {
  saving: "Saving",
  budgeting: "Budgeting",
  investing: "Investing",
  debt: "Debt",
  safety: "Safety",
};

/** Position in a looped list: -1 is the last item, `length` is the first. */
export function wrapIndex(index: number, length: number) {
  if (length <= 0) return 0;
  return ((index % length) + length) % length;
}

/** Cards the student hasn't hidden, in their original order. */
export function visibleCards(cards: LearnCard[], hidden: ReadonlySet<string>) {
  return cards.filter((c) => !hidden.has(c.id));
}

/** A stable "tip of the day": the same card all day, a different one tomorrow. */
export function tipOfTheDay(cards: LearnCard[], hidden: ReadonlySet<string>, date = new Date()) {
  const pool = visibleCards(cards, hidden);
  if (!pool.length) return null;
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
  return pool[day % pool.length];
}
