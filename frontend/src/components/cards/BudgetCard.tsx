import NumberFlow from "@number-flow/react";
import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

import { t, tRich } from "../../i18n";
import { spentByAccount } from "../../lib/categories";
import { formatDay, formatDayWithWeekday, formatKzt, parseIsoDate } from "../../lib/format";
import { monthPace, type Pace } from "../../lib/pace";
import type { Bank, Overview } from "../../lib/types";

const PACE_STYLE: Record<Pace, string> = {
  onTrack: "bg-white/10 text-white",
  ahead: "bg-sun text-night",
  over: "bg-[#ff7a6e] text-night",
};

/** Each bank's own card colour, so a student recognises their cards at a glance. */
const BANK_CARD: Record<Bank, string> = {
  kaspi: "bg-[#E3262B] text-white",
  // Halyk's green darkened a touch so white text passes 4.5:1.
  halyk: "bg-[#087A41] text-white",
};

interface WalletCard {
  key: string;
  name: string;
  detail: string;
  spent: number;
  until: string;
  style: string;
}

/**
 * The overview's one standout element, built on what MONETA does: the student's cards
 * (Kaspi, Halyk) and cash lie fanned out like a wallet, each with what it spent, and
 * beside them their sum: what is left, what that means per day, and a month ruler whose
 * daily bars and sun-coloured fill run against the days gone by.
 */
export default function BudgetCard({ overview: o }: { overview: Overview }) {
  const cash = Math.max(0, o.cash.amount ?? 0);
  const bank = Math.max(0, o.spending - cash);
  const over = o.remaining < 0;
  const p = monthPace(o.month, o.period.end, o.budget, o.spending);
  const spent = spentByAccount(o.transactions);

  const cards: WalletCard[] = [
    ...o.accounts.map((a) => ({
      key: a.id,
      name: a.label,
      detail: a.last4 ? `•• ${a.last4}` : "",
      spent: spent.get(a.id) ?? 0,
      until: t("ov.accountTo", { date: formatDay(a.covered_until) }),
      style: BANK_CARD[a.bank],
    })),
    {
      key: "cash",
      name: t("budget.cash"),
      detail: "₸",
      spent: cash,
      until: t("ov.declaredTo", { date: formatDay(o.cash.until) }),
      style: "bg-sun text-night",
    },
  ];

  const amount = (
    <NumberFlow
      value={Math.abs(Math.round(o.remaining))}
      locales="ru-KZ"
      format={{ maximumFractionDigits: 0 }}
      suffix=" ₸"
      className="num"
    />
  );

  return (
    <section
      aria-label={t("ov.remaining")}
      className="grid gap-8 overflow-hidden rounded-lg bg-night p-6 text-white sm:p-8 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:gap-12"
    >
      <Wallet cards={cards} label={t("budget.sources")} />

      <div className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[0.9375rem] text-white/70">
            {formatDay(o.period.start)} – {formatDay(o.period.end)}
          </p>
          <p className={`chip ${PACE_STYLE[p.pace]}`}>{t(`budget.pace.${p.pace}`)}</p>
        </div>

        <h2 className="mt-4 font-display text-[2.5rem] leading-[1.05] font-bold tracking-[-0.01em] text-balance sm:text-[3.25rem]">
          {tRich(over ? "budget.overSentence" : "budget.leftSentence", { amount })}
        </h2>
        <p className="mt-3 max-w-[48ch] text-[1.0625rem] text-white/75">
          {p.perDay !== null
            ? t("budget.perDay", { amount: formatKzt(p.perDay) })
            : t("budget.of", { budget: formatKzt(o.budget) })}
        </p>

        <MonthRuler overview={o} bank={bank} cash={cash} pace={p} />

        <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-3 border-t border-white/10 pt-5">
          <Stat label={t("budget.totalSpent")} value={formatKzt(o.spending)} note={t("budget.of", { budget: formatKzt(o.budget) })} />
          <Stat
            label={t("ov.income")}
            value={formatKzt(o.income)}
            note={
              [
                o.own_transfers ? t("ov.ownNotCounted", { amount: formatKzt(o.own_transfers) }) : "",
                o.loans ? t("ov.loansNotCounted", { amount: formatKzt(o.loans) }) : "",
              ]
                .filter(Boolean)
                .join(". ") || undefined
            }
          />
        </dl>
      </div>
    </section>
  );
}

/**
 * The sources fanned like cards in a wallet, cash in front. Each lifts when pointed at;
 * on phones the fan is shallower so all three still fit.
 */
