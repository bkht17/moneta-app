import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { toast } from "sonner";

import { t } from "../i18n";
import { firstError } from "../lib/api";
import { COUNTED_KINDS, categoryColours } from "../lib/categories";
import { formatDay, formatDayWithWeekday, formatKzt, formatMonth } from "../lib/format";
import { logEvent, useCategories, useSetCategory, useSetOwnTransfer } from "../lib/queries";
import type { Overview, OverviewTransaction } from "../lib/types";
import CategoryDetail from "./CategoryDetail";
import CategoryDonut from "./CategoryDonut";
import BudgetCard from "./cards/BudgetCard";
import TransactionRow from "./cards/TransactionRow";
import Notice from "./ui/Notice";

/** Consecutive rows of the same date under one heading, in the order given. */
function byDay(rows: OverviewTransaction[]) {
  const days: { date: string; rows: OverviewTransaction[] }[] = [];
  for (const tx of rows) {
    const last = days.at(-1);
    if (last && last.date === tx.date) last.rows.push(tx);
    else days.push({ date: tx.date, rows: [tx] });
  }
  return days;
}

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
  const colours = categoryColours(o.categories);
  // Only rows that add to a tile get its colour; own transfers and duplicates stay neutral.
  const colourOf = (tx: OverviewTransaction) =>
    !tx.excluded_reason && COUNTED_KINDS.includes(tx.kind) ? colours.get(tx.category) : undefined;

  const changeCategory = (id: string, category: string) => {
    setSavingId(id);
    setCategory.mutate(
      { id, category },
      {
        onSuccess: () => toast.success(t("ov.categoryUpdated")),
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
          toast.success(own ? t("ov.ownMarked") : t("ov.ownUnmarked")),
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
          {t("ov.newer")}
        </Link>
      </header>

      {!o.is_current && (
        <Notice tone="warn">
          {t("ov.stale", { end: formatDay(o.period.end) })}
        </Notice>
      )}

      <BudgetCard overview={o} />

      {hasOutside && (
        <Notice tone="warn">
          <b>{t("ov.outsideTitle", { date: formatDay(outside.from) })}</b>{" "}
          {outside.transactions.length > 0 &&
            t("ov.outsideRows", {
              count: outside.transactions.length,
              amount: formatKzt(outside.bank_spending),
            })}
          {outside.transactions.length > 0 && (outside.cash ?? 0) > 0 && ` ${t("ov.and")} `}
          {(outside.cash ?? 0) > 0 && t("ov.outsideCash", { amount: formatKzt(outside.cash) })} {t("ov.outsideTail")}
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
        // Open sections instead of more white cards: where the money went beside when.
        <div className="grid grid-cols-1 gap-x-12 gap-y-10 pt-4 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
          <section aria-labelledby="by-category" className="lg:sticky lg:top-24 lg:self-start">
            <h2 id="by-category" className="section-title">
              {t("ov.byCategory")}
            </h2>
            <p className="mt-0.5 mb-4 text-[0.8125rem] text-muted">{t("ov.byCategoryHint")}</p>
            {o.categories.length ? (
              <CategoryDonut categories={o.categories} total={o.spending} onSelect={openCategory} />
            ) : (
              <p className="rounded-lg bg-surface-2 py-10 text-center text-sm text-muted">{t("ov.noSpending")}</p>
            )}
          </section>

          <section aria-labelledby="transactions">
            <div className="flex items-center justify-between gap-3">
              <h2 id="transactions" className="section-title">
                {t("ov.transactions")}
              </h2>
              {transactions.length > 8 && (
                <button type="button" className="card-btn" onClick={() => setShowAll((v) => !v)}>
                  {showAll ? t("ov.showFewer") : t("ov.showAll", { count: transactions.length })}
                </button>
              )}
            </div>
            <p className="mt-0.5 max-w-[65ch] text-[0.8125rem] text-muted">{t("ov.transactionsHint")}</p>

            {/* iOS "inset grouped" list: a footnote header per day over a rounded group whose
                separators start after the icon, as in Settings and Wallet. */}
            <div className="mt-4 space-y-5">
              {byDay(visible).map((day) => (
                <div key={day.date}>
                  <h3 className="num px-1 pb-2 text-[0.75rem] font-medium tracking-[0.06em] text-muted uppercase">{formatDayWithWeekday(day.date)}</h3>
                  <ul className="overflow-hidden rounded-lg bg-surface ring-1 ring-line">
                    {day.rows.map((tx) => (
                      <li
                        key={tx.id}
                        className="relative px-2 after:absolute after:right-0 after:bottom-0 after:left-[4.375rem] after:h-px after:bg-line last:after:hidden"
                      >
                        <TransactionRow
                          tx={tx}
                          hideDate
                          colour={colourOf(tx)}
                          categories={categories.data}
                          saving={savingId === tx.id}
                          onCategoryChange={(c) => changeCategory(tx.id, c)}
                          onOwnTransfer={(own) => changeOwnTransfer(tx.id, own)}
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            {outside.transactions.length > 0 && (
              <div className="mt-6 rounded-md bg-warn-soft p-2">
                <p className="px-2 pt-1 text-[0.8125rem] font-medium text-warn">
                  {t("ov.notCountedYet", { date: formatDay(o.period.end) })}
                </p>
                {outside.transactions.map((tx) => (
                  <TransactionRow key={tx.id} tx={tx} />
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      <p className="max-w-[65ch] text-[0.8125rem] text-muted">
        {t("ov.footer", { date: formatDay(o.period.end) })}
      </p>
    </div>
  );
}
