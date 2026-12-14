import { useState } from "react";
import { LuDownload } from "react-icons/lu";
import { Navigate } from "react-router";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import Notice from "../components/ui/Notice";
import Spinner from "../components/ui/Spinner";
import { useAuth } from "../context/AuthContext";
import { t } from "../i18n";
import { formatDay } from "../lib/format";
import { useActivityStats } from "../lib/queries";
import type { ActivityDayStats } from "../lib/types";

const PERIODS = [30, 60, 90] as const;
const COLUMNS: (keyof ActivityDayStats)[] = ["day", "dau_app", "dau_demo", "dau", "mau_app", "mau", "signups"];

const axis = { stroke: "var(--faint)", fontSize: 12, tickLine: false, axisLine: false };
const tooltip = {
  contentStyle: {
    background: "var(--surface)",
    border: "1px solid var(--line)",
    borderRadius: 8,
    color: "var(--ink)",
    fontSize: 13,
  },
  labelFormatter: (day: unknown) => formatDay(String(day)),
};

/** Download the rows as CSV, for a Google Sheets or Looker Studio chart. */
function downloadCsv(rows: ActivityDayStats[]) {
  const lines = [COLUMNS.join(","), ...rows.map((row) => COLUMNS.map((c) => row[c]).join(","))];
  const url = URL.createObjectURL(new Blob([lines.join("\n") + "\n"], { type: "text/csv" }));
  const link = Object.assign(document.createElement("a"), { href: url, download: "moneta-activity.csv" });
  link.click();
  URL.revokeObjectURL(url);
}

/** The team's DAU/MAU page: general active-student metrics. */
export default function Stats() {
  const { user } = useAuth();
  const [days, setDays] = useState<(typeof PERIODS)[number]>(30);
  const stats = useActivityStats(days);

  if (user && !user.is_staff) return <Navigate to="/" replace />;

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="page-title">{t("stats.title")}</h1>
          <p className="mt-1 max-w-[60ch] text-muted">{t("stats.lead")}</p>
        </div>
        <div className="flex items-center gap-2">
          <div role="group" aria-label={t("stats.period")} className="flex rounded-md bg-surface-2 p-0.5 ring-1 ring-line">
            {PERIODS.map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={days === n}
                onClick={() => setDays(n)}
                className={`h-9 cursor-pointer rounded-[0.5rem] px-3 text-sm pointer-coarse:h-11 ${
                  days === n ? "bg-surface font-semibold text-ink shadow-sm" : "text-muted hover:text-ink"
                }`}
              >
                {t("stats.days", { n })}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="card-btn"
            disabled={!stats.data}
            onClick={() => stats.data && downloadCsv(stats.data.days)}
          >
            <LuDownload aria-hidden="true" />
            CSV
          </button>
        </div>
      </div>

      {stats.isPending && <Spinner />}
      {stats.isError && <Notice tone="error">{t("stats.error")}</Notice>}
      {stats.data && <Charts data={stats.data.days} stickiness={stats.data.stickiness} />}
    </div>
  );
}

function Charts({ data, stickiness }: { data: ActivityDayStats[]; stickiness: number }) {
  const today = data[data.length - 1];
  const signups = data.reduce((sum, row) => sum + row.signups, 0);
  const empty = data.every((row) => row.dau === 0 && row.mau === 0);

  return (
    <>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-5 border-y border-line py-5 sm:grid-cols-4">
        <Figure label={t("stats.dauToday")} value={today.dau} note={t("stats.dauNote")} />
        <Figure label={t("stats.mau")} value={today.mau} note={t("stats.mauNote")} />
        <Figure label={t("stats.stickiness")} value={`${Math.round(stickiness * 100)}%`} note={t("stats.stickinessNote")} />
        <Figure label={t("stats.signups")} value={signups} note={t("stats.days", { n: data.length })} />
      </dl>

      {empty ? (
        <Notice>{t("stats.empty")}</Notice>
      ) : (
        <div className="grid gap-10 lg:grid-cols-2">
          <section aria-labelledby="dau-title">
            <h2 id="dau-title" className="section-title">
              {t("stats.dauTitle")}
            </h2>
            <p className="mb-4 text-[0.8125rem] text-muted">{t("stats.dauHint")}</p>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data} title={t("stats.dauTitle")} margin={{ left: -20, right: 4, top: 4 }}>
                  <CartesianGrid vertical={false} stroke="var(--line)" />
                  <XAxis dataKey="day" tickFormatter={formatDay} minTickGap={24} {...axis} />
                  <YAxis allowDecimals={false} {...axis} />
                  <Tooltip cursor={{ fill: "var(--surface-2)" }} {...tooltip} />
                  <Bar dataKey="dau" name={t("stats.dauTitle")} fill="var(--primary)" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section aria-labelledby="mau-title">
            <h2 id="mau-title" className="section-title">
              {t("stats.mauTitle")}
            </h2>
            <p className="mb-4 text-[0.8125rem] text-muted">{t("stats.mauHint")}</p>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data} title={t("stats.mauTitle")} margin={{ left: -20, right: 4, top: 4 }}>
                  <CartesianGrid vertical={false} stroke="var(--line)" />
                  <XAxis dataKey="day" tickFormatter={formatDay} minTickGap={24} {...axis} />
                  <YAxis allowDecimals={false} {...axis} />
                  <Tooltip {...tooltip} />
                  <Line type="monotone" dataKey="mau" name={t("stats.mauTitle")} stroke="var(--primary)" strokeWidth={2.5} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>
      )}

    </>
  );
}

function Figure({ label, value, note }: { label: string; value: number | string; note: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[0.8125rem] text-muted">{label}</dt>
      <dd className="num mt-0.5 font-display text-[1.75rem] leading-tight font-semibold">{value}</dd>
      <dd className="text-xs text-muted">{note}</dd>
    </div>
  );
}
