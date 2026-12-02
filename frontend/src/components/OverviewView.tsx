import { useState } from "react";
import toast from "react-hot-toast";
import { LuCalendarRange, LuChevronRight, LuHandCoins, LuWallet, LuWalletMinimal } from "react-icons/lu";
import { Link, useSearchParams } from "react-router";

import { categoryLabel, t } from "../i18n";
import { firstError } from "../lib/api";
import { formatDay, formatKzt, formatMonth, formatMonthName } from "../lib/format";
import { CATEGORY_COLORS } from "../lib/categories";
import { logEvent, useCategories, useSetCategory, useSetOwnTransfer } from "../lib/queries";
import type { Overview } from "../lib/types";
import CategoryDetail from "./CategoryDetail";
import InfoCard from "./cards/InfoCard";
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">{formatMonth(o.month)}</p>
          <h1 className="text-2xl font-semibold">
            {t("ov.title", { start: formatDay(o.period.start), end: formatDay(o.period.end) })}
          </h1>
        </div>
        <Link to="/reviews/new" className="add-btn">
          {t("ov.newer")}
        </Link>
      </div>

      {!o.is_current && (
        <Notice tone="warn">
          {t("ov.stale", { end: formatDay(o.period.end) })}
        </Notice>
      )}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <InfoCard
          icon={<LuWallet />}
          label={t("ov.remaining")}
          value={formatKzt(o.remaining)}
          note={t("ov.ofBudget", { budget: formatKzt(o.budget), month: formatMonthName(o.month) })}
          color={o.remaining < 0 ? "bg-red-500 text-white" : "bg-primary text-lime"}
        />
        <InfoCard
          icon={<LuHandCoins />}
          label={t("ov.spent")}
          value={formatKzt(o.spending)}
          note={t("ov.inclCash", { cash: formatKzt(o.cash.amount ?? 0) })}
          color="bg-lime text-ink"
        />
        <InfoCard
          icon={<LuWalletMinimal />}
          label={t("ov.income")}
          value={formatKzt(o.income)}
          note={o.own_transfers ? t("ov.ownNotCounted", { amount: formatKzt(o.own_transfers) }) : undefined}
          color="bg-emerald-500 text-white"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <LuCalendarRange className="text-primary" />
        <span className="text-slate-500">{t("ov.covered")}</span>
        {o.accounts.map((a) => (
          <span key={a.id} className="chip bg-mint text-primary">
            {a.label}
            {a.last4 ? ` ••${a.last4}` : ""} · {t("ov.accountTo", { date: formatDay(a.covered_until) })}
          </span>
        ))}
        <span className="chip bg-mint text-primary">{t("ov.cashDeclared", { date: formatDay(o.cash.until) })}</span>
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
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="card">
              <h5 className="text-lg">{t("ov.byCategory")}</h5>
              <p className="text-xs text-slate-500">{t("ov.byCategoryHint")}</p>
              {o.categories.length ? (
                <>
                  <CategoryPieChart
                    data={o.categories}
                    label={t("ov.totalSpent")}
                    total={formatKzt(o.spending)}
                    onSelect={openCategory}
                  />
                  <ul className="mt-2 divide-y divide-gray-100" aria-label={t("ov.categories")}>
                    {o.categories.map((c, index) => (
                      <li key={c.name}>
                        <button
                          type="button"
                          className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-2.5 text-left text-sm hover:bg-mint"
                          onClick={() => openCategory(c.name)}
                        >
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: CATEGORY_COLORS[index % CATEGORY_COLORS.length] }}
                          />
                          <span className="grow">{categoryLabel(c.name)}</span>
                          <span className="tabular-nums">{formatKzt(c.amount)}</span>
                          <LuChevronRight className="text-slate-400" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="py-10 text-center text-sm text-slate-500">{t("ov.noSpending")}</p>
              )}
            </section>
            <section className="card">
              <h5 className="text-lg">{t("ov.byDay")}</h5>
              <p className="text-xs text-slate-500">{t("ov.byDayHint")}</p>
              <DailySpendingChart data={o.daily} />
            </section>
          </div>

          <section className="card">
            <div className="flex items-center justify-between">
              <h5 className="text-lg">{t("ov.transactions")}</h5>
              {transactions.length > 8 && (
                <button type="button" className="card-btn" onClick={() => setShowAll((v) => !v)}>
                  {showAll ? t("ov.showFewer") : t("ov.showAll", { count: transactions.length })}
                </button>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {t("ov.transactionsHint")}
            </p>
            <div className="mt-3 divide-y divide-gray-100">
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
              <div className="mt-5 rounded-xl bg-amber-50/60 p-3">
                <p className="px-3 text-xs font-medium text-amber-700">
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

      <p className="text-xs text-slate-500">
        {t("ov.footer", { date: formatDay(o.period.end) })}
      </p>
    </div>
  );
}
