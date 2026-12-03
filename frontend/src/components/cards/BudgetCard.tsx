import NumberFlow from "@number-flow/react";

import { t } from "../../i18n";
import { formatDay, formatKzt, formatMonthName } from "../../lib/format";
import type { Overview } from "../../lib/types";

/**
 * The overview's one standout element: what is left of the month's budget, with a meter
 * that splits the budget into bank spending, cash and what remains. Everything else on
 * the page stays quiet so this reads first.
 */
export default function BudgetCard({ overview: o }: { overview: Overview }) {
  const cash = Math.max(0, o.cash.amount ?? 0);
  const bank = Math.max(0, o.spending - cash);
  const over = o.remaining < 0;
  const scale = Math.max(o.budget, o.spending, 1);
  const pct = (v: number) => `${Math.min(100, (v / scale) * 100)}%`;
  const monthName = formatMonthName(o.month);

  return (
    <section
      aria-label={t("ov.remaining")}
      className="relative overflow-hidden rounded-[28px] bg-wallet p-6 text-white sm:p-8"
    >
      <p className="text-[0.9375rem] text-white/70">
        {formatDay(o.period.start)} – {formatDay(o.period.end)}
      </p>
      <h2 className="mt-1 text-[1.0625rem] font-medium text-white/90">
        {over ? t("budget.overBy") : t("budget.leftIn", { month: monthName })}
      </h2>
      <p className="num mt-1 text-[3.25rem] leading-none font-semibold tracking-[-0.04em] sm:text-[4.5rem]">
        <NumberFlow
          value={Math.abs(Math.round(o.remaining))}
          locales="ru-KZ"
          format={{ maximumFractionDigits: 0 }}
          suffix=" ₸"
        />
      </p>
      <p className="mt-2 text-[0.9375rem] text-white/70">{t("budget.of", { budget: formatKzt(o.budget) })}</p>

      <div
        className="mt-7 flex h-3 w-full overflow-hidden rounded-full bg-white/12"
        role="img"
        aria-label={t("budget.meter", {
          bank: formatKzt(bank),
          cash: formatKzt(cash),
          rest: over
            ? t("budget.meterOver", { amount: formatKzt(-o.remaining) })
            : t("budget.meterLeft", { amount: formatKzt(o.remaining) }),
        })}
      >
        {/* One wrapper grows, so the segments stay joined while it animates. */}
        <div className="meter-fill flex h-full w-full">
          <span className="h-full bg-lime" style={{ width: pct(bank) }} />
          <span className="h-full bg-lime/55" style={{ width: pct(cash) }} />
          {over && <span className="h-full bg-[#ff7a6e]" style={{ width: pct(-o.remaining) }} />}
        </div>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
        <Stat swatch="bg-lime" label={t("budget.bank")} value={formatKzt(bank)} />
        <Stat swatch="bg-lime/55" label={t("budget.cash")} value={formatKzt(cash)} />
        <Stat label={t("budget.totalSpent")} value={formatKzt(o.spending)} />
        <Stat
          label={t("ov.income")}
          value={formatKzt(o.income)}
          note={o.own_transfers ? t("ov.ownNotCounted", { amount: formatKzt(o.own_transfers) }) : undefined}
        />
      </dl>
    </section>
  );
}

function Stat({ swatch, label, value, note }: { swatch?: string; label: string; value: string; note?: string }) {
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-2 text-[0.8125rem] text-white/65">
        {swatch && <span className={`h-2 w-2 rounded-full ${swatch}`} aria-hidden="true" />}
        {label}
      </dt>
      <dd className="num mt-0.5 text-[1.0625rem] font-semibold">{value}</dd>
      {note && <dd className="mt-0.5 text-xs text-white/60">{note}</dd>}
    </div>
  );
}
