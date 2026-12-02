import { useState } from "react";
import { LuChevronRight } from "react-icons/lu";
import { Link, useSearchParams } from "react-router";
import { toast } from "sonner";

import { firstError } from "../lib/api";
import { CATEGORY_COLORS } from "../lib/categories";
import { formatDay, formatKzt, formatMonth } from "../lib/format";
import { logEvent, useCategories, useSetCategory, useSetOwnTransfer } from "../lib/queries";
import type { Overview } from "../lib/types";
import CategoryDetail from "./CategoryDetail";
import BudgetCard from "./cards/BudgetCard";
import TransactionRow from "./cards/TransactionRow";
import CategoryPieChart from "./charts/CategoryPieChart";
import DailySpendingChart from "./charts/DailySpendingChart";
import Notice from "./ui/Notice";

export default function OverviewView({ overview }: { overview: Overview }) {
  const categories = useCategories();
  const setCategory = useSetCategory(overview.review_id);
  const setOwnTransfer = useSetOwnTransfer(overview.review_id);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [params, setParams] = useSearchParams();
  const selected = params.get("category");

  const o = overview;
  const outside = o.outside;
  const hasOutside = outside.transactions.length > 0 || (outside.cash ?? 0) > 0;
  const transactions = [...o.transactions].reverse();
  const visible = showAll ? transactions : transactions.slice(0, 8);

  const changeCategory = (id: string, category: string) => {
    setSavingId(id);
    setCategory.mutate(
      { id, category },
      {
        onSuccess: () => toast.success("Category updated. Total spending is unchanged."),
        onError: (err) => toast.error(firstError(err)),
        onSettled: () => setSavingId(null),
      },
    );
  };

  const openCategory = (name: string) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("category", name);
      return next;
    });
    logEvent("category_detail_opened", o.review_id, { category: name });
  };

  const closeCategory = () =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete("category");
      return next;
    });

  const changeOwnTransfer = (id: string, own: boolean) => {
    setSavingId(id);
    setOwnTransfer.mutate(
      { id, own },
      {
        onSuccess: () =>
          toast.success(own ? "Own transfer: not counted in spending" : "Transfer counted again"),
        onError: (err) => toast.error(firstError(err)),
        onSettled: () => setSavingId(null),
      },
    );
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="page-title">{formatMonth(o.month)}</h1>
        <Link to="/reviews/new" className="add-btn">
          Start a newer review
        </Link>
      </header>

      {!o.is_current && (
        <Notice tone="warn">
          This overview ends on {formatDay(o.period.end)}, more than a week ago. Upload newer statements to see where
          you are now.
        </Notice>
      )}

      <BudgetCard overview={o} />

      <div className="flex flex-wrap items-center gap-2 text-[0.8125rem]">
        <span className="text-muted">Covered:</span>
        {o.accounts.map((a) => (
          <span key={a.id} className="chip bg-surface text-ink ring-1 ring-line">
            {a.label}
            {a.last4 ? ` ••${a.last4}` : ""}
            <span className="text-muted">to {formatDay(a.covered_until)}</span>
          </span>
        ))}
        <span className="chip bg-surface text-ink ring-1 ring-line">
          Cash <span className="text-muted">declared to {formatDay(o.cash.until)}</span>
        </span>
      </div>

      {hasOutside && (
        <Notice tone="warn">
          <b>Outside this total: from {formatDay(outside.from)}.</b>{" "}
          {outside.transactions.length > 0 &&
            `${outside.transactions.length} bank rows (${formatKzt(outside.bank_spending)} spent)`}
          {outside.transactions.length > 0 && (outside.cash ?? 0) > 0 && " and "}
          {(outside.cash ?? 0) > 0 && `${formatKzt(outside.cash)} cash`} are not in the remaining budget because not
          every account covers those dates yet. Add newer statements in a new review to include them.
        </Notice>
      )}

      {selected ? (
        <CategoryDetail
          overview={o}
          name={selected}
          onBack={closeCategory}
          categories={categories.data}
          savingId={savingId}
          onCategoryChange={changeCategory}
          onOwnTransfer={changeOwnTransfer}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section className="card" aria-labelledby="by-category">
              <h2 id="by-category" className="section-title">
                Spending by category
              </h2>
              <p className="mt-0.5 text-[0.8125rem] text-muted">Choose a category to see its transactions.</p>
              {o.categories.length ? (
                <>
                  <CategoryPieChart
                    data={o.categories}
                    label="Total spent"
                    total={formatKzt(o.spending)}
                    onSelect={openCategory}
                  />
                  <ul className="-mx-2 divide-y divide-line" aria-label="Categories">
                    {o.categories.map((c, index) => (
                      <li key={c.name}>
                        <button
                          type="button"
                          className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-left text-[0.9375rem] transition-colors hover:bg-surface-2"
                          onClick={() => openCategory(c.name)}
                        >
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: CATEGORY_COLORS[index % CATEGORY_COLORS.length] }}
                            aria-hidden="true"
                          />
                          <span className="grow">{c.name}</span>
                          <span className="num font-medium">{formatKzt(c.amount)}</span>
                          <LuChevronRight className="text-faint" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="py-10 text-center text-sm text-muted">No spending in this period.</p>
              )}
            </section>
            <section className="card" aria-labelledby="by-day">
              <h2 id="by-day" className="section-title">
                Spending by day
              </h2>
              <p className="mt-0.5 text-[0.8125rem] text-muted">Bank purchases only; cash has no dates.</p>
              <DailySpendingChart data={o.daily} />
            </section>
          </div>

          <section className="card" aria-labelledby="transactions">
            <div className="flex items-center justify-between gap-3">
              <h2 id="transactions" className="section-title">
                Transactions
              </h2>
              {transactions.length > 8 && (
                <button type="button" className="card-btn" onClick={() => setShowAll((v) => !v)}>
                  {showAll ? "Show fewer" : `Show all ${transactions.length}`}
                </button>
              )}
            </div>
            <p className="mt-1 max-w-[65ch] text-[0.8125rem] text-muted">
              Change a category to fix it; your total stays the same. Press “Mine” on a transfer to your own account at
              another bank so it isn't counted as spending.
            </p>
            <div className="-mx-2 mt-3 divide-y divide-line">
              {visible.map((tx) => (
                <TransactionRow
                  key={tx.id}
                  tx={tx}
                  categories={categories.data}
                  saving={savingId === tx.id}
                  onCategoryChange={(c) => changeCategory(tx.id, c)}
                  onOwnTransfer={(own) => changeOwnTransfer(tx.id, own)}
                />
              ))}
            </div>
            {outside.transactions.length > 0 && (
              <div className="mt-5 rounded-xl bg-warn-soft p-2">
                <p className="px-2 pt-1 text-[0.8125rem] font-medium text-warn">
                  Not counted yet: after {formatDay(o.period.end)}
                </p>
                {outside.transactions.map((tx) => (
                  <TransactionRow key={tx.id} tx={tx} />
                ))}
              </div>
            )}
          </section>
        </>
      )}

      <p className="max-w-[65ch] text-[0.8125rem] text-muted">
        Remaining budget is your monthly budget minus spending through {formatDay(o.period.end)}. It is not your bank
        balance.
      </p>
    </div>
  );
}
