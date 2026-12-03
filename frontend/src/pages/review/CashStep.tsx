import { useState, type FormEvent, type ReactNode } from "react";
import { LuCircleCheck, LuCircleX } from "react-icons/lu";

import Input from "../../components/ui/Input";
import { ErrorList } from "../../components/ui/Notice";
import Spinner from "../../components/ui/Spinner";
import { t } from "../../i18n";
import { apiErrors } from "../../lib/api";
import { digitsOnly, formatDay, formatKzt } from "../../lib/format";
import { useCoverage, useSubmitReview } from "../../lib/queries";
import type { ApiError, Review } from "../../lib/types";

export default function CashStep({ review, onBack }: { review: Review; onBack: () => void }) {
  const coverage = useCoverage(review.id);
  const submit = useSubmitReview(review.id);
  // No default: an empty field means "not declared yet", never 0 (F1).
  const [cash, setCash] = useState(review.cash_kzt != null ? String(Math.round(review.cash_kzt)) : "");
  const [touched, setTouched] = useState(false);
  const [showLater, setShowLater] = useState(false);
  const [laterCash, setLaterCash] = useState("");
  const [laterUntil, setLaterUntil] = useState("");
  const [errors, setErrors] = useState<ApiError[]>([]);

  if (coverage.isPending) return <Spinner />;
  const cutoff = coverage.data?.cutoff;
  const blank = cash === "";

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    setErrors([]);
    submit.mutate(
      {
        cash_kzt: cash,
        later_cash_kzt: showLater && laterCash ? laterCash : undefined,
        later_cash_until: showLater && laterCash ? laterUntil || null : undefined,
      },
      { onError: (err) => setErrors(apiErrors(err)) },
    );
  };

  return (
    <form className="space-y-4" onSubmit={onSubmit} noValidate>
      <h1 className="page-title">
        {t("cash.title", { start: formatDay(review.month), end: formatDay(cutoff) })}
      </h1>

      <div className="card">
        <Input
          label={t("cash.label", { start: formatDay(review.month), end: formatDay(cutoff) })}
          inputMode="numeric"
          placeholder={t("cash.placeholder")}
          value={cash}
          suffix="₸"
          onChange={(v) => {
            setCash(digitsOnly(v));
            setTouched(true);
          }}
          error={touched && blank ? t("cash.blank") : null}
          hint={t("cash.hint")}
        />
        <div className="flex flex-wrap gap-2">
          <button type="button" className="card-btn" onClick={() => setCash("0")}>
            {t("cash.none")}
          </button>
        </div>

        <button type="button" className="link mt-4 text-sm" onClick={() => setShowLater((v) => !v)}>
          {showLater
            ? t("cash.removeLater", { date: formatDay(cutoff) })
            : t("cash.addLater", { date: formatDay(cutoff) })}
        </button>
        {showLater && (
          <div className="mt-3 grid gap-x-4 sm:grid-cols-2">
            <Input label={t("cash.laterLabel")} inputMode="numeric" value={laterCash} suffix="₸" onChange={(v) => setLaterCash(digitsOnly(v))} />
            <Input
              label={t("cash.until")}
              type="date"
              value={laterUntil}
              min={cutoff ?? undefined}
              onChange={setLaterUntil}
              hint={t("cash.untilHint")}
            />
          </div>
        )}
      </div>

      <div className="card text-sm">
        <p className="section-title">{t("cash.before")}</p>
        <ul className="mt-3 space-y-2">
          {coverage.data?.accounts.map((a) => (
            <Check key={a.id} ok>
              {t("cash.coveredTo", { label: a.label, date: formatDay(a.covered_until) })}
            </Check>
          ))}
          <Check ok>{t("cash.budget", { amount: formatKzt(review.budget_kzt) })}</Check>
          <Check ok={!blank}>{blank ? t("cash.missing") : t("cash.ok", { amount: formatKzt(Number(cash)) })}</Check>
        </ul>
      </div>

      <ErrorList errors={errors} />

      <div className="flex gap-3">
        <button type="button" className="btn-secondary" onClick={onBack}>
          {t("common.back")}
        </button>
        <button type="submit" className="btn-primary" disabled={submit.isPending}>
          {submit.isPending ? t("cash.calculating") : t("cash.submit")}
        </button>
      </div>
    </form>
  );
}

function Check({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <li className={`flex items-center gap-2 ${ok ? "text-ink" : "text-danger"}`}>
      {ok ? (
        <LuCircleCheck className="shrink-0 text-ok" aria-label={t("check.done")} />
      ) : (
        <LuCircleX className="shrink-0" aria-label={t("check.missing")} />
      )}
      {children}
    </li>
  );
}
