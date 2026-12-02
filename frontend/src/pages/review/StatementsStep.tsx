import { useState } from "react";
import toast from "react-hot-toast";

import StatementDropzone from "../../components/StatementDropzone";
import Notice, { ErrorList } from "../../components/ui/Notice";
import Spinner from "../../components/ui/Spinner";
import { t } from "../../i18n";
import { apiErrors } from "../../lib/api";
import { formatDay, formatKzt } from "../../lib/format";
import { useAccounts, useCoverage, useUpdateReview, useUploadStatement } from "../../lib/queries";
import type { AccountCoverage, ApiError, Review } from "../../lib/types";
import AccountsAndBudgetForm from "./AccountsAndBudgetForm";

const BANK_STYLE = { kaspi: "bg-[#E3262B]", halyk: "bg-[#0B8F4D]" } as const;

export default function StatementsStep({ review, onNext }: { review: Review; onNext: () => void }) {
  const coverage = useCoverage(review.id);
  const accounts = useAccounts();
  const updateReview = useUpdateReview(review.id);
  const [editing, setEditing] = useState(false);
  const [uploadErrors, setUploadErrors] = useState<Record<string, ApiError[]>>({});

  if (coverage.isPending) return <Spinner />;
  if (coverage.isError) return <ErrorList errors={apiErrors(coverage.error)} />;

  const c = coverage.data;
  const missing = c.accounts.filter((a) => !a.covered_until || a.starts_late_on).length;
  const canRemove = review.accounts.length > 1;

  const removeAccount = (account: AccountCoverage) =>
    updateReview.mutate(
      { accounts: review.accounts.filter((id) => id !== account.id) },
      {
        onSuccess: () => {
          toast.success(t("st.removed", { label: account.label }));
          coverage.refetch();
        },
        onError: (err) => toast.error(apiErrors(err)[0]?.message ?? t("st.removeFailed")),
      },
    );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold">{t("st.title")}</h1>
          <p className="text-sm text-slate-500">
            {t("st.subtitle", { budget: formatKzt(review.budget_kzt) })}
          </p>
          <p className="text-xs text-slate-500">
            {t("st.supported")}
          </p>
        </div>
        <button type="button" className="card-btn" onClick={() => setEditing((v) => !v)}>
          {editing ? t("common.close") : t("st.change")}
        </button>
      </div>

      {editing && accounts.data && (
        <AccountsAndBudgetForm
          initial={{ month: review.month, budget: String(Math.round(review.budget_kzt)), accounts: review.accounts }}
          submitLabel={t("st.saveChanges")}
          busy={updateReview.isPending}
          onSubmit={(v) =>
            updateReview.mutate(
              { month: v.month, budget_kzt: Number(v.budget), accounts: v.accounts },
              {
                onSuccess: () => {
                  setEditing(false);
                  coverage.refetch();
                },
                onError: (err) => toast.error(apiErrors(err)[0]?.message ?? t("st.saveFailed")),
              },
            )
          }
        />
      )}

      {c.accounts.map((account) => (
        <AccountCard
          key={account.id}
          reviewId={review.id}
          account={account}
          errors={uploadErrors[account.id] ?? []}
          setErrors={(errs) => setUploadErrors((e) => ({ ...e, [account.id]: errs }))}
          onRemove={canRemove ? () => removeAccount(account) : undefined}
          removing={updateReview.isPending}
        />
      ))}

      {c.cutoff ? (
        <Notice tone="ok">
          <b>{t("st.common", { date: formatDay(c.cutoff) })}</b>{" "}
          {t("st.commonText", { start: formatDay(review.month), end: formatDay(c.cutoff) })}
        </Notice>
      ) : (
        <Notice tone="warn">
          {missing === 1
            ? t("st.missingOne", { date: formatDay(review.month) })
            : t("st.missingMany", { count: missing, date: formatDay(review.month) })}{" "}
          {canRemove ? t("st.uploadOrRemove") : t("st.uploadToContinue")}
        </Notice>
      )}

      <button type="button" className="btn-primary" disabled={!c.cutoff} onClick={onNext}>
        {t("st.toCash")}
      </button>
    </div>
  );
}

function AccountCard({
  reviewId,
  account,
  errors,
  setErrors,
  onRemove,
  removing,
}: {
  reviewId: string;
  account: AccountCoverage;
  errors: ApiError[];
  setErrors: (errors: ApiError[]) => void;
  onRemove?: () => void;
  removing?: boolean;
}) {
  const upload = useUploadStatement(reviewId);
  const ok = Boolean(account.covered_until && !account.starts_late_on);

  const onFile = (file: File) => {
    setErrors([]);
    upload.mutate(
      { account: account.id, file },
      {
        onSuccess: (s) =>
          toast.success(
            s.new_rows
              ? t("st.rowsNew", { rows: s.row_count, new: s.new_rows })
              : t("st.rowsOld", { rows: s.row_count }),
          ),
        onError: (err) => setErrors(apiErrors(err)),
      },
    );
  };

  return (
    <section className="card space-y-3">
      <div className="flex items-start gap-4">
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl font-semibold text-white ${BANK_STYLE[account.bank]}`}>
          {account.bank === "kaspi" ? "K" : "H"}
        </span>
        <div className="min-w-0 grow">
          <p className="font-medium">{account.label}</p>
          {ok ? (
            <span className="chip mt-1 bg-emerald-50 text-emerald-700">
              {t("st.covers", {
                start: formatDay(account.statements[0]?.period_start),
                end: formatDay(account.covered_until),
              })}
            </span>
          ) : account.starts_late_on ? (
            <span className="chip mt-1 bg-red-50 text-red-700">
              {t("st.startsLate", { date: formatDay(account.starts_late_on) })}
            </span>
          ) : (
            <span className="chip mt-1 bg-amber-50 text-amber-700">{t("st.needed")}</span>
          )}
          {account.gap_after && (
            <p className="mt-1 text-xs text-amber-700">
              {t("st.gap", { date: formatDay(account.gap_after) })}
            </p>
          )}
          <ul className="mt-2 space-y-0.5 text-xs text-slate-500">
            {account.statements.map((s) => (
              <li key={s.id}>
                {s.file_name} · {formatDay(s.period_start)}–{formatDay(s.period_end)} ·{" "}
                {t("st.rows", { count: s.row_count })}
              </li>
            ))}
          </ul>
          {!ok && onRemove && (
            <button
              type="button"
              className="mt-2 cursor-pointer text-xs font-medium text-primary underline"
              disabled={removing}
              onClick={onRemove}
            >
              {t("st.removeAccount", { label: account.label })}
            </button>
          )}
        </div>
      </div>
      <StatementDropzone
        bank={account.bank}
        accountLabel={account.label}
        busy={upload.isPending}
        compact={ok}
        onFile={onFile}
      />
      <ErrorList errors={errors} />
    </section>
  );
}
