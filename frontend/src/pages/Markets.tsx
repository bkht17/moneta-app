import { useState } from "react";
import { LuArrowRight } from "react-icons/lu";
import { Link } from "react-router";

import NewsRow from "../components/cards/NewsRow";
import MarketCard from "../components/markets/MarketCard";
import MarketDetail from "../components/markets/MarketDetail";
import Notice from "../components/ui/Notice";
import Spinner from "../components/ui/Spinner";
import { t } from "../i18n";
import { features } from "../lib/features";
import { marketGroupName } from "../lib/markets";
import { formatRelativeTime } from "../lib/news";
import { useMarkets, useYahooNews } from "../lib/queries";
import type { MarketRange } from "../lib/types";

/**
 * Prices from Yahoo Finance: currencies against the tenge, crypto, Kazakh companies and
 * world markets as cards with a month's sparkline. A card opens its large chart.
 */
export default function Markets() {
  const markets = useMarkets();
  const [open, setOpen] = useState<string | null>(null);
  const [range, setRange] = useState<MarketRange>("1mo");

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="page-title">{t("markets.title")}</h1>

      {markets.isPending ? (
        <Spinner label={t("markets.loading")} />
      ) : markets.isError || !markets.data.available ? (
        <Notice>
          <p>{t("markets.unavailable")}</p>
          <button
            type="button"
            className="card-btn mt-3"
            disabled={markets.isFetching}
            onClick={() => markets.refetch()}
          >
            {markets.isFetching ? t("news.trying") : t("news.tryAgain")}
          </button>
        </Notice>
      ) : (
        <>
          {markets.data.stale && <Notice>{t("markets.stale")}</Notice>}
          {markets.data.groups
            .filter((group) => group.items.length)
            .map((group) => {
              const opened = group.items.find((item) => item.id === open);
              return (
                <section key={group.id} aria-labelledby={`group-${group.id}`} className="space-y-3">
                  <h2 id={`group-${group.id}`} className="section-title">
                    {marketGroupName(group.id)}
                  </h2>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                    {group.items.map((item) => (
                      <MarketCard
                        key={item.id}
                        item={item}
                        open={open === item.id}
                        controls={`chart-${item.id}`}
                        onToggle={() => setOpen(open === item.id ? null : item.id)}
                      />
                    ))}
                  </div>
                  {opened && (
                    <MarketDetail
                      id={`chart-${opened.id}`}
                      item={opened}
                      usdKzt={markets.data.usd_kzt}
                      range={range}
                      onRange={setRange}
                      onClose={() => setOpen(null)}
                    />
                  )}
                </section>
              );
            })}
          <p className="text-xs text-faint">
            Yahoo Finance · {t("news.updated", { when: formatRelativeTime(markets.data.fetched_at) })}
          </p>
        </>
      )}

      <YahooNews />

      {features.news && (
        <Link
          to="/news"
          className="card flex items-center justify-between gap-3 py-4 transition-colors hover:bg-surface-2 sm:py-4"
        >
          <span className="font-medium">{t("markets.kzNews")}</span>
          <LuArrowRight className="text-muted" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}

function YahooNews() {
  const news = useYahooNews();
  if (news.isPending) return null;
  const items = news.data?.available ? news.data.items : [];

  return (
    <section className="card py-3 sm:py-4" aria-labelledby="yahoo-news">
      <div className="flex items-center justify-between gap-3 pt-2">
        <h2 id="yahoo-news" className="section-title min-w-0">
          {t("markets.news")}
        </h2>
        {features.news && (
          <Link to="/news?feed=world" className="card-btn shrink-0">
            {t("news.all")}
          </Link>
        )}
      </div>
      {items.length ? (
        <>
          <ul className="-mx-2 mt-1 divide-y divide-line">
            {items.slice(0, 6).map((item) => (
              <li key={item.id}>
                <NewsRow item={item} placement="markets" thumb />
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="py-3 text-sm text-muted">{t("markets.newsUnavailable")}</p>
      )}
    </section>
  );
}
