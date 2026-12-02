import { useState } from "react";
import toast from "react-hot-toast";
import { LuFileText } from "react-icons/lu";
import { Link } from "react-router";

import Modal from "../components/ui/Modal";
import { ErrorList } from "../components/ui/Notice";
import Spinner from "../components/ui/Spinner";
import { t, tRich } from "../i18n";
import { apiErrors, firstError } from "../lib/api";
import { formatDate, formatDay, formatKzt, formatMonth } from "../lib/format";
import { useDeleteReview, useReviews } from "../lib/queries";
import type { Review } from "../lib/types";

/** "October 2026 · Kaspi Gold + Halyk card" */
function reviewName(r: Review) {
  const accounts = r.sources.map((s) => s.label).join(" + ");
  return accounts ? `${formatMonth(r.month)} · ${accounts}` : formatMonth(r.month);
}

export default function History() {
  const reviews = useReviews();
  const deleteReview = useDeleteReview();
  const [discarding, setDiscarding] = useState<Review | null>(null);

  if (reviews.isPending) return <Spinner />;
  if (reviews.isError) return <ErrorList errors={apiErrors(reviews.error)} />;

  const completed = reviews.data.filter((r) => r.status === "complete");
  const drafts = reviews.data.filter((r) => r.status !== "complete");

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <section className="space-y-3">
        <div>
          <h1 className="text-2xl font-semibold">{t("hist.completed")}</h1>
          <p className="text-sm text-slate-500">{t("hist.completedHint")}</p>
        </div>
        {!completed.length && (
          <p className="card text-sm text-slate-500">
            {tRich("hist.none", {
              link: (
                <Link to="/reviews/new" className="text-primary underline">
                  {t("hist.startReview")}
                </Link>
              ),
            })}
          </p>
        )}
        {completed.map((r) => (
          <Link key={r.id} to={`/reviews/${r.id}/overview`} className="card block space-y-3 hover:border-primary/40">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-medium">{reviewName(r)}</p>
                <p className="text-xs text-slate-500">
                  {t("hist.covers", {
                    start: formatDay(r.month),
                    end: formatDay(r.cutoff_date),
                    budget: formatKzt(r.budget_kzt),
                    finished: formatDate(r.completed_at),
                  })}
                </p>
              </div>
              <span className="chip bg-emerald-50 text-emerald-700">{t("hist.complete")}</span>
            </div>
            <Sources review={r} />
          </Link>
        ))}
      </section>

      {drafts.length > 0 && (
        <section className="space-y-3">
          <div>
            <h2 className="text-lg font-semibold">{t("hist.drafts")}</h2>
            <p className="text-sm text-slate-500">
              {t("hist.draftsHint")}
            </p>
          </div>
          {drafts.map((r) => (
            <div key={r.id} className="space-y-3 rounded-2xl border border-dashed border-amber-300 bg-amber-50/40 p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-medium">{reviewName(r)}</p>
                  <p className="text-xs text-slate-500">
                    {t("hist.started", { date: formatDate(r.created_at) })} ·{" "}
                    {r.status === "needs_confirmation"
                      ? t("hist.waiting", { count: r.open_flags })
                      : t("hist.missing")}
                  </p>
                </div>
                <span className="chip bg-amber-100 text-amber-800">{t("hist.draft")}</span>
              </div>
              <Sources review={r} />
              <div className="flex gap-2">
                <Link to={`/reviews/${r.id}`} className="add-btn">
                  {t("common.continueDraft")}
                </Link>
                <button type="button" className="btn-secondary" onClick={() => setDiscarding(r)}>
                  {t("hist.discard")}
                </button>
              </div>
            </div>
          ))}
        </section>
      )}

      <Modal isOpen={Boolean(discarding)} onClose={() => setDiscarding(null)} title={t("hist.discardTitle")}>
        <p className="text-sm">
          {t("hist.discardText", { name: discarding ? reviewName(discarding) : "" })}
        </p>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={() => setDiscarding(null)}>
            {t("hist.keep")}
          </button>
          <button
            type="button"
            className="cursor-pointer rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white"
            disabled={deleteReview.isPending}
            onClick={() =>
              discarding &&
              deleteReview.mutate(discarding.id, {
                onSuccess: () => {
                  toast.success(t("common.draftDiscarded"));
                  setDiscarding(null);
                },
                onError: (err) => toast.error(firstError(err)),
              })
            }
          >
            {t("common.discardDraft")}
          </button>
        </div>
      </Modal>
    </div>
  );
}

function Sources({ review }: { review: Review }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {review.sources.map((s) => (
        <li key={s.id} className="flex items-center gap-2 rounded-lg bg-mint px-3 py-1.5 text-xs text-ink">
          <LuFileText className="shrink-0 text-primary" />
          <span className="font-medium">
            {s.label}
            {s.last4 ? ` ••${s.last4}` : ""}
          </span>
          <span className="text-slate-500">
            {s.statements.length
              ? s.statements
                  .map((st) => `${st.file_name} (${formatDay(st.period_start)}–${formatDay(st.period_end)})`)
                  .join(", ")
              : t("hist.noStatement")}
          </span>
        </li>
      ))}
    </ul>
  );
}