function Wallet({ cards, label }: { cards: WalletCard[]; label: string }) {
  const n = cards.length;
  return (
    <ul aria-label={label} className="relative mx-auto h-[15.5rem] w-full max-w-[22rem] sm:h-[17rem]">
      {cards.map((card, i) => {
        // Spread around the middle card: back cards tilt left, front cards tilt right.
        const offset = i - (n - 1) / 2;
        return (
          <li
            key={card.key}
            className="absolute inset-x-0 top-0 mx-auto w-[88%] transition-transform duration-300 ease-out motion-safe:hover:-translate-y-2"
            style={{
              transform: `translateY(${i * 2.9}rem) rotate(${offset * 3}deg)`,
              zIndex: i + 1,
            }}
          >
            <div
              className={`flex aspect-[1.586] flex-col justify-between rounded-lg p-4 shadow-[0_18px_40px_-18px_rgb(0_0_0/0.6)] ring-1 ring-white/10 sm:p-5 ${card.style}`}
            >
              {/* Name and amount on the top edge, so they show even on cards behind. */}
              <div className="flex items-baseline justify-between gap-3">
                <p className="truncate text-[0.9375rem] font-semibold">{card.name}</p>
                <p className="num shrink-0 font-display text-[1.25rem] leading-none font-semibold">
                  −{formatKzt(card.spent)}
                </p>
              </div>
              <div className="flex items-end justify-between gap-3 text-xs opacity-80">
                <p>{card.until}</p>
                <p className="num text-sm">{card.detail}</p>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Spending by day as bars, the budget filling below them, and where the month is. */
function MonthRuler({
  overview: o,
  bank,
  cash,
  pace: p,
}: {
  overview: Overview;
  bank: number;
  cash: number;
  pace: ReturnType<typeof monthPace>;
}) {
  const over = o.remaining < 0;
  const scale = Math.max(o.budget, o.spending, 1);
  const pct = (v: number) => `${Math.min(100, (v / scale) * 100)}%`;
  const budgetWidth = (o.budget / scale) * 100;
  const asOfLeft = Math.min(budgetWidth * p.timeShare, 100);

  // Bank purchases per day of the month (cash has no dates).
  const perDay = new Array<number>(p.daysInMonth).fill(0);
  for (const d of o.daily) {
    const day = parseIsoDate(d.date).getDate();
    if (day >= 1 && day <= p.daysInMonth) perDay[day - 1] += d.amount;
  }
  const highest = Math.max(...perDay, 1);

  // Reading one day: the bar under the pointer, finger or arrow keys.
  const days = p.daysInMonth;
  const [active, setActive] = useState<number | null>(null);
  const hideTimer = useRef(0);
  const cumulative = perDay.reduce<number[]>((acc, v, i) => [...acc, (acc[i - 1] ?? 0) + v], []);
  const norm = o.budget / days;
  const dayIso = (i: number) => `${o.month.slice(0, 8)}${String(i + 1).padStart(2, "0")}`;

  const pick = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.floor(((e.clientX - box.left) / box.width) * days);
    window.clearTimeout(hideTimer.current);
    setActive(Math.min(days - 1, Math.max(0, i)));
  };
  // A mouse reads while it is over the bars; a finger keeps the card for a moment after lifting.
  const release = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse") setActive(null);
    else hideTimer.current = window.setTimeout(() => setActive(null), 2500);
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (step !== undefined) {
      e.preventDefault();
      setActive((a) => Math.min(days - 1, Math.max(0, (a ?? p.asOfDay - 1) + step)));
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      setActive(e.key === "Home" ? 0 : days - 1);
    } else if (e.key === "Escape") setActive(null);
  };

  return (
    <div className="relative mt-8">
      {active !== null && (
        <DayCard
          key={active}
          title={formatDayWithWeekday(dayIso(active))}
          future={active + 1 > p.asOfDay}
          day={perDay[active]}
          total={cumulative[active]}
          norm={norm}
          budget={o.budget}
          lastDay={formatDay(o.period.end)}
          left={((active + 0.5) / days) * budgetWidth}
        />
      )}
      <div
        role="group"
        tabIndex={0}
        aria-label={t("budget.chart")}
        className="flex h-14 cursor-crosshair touch-pan-y items-end justify-between gap-[2px] rounded-sm select-none [transform:translateZ(0)]"
        style={{ width: `${budgetWidth}%` }}
        onPointerEnter={pick}
        onPointerMove={pick}
        onPointerDown={pick}
        onPointerLeave={release}
        onPointerUp={(e) => e.pointerType !== "mouse" && release(e)}
        onPointerCancel={() => setActive(null)}
        onFocus={() => setActive((a) => a ?? p.asOfDay - 1)}
        onBlur={() => setActive(null)}
        onKeyDown={onKey}
      >
        {perDay.map((value, i) => (
          <span key={i} className="flex h-full flex-1 items-end" aria-hidden="true">
            <span
              className={`w-full rounded-t-[2px] ${
                i === active ? "bg-sun" : i < p.asOfDay ? "bg-white/35" : "bg-white/10"
              }`}
              style={{ height: value ? `${Math.max(10, (value / highest) * 100)}%` : "2px" }}
            />
          </span>
        ))}
      </div>

      <div className="relative mt-1.5">
        <div
          className="flex h-3 w-full overflow-hidden rounded-full bg-white/12"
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
            <span className="h-full bg-sun" style={{ width: pct(bank) }} />
            <span className="h-full bg-sun/55" style={{ width: pct(cash) }} />
            {over && <span className="h-full bg-[#ff7a6e]" style={{ width: pct(-o.remaining) }} />}
          </div>
        </div>
        {/* Where the month is: the last date every source covers. */}
        <span
          className="absolute -top-14 -bottom-1.5 w-0.5 -translate-x-1/2 rounded-full bg-white/80"
          style={{ left: `${asOfLeft}%` }}
          aria-hidden="true"
        />
      </div>

      <div className="mt-2 flex justify-between text-xs text-white/55" style={{ width: `${budgetWidth}%` }} aria-hidden="true">
        <span>1</span>
        <span>{p.daysInMonth}</span>
      </div>

      <p className="mt-3 text-[0.875rem] text-white/70">
        {t("budget.paceHint", {
          spent: Math.round(Math.min(p.spentShare, 9.99) * 100),
          time: Math.round(p.timeShare * 100),
          day: formatDay(o.period.end),
        })}
      </p>
    </div>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[0.8125rem] text-white/65">{label}</dt>
      <dd className="num mt-0.5 font-display text-[1.1875rem] font-semibold">{value}</dd>
      {note && <dd className="mt-0.5 text-xs text-white/60">{note}</dd>}
    </div>
  );
}

/** The card over the chart: one day's spending, the total so far, and how that compares. */
function DayCard({
  title,
  future,
  day,
  total,
  norm,
  budget,
  lastDay,
  left,
}: {
  title: string;
  future: boolean;
  day: number;
  total: number;
  norm: number;
  budget: number;
  lastDay: string;
  /** Centre of the chosen day, in percent of the card's width. */
  left: number;
}) {
  const share = budget > 0 ? Math.round((total / budget) * 100) : 0;
  const gap = Math.abs(day - norm);
  return (
    <div
      role="status"
      className="pointer-events-none absolute bottom-full z-10 mb-3 w-60 max-w-full rounded-lg bg-white p-3.5 text-night shadow-popover"
      // translate3d gives the card its own layer: Safari otherwise kept painting the
      // previous day's text inside the rounded, clipped budget card.
      style={{ left: `clamp(7.5rem, ${left}%, calc(100% - 7.5rem))`, transform: "translate3d(-50%, 0, 0)" }}
    >
      <p className="text-[0.8125rem] font-semibold">{title}</p>
      {future ? (
        <p className="mt-1.5 text-xs leading-snug text-night/65">{t("budget.tip.future", { date: lastDay })}</p>
      ) : (
        <dl className="mt-2 space-y-2 text-xs">
          <div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-night/65">{t("budget.tip.day")}</dt>
              <dd className="num font-display text-[0.9375rem] font-semibold">{formatKzt(day)}</dd>
            </div>
            {day > 0 && gap >= 1 && (
              <dd className={`mt-0.5 text-right ${day > norm ? "text-[#b3382c]" : "text-[#13804f]"}`}>
                {t(day > norm ? "budget.tip.above" : "budget.tip.below", { amount: formatKzt(gap) })}
              </dd>
            )}
          </div>
          <div className="border-t border-night/10 pt-2">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-night/65">{t("budget.tip.soFar")}</dt>
              <dd className="num font-display text-[0.9375rem] font-semibold">{formatKzt(total)}</dd>
            </div>
            <dd className="mt-0.5 text-right text-night/65">{t("budget.tip.ofBudget", { share })}</dd>
          </div>
          <dd className="text-[0.6875rem] text-night/50">{t("ov.byDayHint")}</dd>
        </dl>
      )}
    </div>
  );
}
