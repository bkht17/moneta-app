import { Navigate, useParams, useSearchParams } from "react-router";

import { ErrorList } from "../../components/ui/Notice";
import Spinner from "../../components/ui/Spinner";
import { t, type MessageKey } from "../../i18n";
import { apiErrors } from "../../lib/api";
import { formatMonth } from "../../lib/format";
import { useReview } from "../../lib/queries";
import CashStep from "./CashStep";
import CheckStep from "./CheckStep";
import StatementsStep from "./StatementsStep";

const STEPS: MessageKey[] = ["wiz.step.accounts", "wiz.step.statements", "wiz.step.cash", "wiz.step.check"];

export default function ReviewWizard() {
  const { id = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const review = useReview(id);

  if (review.isPending) return <Spinner />;
  if (review.isError) return <ErrorList errors={apiErrors(review.error)} />;

  const r = review.data;
  if (r.status === "complete") return <Navigate to={`/reviews/${r.id}/overview`} replace />;

  const step = r.status === "needs_confirmation" ? 3 : params.get("step") === "cash" ? 2 : 1;
  const goTo = (next: "statements" | "cash") => setParams(next === "cash" ? { step: "cash" } : {});

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <p className="text-sm text-muted">{t("wiz.reviewFor", { month: formatMonth(r.month) })}</p>
        <ol className="mt-3 grid grid-cols-4 gap-2" aria-label={t("wiz.progress")}>
          {STEPS.map((label, i) => (
            <li key={label} aria-current={i === step ? "step" : undefined}>
              <span className={`block h-1.5 rounded-full ${i <= step ? "bg-primary" : "bg-surface-3"}`} />
              <span
                className={`mt-2 block text-[0.8125rem] ${i === step ? "font-semibold text-primary" : "text-muted max-sm:sr-only"}`}
              >
                {i + 1}. {t(label)}
              </span>
            </li>
          ))}
        </ol>
      </div>

      {step === 1 && <StatementsStep review={r} onNext={() => goTo("cash")} />}
      {step === 2 && <CashStep review={r} onBack={() => goTo("statements")} />}
      {step === 3 && <CheckStep review={r} />}
    </div>
  );
}
