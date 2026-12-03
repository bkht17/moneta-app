import type { OverviewTransaction, TxKind } from "./types";

/**
 * Category colours, in the order the overview lists categories (largest first). Mid-tone
 * hues that stay apart on light and dark surfaces, led by the brand's sky and sun. No
 * bank greens or reds, so a category never looks like a Kaspi or Halyk card, and no violet.
 * Each colour reaches 4.5:1 with white or with dark text (see textOn).
 */
export const CATEGORY_COLORS = [
  "#1f6fa8",
  "#e2a93b",
  "#c2533e",
  "#1d7a86",
  "#4a6585",
  "#93672b",
  "#a44a70",
  "#6a7a2c",
  "#677380",
  "#e39550",
];

/** Colour of each category, by its place in the overview's list (largest first). */
export function categoryColours(categories: { name: string }[]) {
  return new Map(categories.map((c, i) => [c.name, CATEGORY_COLORS[i % CATEGORY_COLORS.length]]));
}

/** Dark or white text for a category colour: whichever has the higher contrast. */
export function textOn(hex: string) {
  const channel = (i: number) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const lum = 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
  const onWhite = 1.05 / (lum + 0.05);
  const onDark = (lum + 0.05) / 0.0625; // #1c1c1e
  return onWhite >= onDark ? "#ffffff" : "#1c1c1e";
}

/** Same name as CASH_CATEGORY in backend/ledger/services/categories.py. */
export const CASH_CATEGORY = "Cash, unspecified";

/** Kinds that count in category totals (SPENDING_KINDS plus refunds in overview.py). */
export const COUNTED_KINDS: TxKind[] = ["purchase", "transfer_out", "refund"];

/** The counted transactions of one category: the rows behind its amount in the overview. */
export function categoryTransactions(transactions: OverviewTransaction[], category: string) {
  return transactions.filter(
    (tx) => tx.category === category && !tx.excluded_reason && COUNTED_KINDS.includes(tx.kind),
  );
}

/** Net spending of the given rows: purchases add, refunds subtract. */
export function categorySpent(transactions: OverviewTransaction[]) {
  return transactions.reduce((sum, tx) => sum - tx.amount, 0);
}

/** Net spending per account id over the counted rows: what each card contributed. */
export function spentByAccount(transactions: OverviewTransaction[]) {
  const spent = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.excluded_reason || !COUNTED_KINDS.includes(tx.kind)) continue;
    spent.set(tx.account.id, (spent.get(tx.account.id) ?? 0) - tx.amount);
  }
  return spent;
}
