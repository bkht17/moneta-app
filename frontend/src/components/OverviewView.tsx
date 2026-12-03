import { useState } from "react";
import { LuChevronRight } from "react-icons/lu";
import { Link, useSearchParams } from "react-router";
import { toast } from "sonner";

import { categoryLabel, t } from "../i18n";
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

      <div className="flex flex-wrap items-center gap-2 text-[0.8125rem]">
        <span className="text-muted">{t("ov.covered")}</span>
        {o.accounts.map((a) => (
          <span key={a.id} className="chip bg-surface text-ink ring-1 ring-line">
            {a.label}
            {a.last4 ? ` ••${a.last4}` : ""}
            <span className="text-muted">{t("ov.accountTo", { date: formatDay(a.covered_until) })}</span>
          </span>
        ))}
        <span className="chip bg-surface text-ink ring-1 ring-line">
          {t("budget.cash")} <span className="text-muted">{t("ov.declaredTo", { date: formatDay(o.cash.until) })}</span>
        </span>
      </div>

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
        <>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section className="card" aria-labelledby="by-category">
              <h2 id="by-category" className="section-title">
                {t("ov.byCategory")}
              </h2>
              <p className="mt-0.5 text-[0.8125rem] text-muted">{t("ov.byCategoryHint")}</p>
              {o.categories.length ? (
                <>
                  <CategoryPieChart
                    data={o.categories}
                    label={t("ov.totalSpent")}
                    total={formatKzt(o.spending)}
                    onSelect={openCategory}
                  />
                  <ul className="-mx-2 divide-y divide-line" aria-label={t("ov.categories")}>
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
                          <span className="grow">{categoryLabel(c.name)}</span>
                          <span className="num font-medium">{formatKzt(c.amount)}</span>
                          <LuChevronRight className="text-faint" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="py-10 text-center text-sm text-muted">{t("ov.noSpending")}</p>
              )}
            </section>
            <section className="card" aria-labelledby="by-day">
              <h2 id="by-day" className="section-title">
                {t("ov.byDay")}
              </h2>
              <p className="mt-0.5 text-[0.8125rem] text-muted">{t("ov.byDayHint")}</p>
              <DailySpendingChart data={o.daily} />
            </section>
          </div>

          <section className="card" aria-labelledby="transactions">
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
            <p className="mt-1 max-w-[65ch] text-[0.8125rem] text-muted">
              {t("ov.transactionsHint")}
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
                  {t("ov.notCountedYet", { date: formatDay(o.period.end) })}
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
        {t("ov.footer", { date: formatDay(o.period.end) })}
      </p>
    </div>
  );
}
