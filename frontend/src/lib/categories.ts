import type { OverviewTransaction, TxKind } from "./types";

/** Pie slice colours, in the order the overview lists categories. */
export const CATEGORY_COLORS = [
  "#006D4B",
  "#2FB27C",
  "#9BD6B8",
  "#C7E86A",
  "#E1FA6E",
  "#0B8F4D",
  "#5A6E64",
  "#7FC8A9",
  "#B4C9BD",
  "#3E5A4D",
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
