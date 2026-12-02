import { formatKzt } from "../../lib/format";

interface Props {
  active?: boolean;
  payload?: { name?: string; value?: number; payload?: { label?: string } }[];
}

export default function ChartTooltip({ active, payload }: Props) {
  if (!active || !payload?.length) return null;
  const item = payload[0];
  return (
    <div className="rounded-xl bg-surface px-3 py-2 shadow-lg ring-1 ring-line">
      <p className="text-[0.8125rem] text-muted">{item.payload?.label ?? item.name}</p>
      <p className="num text-[0.9375rem] font-semibold text-ink">{formatKzt(item.value ?? 0)}</p>
    </div>
  );
}
