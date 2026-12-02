import type { OverviewTransaction, TxKind } from "./types";

/**
 * Pie slice colours, in the order the overview lists categories (largest first).
 * Mid-tone hues that stay distinct from each other on both the light and the dark surface.
 */
export const CATEGORY_COLORS = [
  "#1f9d6c",
  "#7cc4a0",
  "#c9e35f",
  "#3f7fd0",
  "#e0a43a",
  "#9a72d8",
  "#de6b5f",
  "#4bb3c7",
  "#8e9a93",
  "#b78d5c",
];

/** Same name as CASH_CATEGORY in backend/ledger/services/categories.py. */
export const CASH_CATEGORY = "Cash, unspecified";

/** Kinds that count in category totals (SPENDING_KINDS plus refunds in overview.py). */
const COUNTED_KINDS: TxKind[] = ["purchase", "transfer_out", "refund"];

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
