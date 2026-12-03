import { useState } from "react";

import { categoryLabel, t } from "../i18n";
import { categoryColours } from "../lib/categories";
import { formatKzt } from "../lib/format";

interface Category {
  name: string;
  amount: number;
}

const SIZE = 200;
const CENTER = SIZE / 2;
const OUTER = 96;
const INNER = 70;
/** Gap between neighbouring slices, in radians. */
const GAP = 0.025;

function point(radius: number, angle: number) {
  return `${CENTER + radius * Math.cos(angle)} ${CENTER + radius * Math.sin(angle)}`;
}

/** An annular slice from angle `a0` to `a1` (radians, clockwise from 12 o'clock). */
function slice(a0: number, a1: number, inner: number, outer: number) {
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return [
    `M ${point(outer, a0)}`,
    `A ${outer} ${outer} 0 ${large} 1 ${point(outer, a1)}`,
    `L ${point(inner, a1)}`,
    `A ${inner} ${inner} 0 ${large} 0 ${point(inner, a0)}`,
    "Z",
  ].join(" ");
}

/** Start and end angle of each category's slice, clockwise from 12 o'clock. */
function layout(categories: Category[]) {
  const sum = categories.reduce((s, c) => s + c.amount, 0);
  const slices: { category: Category; a0: number; a1: number }[] = [];
  let angle = -Math.PI / 2;
  for (const c of categories) {
    const span = sum > 0 ? (c.amount / sum) * Math.PI * 2 : 0;
    const a0 = angle;
    angle += span;
    // One category fills the ring; otherwise leave a gap, but never erase a thin slice.
    const gap = categories.length > 1 ? Math.min(GAP, span / 3) : 0.0001;
    slices.push({ category: c, a0, a1: angle - gap });
  }
  return slices;
}

/**
 * Where the money went, as a ring whose slices are the share of spending, with the total
 * in the middle. Pointing at a slice or a legend row shows that category in the middle;
 * choosing either opens the category's transactions.
 */
export default function CategoryDonut({
  categories,
  total,
  onSelect,
}: {
  categories: Category[];
  total: number;
  onSelect: (name: string) => void;
}) {
  const [active, setActive] = useState<string | null>(null);
  const colourOf = categoryColours(categories);
  const shown = categories.filter((c) => c.amount > 0);
  const shareOf = (amount: number) =>
    total > 0 ? Math.round((amount / total) * 100) : 0;

  const slices = layout(shown);

  const current = shown.find((c) => c.name === active);

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
      <div className="relative w-52 shrink-0 sm:w-56">
        <svg
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="block w-full"
          aria-hidden="true"
        >
          {slices.map(({ category, a0, a1 }) => {
            const on = active === category.name;
            return (
              <path
                key={category.name}
                d={slice(a0, a1, INNER, on ? OUTER + 3 : OUTER)}
                fill={colourOf.get(category.name)}
                className="cursor-pointer transition-opacity duration-150"
                opacity={active && !on ? 0.35 : 1}
                onMouseEnter={() => setActive(category.name)}
                onMouseLeave={() => setActive(null)}
                onClick={() => onSelect(category.name)}
              />
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-12 text-center">
          <span className="line-clamp-2 text-[0.8125rem] leading-tight text-muted">
            {current ? categoryLabel(current.name) : t("ov.totalSpent")}
          </span>
          <span className="num mt-1 font-display text-[1.375rem] leading-none font-semibold text-ink">
            {formatKzt(current ? current.amount : total)}
          </span>
          {current && (
            <span className="num mt-1 text-xs text-muted">
              {shareOf(current.amount)}%
            </span>
          )}
        </div>
      </div>

      <ul
        className="w-full min-w-0 flex-1 space-y-0.5"
        aria-label={t("ov.categories")}
      >
        {shown.map((c) => (
          <li key={c.name}>
            <button
              type="button"
              onClick={() => onSelect(c.name)}
              onMouseEnter={() => setActive(c.name)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(c.name)}
              onBlur={() => setActive(null)}
              aria-label={t("ov.tileLabel", {
                name: categoryLabel(c.name),
                amount: formatKzt(c.amount),
                share: shareOf(c.amount),
              })}
              className={`flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-left transition-colors ${
                active === c.name ? "bg-surface-2" : "hover:bg-surface-2"
              }`}
            >
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-sm"
                style={{ backgroundColor: colourOf.get(c.name) }}
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1 truncate text-sm text-ink">
                {categoryLabel(c.name)}
              </span>
              <span className="num text-[0.8125rem] text-muted">
                {shareOf(c.amount)}%
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
