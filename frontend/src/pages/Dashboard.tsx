import { LuFileText, LuLayers, LuWallet } from "react-icons/lu";
import { Link } from "react-router";

import OverviewView from "../components/OverviewView";
import TipCard from "../components/cards/TipCard";
import { ErrorList } from "../components/ui/Notice";
import Spinner from "../components/ui/Spinner";
import { t } from "../i18n";
import { apiErrors } from "../lib/api";
import { features } from "../lib/features";
import { formatMonth } from "../lib/format";
import { useOverview, useReviews } from "../lib/queries";

export default function Dashboard() {
  const reviews = useReviews();
  const latestComplete = reviews.data?.find((r) => r.status === "complete");
  const unfinished = reviews.data?.find((r) => r.status !== "complete");
  const overview = useOverview(latestComplete?.id);

  if (reviews.isPending) return <Spinner />;
  if (reviews.isError) return <ErrorList errors={apiErrors(reviews.error)} />;

  return (
    <div className="space-y-6">
      {unfinished && (!latestComplete || unfinished.created_at > latestComplete.created_at) && (
        <div className="card flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-medium">{t("dash.unfinished", { month: formatMonth(unfinished.month) })}</p>
            <p className="text-sm text-slate-500">
              {unfinished.status === "needs_confirmation"
                ? t("dash.needAnswers", { count: unfinished.open_flags })
                : t("dash.addRemaining")}
            </p>
          </div>
          <Link to={`/reviews/${unfinished.id}`} className="add-btn">
            {t("common.continueDraft")}
          </Link>
        </div>
      )}

      {latestComplete ? (
        overview.isPending ? (
          <Spinner label={t("dash.calculating")} />
        ) : overview.isError ? (
          <ErrorList errors={apiErrors(overview.error)} />
        ) : (
          <OverviewView overview={overview.data} />
        )
      ) : (
        !unfinished && <EmptyState />
      )}

      {features.learn && <TipCard />}
    </div>
  );
}

function EmptyState() {
  const steps = [
    { icon: LuLayers, title: t("empty.step1.title"), text: t("empty.step1.text") },
    { icon: LuFileText, title: t("empty.step2.title"), text: t("empty.step2.text") },
    { icon: LuWallet, title: t("empty.step3.title"), text: t("empty.step3.text") },
  ];
  return (
    <div className="card mx-auto max-w-3xl">
      <h1 className="text-2xl font-semibold">{t("empty.title")}</h1>
      <p className="mt-1 text-sm text-slate-500">{t("empty.subtitle")}</p>
      <ol className="mt-6 space-y-4">
        {steps.map((s, i) => (
          <li key={s.title} className="flex gap-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-mint text-xl text-primary">
              <s.icon />
            </span>
            <span>
              <span className="block font-medium">
                {i + 1}. {s.title}
              </span>
              <span className="text-sm text-slate-500">{s.text}</span>
            </span>
          </li>
        ))}
      </ol>
      <Link to="/reviews/new" className="btn-primary mt-6 block text-center">
        {t("empty.start")}
      </Link>
    </div>
  );
}
