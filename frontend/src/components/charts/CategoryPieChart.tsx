import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

import { categoryLabel } from "../../i18n";
import { CATEGORY_COLORS } from "../../lib/categories";
import ChartTooltip from "./ChartTooltip";

interface Props {
  data: { name: string; amount: number }[];
  label: string;
  total: string;
  /** Called with a category name when its slice or legend entry is clicked. */
  onSelect?: (name: string) => void;
}

export default function CategoryPieChart({ data, label, total, onSelect }: Props) {
  // Show translated names; clicks still report the API name.
  const rows = data.map((d) => ({ ...d, label: categoryLabel(d.name) }));
  return (
    <ResponsiveContainer width="100%" height={380}>
      <PieChart>
        <Pie
          data={rows}
          dataKey="amount"
          nameKey="label"
          cx="50%"
          cy="45%"
          outerRadius={130}
          innerRadius={100}
          labelLine={false}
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
        <Legend
          iconType="circle"
          wrapperStyle={{ fontSize: 12, cursor: onSelect ? "pointer" : undefined }}
          onClick={
            onSelect
              ? (entry) => {
                  const row = rows.find((r) => r.label === entry.value);
                  if (row) onSelect(row.name);
                }
              : undefined
          }
          formatter={(value: string) => <span className="text-ink">{value}</span>}
        />
        <text x="50%" y="45%" dy={-20} textAnchor="middle" fill="#5A6E64" fontSize="14px">
          {label}
        </text>
        <text x="50%" y="45%" dy={12} textAnchor="middle" fill="#10261C" fontSize="22px" fontWeight={600}>
          {total}
        </text>
      </PieChart>
    </ResponsiveContainer>
  );
}
