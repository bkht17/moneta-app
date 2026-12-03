import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { t } from "../../i18n";
import { formatDay } from "../../lib/format";
import ChartTooltip from "./ChartTooltip";

/** Bar and axis colours come from CSS (.chart-bars, .chart-axis) so they follow dark mode. */
export default function DailySpendingChart({ data }: { data: { date: string; amount: number }[] }) {
  const rows = data.map((d) => ({ ...d, label: formatDay(d.date) }));
  return (
    <div className="chart-bars chart-axis mt-4">
      <ResponsiveContainer width="100%" height={280}>
        <BarChart data={rows} margin={{ left: -12, right: 0, top: 8 }}>
          <XAxis dataKey="label" tick={{ fontSize: 12 }} stroke="none" interval="preserveStartEnd" tickMargin={8} />
          <YAxis
            tick={{ fontSize: 12 }}
            stroke="none"
            tickFormatter={(v: number) => (v >= 1000 ? t("chart.thousands", { n: Math.round(v / 1000) }) : String(v))}
          />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: "var(--surface-2)" }} />
          <Bar dataKey="amount" radius={[6, 6, 2, 2]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
