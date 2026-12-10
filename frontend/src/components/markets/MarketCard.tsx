import { t } from "../../i18n";
import { TREND_TEXT, formatChangePct, formatPrice, formatTenge, marketName, trendOf } from "../../lib/markets";
import type { MarketItem } from "../../lib/types";
import Sparkline from "./Sparkline";

/** One instrument: price, change since the previous close and a month's sparkline. */
export default function MarketCard({
  item,
  open,
  controls,
  onToggle,
}: {
  item: MarketItem;
  open: boolean;
  controls: string;
  onToggle: () => void;
}) {
  const name = marketName(item.id);
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      aria-controls={controls}
      aria-label={open ? `${name}. ${t("markets.close")}` : t("markets.open", { name })}
      className={`flex min-w-0 cursor-pointer flex-col gap-1 rounded-lg bg-surface p-3.5 text-left ring-1 transition-[box-shadow,background-color] sm:p-4 ${
        open ? "bg-primary-soft/40 ring-2 ring-primary" : "ring-line hover:bg-surface-2"
      }`}
    >
      <span className="flex items-baseline justify-between gap-2">
        <span className="min-w-0 truncate text-[0.8125rem] font-medium text-muted">{name}</span>
        <span className={`num shrink-0 text-xs font-semibold ${TREND_TEXT[trendOf(item.change_pct)]}`}>
          {formatChangePct(item.change_pct)}
        </span>
      </span>
      <span className="num truncate font-display text-[1.125rem] leading-tight font-semibold text-ink sm:text-[1.25rem]">
        {formatPrice(item.price, item.currency, item.index)}
      </span>
      {/* Currencies need no second line: their price already is in tenge. */}
      {item.currency !== "KZT" && (
        <span className="num truncate text-xs text-muted">
          {item.price_kzt != null ? t("markets.inTenge", { amount: formatTenge(item.price_kzt) }) : item.symbol}
        </span>
      )}
      <Sparkline values={item.spark} className="mt-1.5 h-8 w-full" />
    </button>
  );
}
