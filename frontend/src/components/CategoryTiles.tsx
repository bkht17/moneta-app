import { categoryLabel, t } from "../i18n";
import { CATEGORY_COLORS, textOn } from "../lib/categories";
import { formatKzt } from "../lib/format";
import { squarify } from "../lib/treemap";

interface Category {
  name: string;
  amount: number;
}

/**
 * Where the money went, as tiles whose area is the share of spending: the biggest
 * category is visibly the biggest. Every tile is a button that opens the category's
 * transactions; small tiles keep their name and amount in the button's label.
 */
export default function CategoryTiles({
  categories,
  total,
  onSelect,
}: {
  categories: Category[];
  total: number;
  onSelect: (name: string) => void;
}) {
  const colourOf = new Map(categories.map((c, i) => [c.name, CATEGORY_COLORS[i % CATEGORY_COLORS.length]]));
  const tiles = squarify(categories, (c) => c.amount, 1.35);

  // Taller on phones so small tiles still fit a name and amount; areas stay proportional.
  return (
    <ul className="relative aspect-square w-full sm:aspect-[1.35]" aria-label={t("ov.categories")}>
      {tiles.map(({ item, x, y, w, h }) => {
        const colour = colourOf.get(item.name)!;
        const share = total > 0 ? Math.round((item.amount / total) * 100) : 0;
        const roomy = w > 22 && h > 18;
        const showShare = roomy && h > 26;
        const fits = w > 12 && h > 10;
        return (
          <li
            key={item.name}
            className="absolute p-[3px]"
            style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }}
          >
            <button
              type="button"
              onClick={() => onSelect(item.name)}
              aria-label={t("ov.tileLabel", { name: categoryLabel(item.name), amount: formatKzt(item.amount), share })}
              title={`${categoryLabel(item.name)} · ${formatKzt(item.amount)}`}
              className="@container flex h-full w-full cursor-pointer flex-col justify-between overflow-hidden rounded-xl p-3 text-left transition-[filter,transform] duration-150 hover:brightness-105 active:scale-[0.98] sm:p-4"
              style={{ backgroundColor: colour, color: textOn(colour) }}
            >
              {fits && (
                <span className={`font-semibold leading-tight ${roomy ? "text-[clamp(0.8125rem,11cqw,0.9375rem)]" : "truncate text-[0.8125rem]"}`}>
                  {categoryLabel(item.name)}
                </span>
              )}
              {roomy && (
                <span>
                  <span className="num block font-display text-[clamp(0.9375rem,17cqw,1.375rem)] leading-none font-semibold whitespace-nowrap">
                    {formatKzt(item.amount)}
                  </span>
                  {showShare && <span className="num mt-1 block text-xs opacity-80">{share}%</span>}
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
