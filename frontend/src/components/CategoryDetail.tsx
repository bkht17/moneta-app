import { LuArrowLeft, LuBanknote } from "react-icons/lu";

import { CASH_CATEGORY, categorySpent, categoryTransactions } from "../lib/categories";
import { formatDay, formatKzt } from "../lib/format";
import type { Overview } from "../lib/types";
import TransactionRow from "./cards/TransactionRow";

interface Props {
  overview: Overview;
  name: string;
  onBack: () => void;
  categories?: string[];
  savingId: string | null;
  onCategoryChange: (id: string, category: string) => void;
  onOwnTransfer: (id: string, own: boolean) => void;
}

/** A10-P03: the transactions behind one category amount, for the review's own period. */
export default function CategoryDetail({
  overview,
  name,
  onBack,
  categories,
  savingId,
  onCategoryChange,
  onOwnTransfer,
}: Props) {
  const isCash = name === CASH_CATEGORY;
  const rows = isCash ? [] : [...categoryTransactions(overview.transactions, name)].reverse();
  // The API amount is the source of truth; the rows add up to it (see categories.test.ts).
  const total = overview.categories.find((c) => c.name === name)?.amount ?? categorySpent(rows);
  const share = overview.spending > 0 ? Math.round((total / overview.spending) * 100) : 0;

  return (
    <section className="card" aria-labelledby="category-detail-title">
      <button type="button" className="card-btn" onClick={onBack}>
        <LuArrowLeft /> Back to overview
      </button>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-[0.8125rem] text-muted">
            {formatDay(overview.period.start)} – {formatDay(overview.period.end)}
          </p>
          <h2 id="category-detail-title" className="page-title">
            {name}
          </h2>
        </div>
        <div className="text-right">
          <p className="text-2xl font-semibold tabular-nums">{formatKzt(total)}</p>
          <p className="text-[0.8125rem] text-muted">
            {share}% of {formatKzt(overview.spending)} spent
          </p>
        </div>
      </div>

      {isCash ? (
        <div className="mt-5 flex items-center gap-3 rounded-xl bg-primary-soft px-4 py-3 text-sm">
          <LuBanknote className="shrink-0 text-lg text-primary" />
          <p>
            Cash has no individual transactions. This is the amount you declared for{" "}
            {formatDay(overview.period.start)} – {formatDay(overview.cash.until)}.
          </p>
        </div>
      ) : rows.length ? (
        <>
          <p className="mt-4 text-[0.8125rem] text-muted">
            {rows.length} {rows.length === 1 ? "transaction" : "transactions"} counted in this category. Move a row to
            another category and it leaves this list; your total stays the same.
          </p>
          <div className="mt-2 divide-y divide-line">
            {rows.map((tx) => (
              <TransactionRow
                key={tx.id}
                tx={tx}
                categories={categories}
                saving={savingId === tx.id}
                onCategoryChange={(c) => onCategoryChange(tx.id, c)}
                onOwnTransfer={(own) => onOwnTransfer(tx.id, own)}
              />
            ))}
          </div>
        </>
      ) : (
        <p className="py-10 text-center text-sm text-muted">
          No counted transactions in {name} for this period.
        </p>
      )}
    </section>
  );
}
