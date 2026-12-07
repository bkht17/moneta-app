import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { LuX } from "react-icons/lu";

import { t } from "../../i18n";
import {
  MARKET_RANGES,
  TREND_STROKE,
  TREND_TEXT,
  formatChangePct,
  formatPointTime,
  formatPrice,
  formatTenge,
  inTenge,
  marketName,
  seriesChangePct,
  trendOf,
} from "../../lib/markets";
import { useMarketHistory } from "../../lib/queries";
import type { MarketItem, MarketRange } from "../../lib/types";
import SegmentedControl from "../ui/SegmentedControl";
import Spinner from "../ui/Spinner";

const W = 1000;
const H = 300;

/**
 * The large chart of one instrument: a period switcher, the change over the period and a
 * line you can point at (mouse, finger or arrow keys) to read the price on any date.
 */
export default function MarketDetail({
  id,
  item,
  usdKzt,
  range,
  onRange,
  onClose,
}: {
  id: string;
  item: MarketItem;
  usdKzt: number | null;
  range: MarketRange;
  onRange: (range: MarketRange) => void;
  onClose: () => void;
}) {
  const history = useMarketHistory(item.id, range);
  const points = history.data?.available ? history.data.points : [];
  const closes = points.map((p) => p.close);
  const change = seriesChangePct(closes);
  const trend = trendOf(change);
  const name = marketName(item.id);

  return (
    <section id={id} aria-label={name} className="card col-span-full space-y-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="section-title">
            {name} <span className="text-sm font-normal text-muted">{item.symbol}</span>
          </h3>
          <p className="num mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-display text-[1.75rem] leading-none font-semibold">
              {formatPrice(item.price, item.currency, item.index)}
            </span>
            {change != null && (
              <span className={`text-sm font-semibold ${TREND_TEXT[trend]}`}>
                {t("markets.change", { change: formatChangePct(change) })}
              </span>
            )}
          </p>
          {item.price_kzt != null && (
            <p className="num mt-1 text-sm text-muted">{t("markets.inTenge", { amount: formatTenge(item.price_kzt) })}</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <SegmentedControl
            size="sm"
            label={t("markets.rangeLabel")}
            value={range}
            onChange={onRange}
            options={MARKET_RANGES.map((r) => ({ value: r, label: t(`markets.range.${r}`) }))}
          />
          <button type="button" className="card-btn px-2.5" onClick={onClose} aria-label={t("markets.close")}>
            <LuX aria-hidden="true" />
          </button>
        </div>
      </div>

      {history.isPending ? (
        <div className="flex h-56 items-center justify-center sm:h-64">
          <Spinner />
        </div>
      ) : points.length < 2 ? (
        <p className="flex h-56 items-center justify-center text-sm text-muted sm:h-64">
          {history.isError || !history.data.available ? t("markets.unavailable") : t("markets.chartEmpty")}
        </p>
      ) : (
        <PriceChart
          // A new period starts with nothing picked.
          key={range}
          points={points}
          range={range}
          stroke={TREND_STROKE[trend]}
          format={(v) => formatPrice(v, item.currency, item.index)}
          tenge={(v) => inTenge(item, v, usdKzt)}
          busy={history.isFetching}
        />
      )}
    </section>
  );
}

function PriceChart({
  points,
  range,
  stroke,
  format,
  tenge,
  busy,
}: {
  points: { t: string; close: number }[];
  range: MarketRange;
  stroke: string;
  format: (value: number) => string;
  tenge: (value: number) => number | null;
  busy: boolean;
}) {
  const [active, setActive] = useState<number | null>(null);
  const closes = points.map((p) => p.close);
  const low = Math.min(...closes);
  const high = Math.max(...closes);
  const pad = (high - low) * 0.08 || high * 0.01 || 1;
  const bottom = low - pad;
  const span = high + pad - bottom;
  const last = points.length - 1;
  const x = (i: number) => (i / last) * 100;
  const y = (v: number) => (1 - (v - bottom) / span) * 100;
  const line = points.map((p, i) => `${(x(i) * W) / 100},${(y(p.close) * H) / 100}`).join(" L");
  const area = `M0,${H} L${line} L${W},${H} Z`;

  function pick(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const fraction = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    setActive(Math.round(fraction * last));
  }

  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (step) {
      event.preventDefault();
      setActive((i) => Math.min(last, Math.max(0, (i ?? last) + step)));
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      setActive(event.key === "Home" ? 0 : last);
    } else if (event.key === "Escape") {
      setActive(null);
    }
  }

  const point = active != null ? points[active] : null;
  const left = active != null ? x(active) : 0;
  // Keep the card inside the chart near its edges.
  const shift = left < 18 ? "0%" : left > 82 ? "-100%" : "-50%";
  const pointTenge = point ? tenge(point.close) : null;

  return (
    <div>
      <div
        role="group"
        tabIndex={0}
        aria-label={t("markets.chart")}
        onPointerMove={pick}
        onPointerDown={pick}
        onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
        onKeyDown={onKey}
        onBlur={() => setActive(null)}
        className={`relative h-72 touch-pan-y rounded-md select-none [transform:translateZ(0)] sm:h-80 ${busy ? "opacity-60" : ""}`}
      >
        {/* The top band holds the price card, so it never covers the controls above. */}
        <div className="absolute inset-x-0 top-[4.5rem] bottom-0">
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
            <path d={area} fill={stroke} opacity="0.08" />
            <path
              d={`M${line}`}
              fill="none"
              stroke={stroke}
              strokeWidth="2"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <span className="num pointer-events-none absolute top-0 right-0 text-[0.6875rem] text-faint">{format(high)}</span>
          <span className="num pointer-events-none absolute right-0 bottom-0 text-[0.6875rem] text-faint">{format(low)}</span>
          {point && (
            <span
              className="pointer-events-none absolute h-2.5 w-2.5 rounded-full ring-2 ring-surface"
              style={{
                left: `${left}%`,
                top: `${y(point.close)}%`,
                backgroundColor: stroke,
                transform: "translate3d(-50%, -50%, 0)",
              }}
              aria-hidden="true"
            />
          )}
        </div>

        {point ? (
          <>
            <span
              className="pointer-events-none absolute top-[4.5rem] bottom-0 w-px bg-line"
              style={{ left: `${left}%` }}
              aria-hidden="true"
            />
            <div
              // A fresh element per point: Safari otherwise keeps painting the old text.
              key={active}
              role="status"
              className="pointer-events-none absolute top-0 z-10 rounded-md bg-surface px-3 py-1.5 shadow-lg ring-1 ring-line"
              style={{ left: `${left}%`, transform: `translate3d(${shift}, 0, 0)` }}
            >
              <p className="text-xs whitespace-nowrap text-muted">{formatPointTime(point.t, range)}</p>
              <p className="num text-sm font-semibold whitespace-nowrap">{format(point.close)}</p>
              {pointTenge != null && (
                <p className="num text-xs whitespace-nowrap text-muted">
                  {t("markets.inTenge", { amount: formatTenge(pointTenge) })}
                </p>
              )}
            </div>
          </>
        ) : (
          <p className="pointer-events-none absolute top-0 left-0 text-xs text-faint">{t("markets.hint")}</p>
        )}
      </div>
      <div className="num mt-2 flex justify-between text-xs text-muted">
        <span>{formatPointTime(points[0].t, range)}</span>
        <span>{formatPointTime(points[last].t, range)}</span>
      </div>
    </div>
  );
}
