import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

import { categoryLabel } from "../../i18n";
import { CATEGORY_COLORS } from "../../lib/categories";
import ChartTooltip from "./ChartTooltip";

interface Props {
  data: { name: string; amount: number }[];
  label: string;
  total: string;
  /** Called with a category name when its slice is clicked. */
  onSelect?: (name: string) => void;
}

/** Donut only: the list under it is the legend, so the chart doesn't repeat it. */
export default function CategoryPieChart({ data, label, total, onSelect }: Props) {
  // Show translated names in the tooltip; clicks still report the API name.
  const rows = data.map((d) => ({ ...d, label: categoryLabel(d.name) }));
  return (
    <div className="relative my-2">
      <ResponsiveContainer width="100%" height={260}>
        <PieChart>
          <Pie
            data={rows}
            dataKey="amount"
            nameKey="label"
            cx="50%"
            cy="50%"
            outerRadius={112}
            innerRadius={86}
            paddingAngle={data.length > 1 ? 1.5 : 0}
            cornerRadius={4}
            stroke="none"
            onClick={onSelect ? (_, index) => data[index] && onSelect(data[index].name) : undefined}
          >
            {data.map((entry, index) => (
              <Cell
                key={entry.name}
                fill={CATEGORY_COLORS[index % CATEGORY_COLORS.length]}
                className={onSelect ? "cursor-pointer outline-none" : undefined}
              />
            ))}
          </Pie>
          <Tooltip content={<ChartTooltip />} />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[0.8125rem] text-muted">{label}</span>
        <span className="num text-[1.375rem] font-semibold tracking-[-0.02em]">{total}</span>
      </div>
    </div>
  );
}
