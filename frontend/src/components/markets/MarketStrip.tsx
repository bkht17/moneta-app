import { LuArrowRight } from "react-icons/lu";
import { Link } from "react-router";

import { t } from "../../i18n";
import { TREND_TEXT, formatChangePct, formatPrice, marketName, trendOf } from "../../lib/markets";
import { useMarkets } from "../../lib/queries";

const SHOWN = ["usd", "eur", "rub", "btc"];

/** Today's main rates on the overview, linking to the Markets page. Hidden if Yahoo is down. */
export default function MarketStrip() {
  const markets = useMarkets();
  if (!markets.data?.available) return null;
  const items = markets.data.groups.flatMap((g) => g.items).filter((i) => SHOWN.includes(i.id));
  if (!items.length) return null;

  return (
    <section className="card py-4 sm:py-4" aria-label={t("markets.strip")}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[0.8125rem] font-semibold text-muted">{t("markets.strip")}</h2>
        <Link to="/markets" className="inline-flex items-center gap-1 text-[0.8125rem] font-medium text-primary hover:underline">
          {t("markets.all")}
          <LuArrowRight aria-hidden="true" />
        </Link>
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
        {items.map((item) => (
          <li key={item.id} className="min-w-0">
            <p className="truncate text-xs text-muted" title={marketName(item.id)}>
              {item.id.toUpperCase()}
            </p>
            <p className="num flex flex-wrap items-baseline gap-x-2">
              <span className="text-[0.9375rem] font-semibold">{formatPrice(item.price, item.currency, item.index)}</span>
              <span className={`text-xs font-medium ${TREND_TEXT[trendOf(item.change_pct)]}`}>
                {formatChangePct(item.change_pct)}
              </span>
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
