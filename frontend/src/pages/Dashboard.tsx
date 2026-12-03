import { Link } from "react-router";

import OverviewView from "../components/OverviewView";
import NewsCard from "../components/cards/NewsCard";
import TipCard from "../components/cards/TipCard";
import { ErrorList } from "../components/ui/Notice";
import Spinner from "../components/ui/Spinner";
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

  const returning = Boolean(latestComplete || unfinished);

  return (
    <div className="space-y-5">
      {/* Today's headlines and tip first. Not on top of the first-run screen, whose one job
          is starting a review: there the tip stays below it and news is left out. */}
      {features.news && returning && <NewsCard placement="overview" />}
      {features.learn && returning && <TipCard />}

      {unfinished && (!latestComplete || unfinished.created_at > latestComplete.created_at) && (
        <div className="card flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[0.9375rem] font-semibold">Unfinished draft for {formatMonth(unfinished.month)}</p>
            <p className="text-sm text-muted">
              {unfinished.status === "needs_confirmation"
                ? `${unfinished.open_flags} item(s) need your answer before the total is shown.`
                : "Add the remaining statements and your cash amount."}
            </p>
          </div>
          <Link to={`/reviews/${unfinished.id}`} className="add-btn">
            Continue draft
          </Link>
        </div>
      )}

      {latestComplete ? (
        overview.isPending ? (
          <Spinner label="Calculating your overview" />
        ) : overview.isError ? (
          <ErrorList errors={apiErrors(overview.error)} />
        ) : (
          <OverviewView overview={overview.data} />
        )
      ) : (
        !unfinished && <EmptyState />
      )}

      {features.learn && !returning && <TipCard />}
    </div>
  );
}

function EmptyState() {
  // A real sequence, so the steps are numbered.
  const steps = [
    { title: "Declare your accounts and budget", text: "Kaspi Gold, Halyk card and how much you plan to spend this month." },
    { title: "Upload this month's PDF statements", text: "From the 1st of the month. We read them once and don't keep the files." },
    { title: "Add cash and see what is left", text: "One total across banks and cash, with the dates it covers." },
  ];
  return (
    <section className="card mx-auto max-w-2xl sm:p-8">
      <h1 className="page-title">Your first combined review</h1>
      <p className="mt-2 text-[0.9375rem] text-muted">It takes a few minutes and is free.</p>
      <ol className="mt-7 space-y-5">
        {steps.map((s, i) => (
          <li key={s.title} className="flex gap-4">
            <span className="num flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-semibold text-primary">
              {i + 1}
            </span>
            <span className="pt-1">
              <span className="block text-[0.9375rem] font-semibold">{s.title}</span>
              <span className="text-sm text-muted">{s.text}</span>
            </span>
          </li>
        ))}
      </ol>
      <Link to="/reviews/new" className="btn-primary mt-8">
        Start my review
      </Link>
    </section>
  );
}
