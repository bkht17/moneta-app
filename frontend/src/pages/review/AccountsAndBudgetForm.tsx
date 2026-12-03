import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { LuPlus } from "react-icons/lu";

import Input from "../../components/ui/Input";
import { t, type MessageKey } from "../../i18n";
import { firstError } from "../../lib/api";
import { digitsOnly } from "../../lib/format";
import { useAccounts, useCreateAccount } from "../../lib/queries";
import type { Bank } from "../../lib/types";

export interface SetupValues {
  month: string;
  budget: string;
  accounts: string[];
}

interface Props {
  initial: SetupValues;
  submitLabel: string;
  busy: boolean;
  onSubmit: (values: SetupValues, e?: FormEvent) => void;
}

const BANKS: { value: Bank; label: MessageKey }[] = [
  { value: "kaspi", label: "bank.kaspi" },
  { value: "halyk", label: "bank.halyk" },
];

export default function AccountsAndBudgetForm({ initial, submitLabel, busy, onSubmit }: Props) {
  const accounts = useAccounts();
  const createAccount = useCreateAccount();
  const [values, setValues] = useState(initial);
  const [newBank, setNewBank] = useState<Bank>("kaspi");
  const [newLabel, setNewLabel] = useState("");

  const toggle = (id: string) =>
    setValues((v) => ({
      ...v,
      accounts: v.accounts.includes(id) ? v.accounts.filter((a) => a !== id) : [...v.accounts, id],
    }));

  const addAccount = () => {
    const label = newLabel.trim() || t(BANKS.find((b) => b.value === newBank)!.label);
    createAccount.mutate(
      { bank: newBank, label },
      {
        onSuccess: (account) => {
          setValues((v) => ({ ...v, accounts: [...v.accounts, account.id] }));
          setNewLabel("");
        },
        onError: (err) => toast.error(firstError(err)),
      },
    );
  };

  const budgetError = values.budget === "" ? null : Number(values.budget) < 0 ? t("form.budgetNegative") : null;
  const canSubmit = values.accounts.length > 0 && values.budget !== "" && !budgetError;

  return (
    <form
      className="card space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (canSubmit) onSubmit(values, e);
      }}
    >
      <fieldset>
        <legend className="text-[0.8125rem] font-medium text-muted">{t("form.accounts")}</legend>
        <p className="mt-0.5 text-[0.8125rem] text-muted">
          {t("form.accountsHint")}
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {accounts.data?.map((a) => {
            const on = values.accounts.includes(a.id);
            return (
              <button
                type="button"
                key={a.id}
                aria-pressed={on}
                onClick={() => toggle(a.id)}
                className={`cursor-pointer rounded-full border px-4 py-2 text-sm ${
                  on ? "border-primary bg-primary-soft font-medium text-primary" : "border-line bg-white"
                }`}
              >
                {a.label}
                {a.last4 ? ` ••${a.last4}` : ""}
              </button>
            );
          })}
          {!accounts.data?.length && <p className="text-sm text-muted">{t("form.addAccountsHint")}</p>}
        </div>

        <div className="mt-4 flex flex-wrap items-end gap-2 rounded-xl bg-surface-2 p-3">
          <label className="text-[0.8125rem] text-muted">
            {t("form.bank")}
            <select
              className="mt-1 block rounded-lg border border-line bg-white px-3 py-2 text-sm"
              value={newBank}
              onChange={(e) => setNewBank(e.target.value as Bank)}
            >
              {BANKS.map((b) => (
                <option key={b.value} value={b.value}>
                  {t(b.label)}
                </option>
              ))}
            </select>
          </label>
          <label className="min-w-40 grow text-[0.8125rem] text-muted">
            {t("form.nameOptional")}
            <input
              className="mt-1 block w-full rounded-lg border border-line bg-white px-3 py-2 text-sm"
              value={newLabel}
              maxLength={60}
              placeholder={t("form.namePlaceholder")}
              onChange={(e) => setNewLabel(e.target.value)}
            />
          </label>
          <button type="button" className="add-btn" onClick={addAccount} disabled={createAccount.isPending}>
            <LuPlus /> {t("form.addAccount")}
          </button>
        </div>
        <p className="mt-2 text-[0.8125rem] text-muted">{t("form.otherBanks")}</p>
      </fieldset>

      <div className="grid gap-x-4 pt-4 sm:grid-cols-2">
        <Input
          label={t("form.month")}
          type="month"
          value={values.month.slice(0, 7)}
          onChange={(m) => setValues((v) => ({ ...v, month: m ? `${m}-01` : v.month }))}
        />
        <Input
          label={t("form.budget")}
          inputMode="numeric"
          value={values.budget}
          suffix="₸"
          placeholder="100000"
          error={budgetError}
          hint={t("form.budgetHint")}
          onChange={(b) => setValues((v) => ({ ...v, budget: digitsOnly(b) }))}
        />
      </div>

      <button type="submit" className="btn-primary" disabled={!canSubmit || busy}>
        {busy ? t("common.saving") : submitLabel}
      </button>
    </form>
  );
}
