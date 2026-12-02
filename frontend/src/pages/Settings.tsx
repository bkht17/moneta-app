import { useState } from "react";
import toast from "react-hot-toast";
import { LuTrash2 } from "react-icons/lu";
import { useNavigate } from "react-router";

import LanguageSwitcher from "../components/ui/LanguageSwitcher";
import Modal from "../components/ui/Modal";
import Notice from "../components/ui/Notice";
import { useAuth } from "../context/AuthContext";
import { t } from "../i18n";
import { firstError } from "../lib/api";
import { useAccounts, useDeleteAccount } from "../lib/queries";
import type { BankAccount } from "../lib/types";
import { EmailForm, NameForm, PasswordForm } from "./settings/ProfileForms";

export default function Settings() {
  const { user, deleteAccount } = useAuth();
  const navigate = useNavigate();
  const accounts = useAccounts();
  const removeAccount = useDeleteAccount();
  const [confirmAccount, setConfirmAccount] = useState<BankAccount | null>(null);
  const [confirmAll, setConfirmAll] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const deleteEverything = async () => {
    setDeleting(true);
    try {
      await deleteAccount();
      navigate("/login");
      toast.success(t("settings.deletedAll"));
    } catch (err) {
      toast.error(firstError(err));
      setDeleting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold">{t("menu.settings")}</h1>

      <section className="card">
        <h5 className="text-lg">{t("lang.label")}</h5>
        <p className="mb-4 text-xs text-slate-500">{t("lang.hint")}</p>
        <LanguageSwitcher />
      </section>

      <section className="card">
        <h5 className="text-lg">{t("settings.profile")}</h5>
        <p className="mb-4 text-xs text-slate-500">{t("settings.profileHint")}</p>
        <NameForm key={user?.full_name} />
      </section>

      <section className="card">
        <h5 className="text-lg">{t("field.email")}</h5>
        <p className="mb-4 text-xs text-slate-500">
          {t("settings.emailHint")}
        </p>
        <EmailForm />
      </section>

      <section className="card">
        <h5 className="text-lg">{t("field.password")}</h5>
        <p className="mb-4 text-xs text-slate-500">{t("settings.passwordHint")}</p>
        <PasswordForm />
      </section>

      <section className="card">
        <h5 className="text-lg">{t("settings.accounts")}</h5>
        <p className="text-xs text-slate-500">{t("settings.accountsHint")}</p>
        <ul className="mt-3 divide-y divide-gray-100">
          {accounts.data?.map((a) => (
            <li key={a.id} className="flex items-center justify-between py-3 text-sm">
              <span>
                {a.label} {a.last4 && <span className="text-slate-500">••{a.last4}</span>}
                <span className="ml-2 text-xs text-slate-400">{a.bank === "kaspi" ? "Kaspi" : "Halyk"}</span>
              </span>
              <button
                type="button"
                className="cursor-pointer text-slate-400 hover:text-red-600"
                aria-label={t("settings.deleteLabel", { label: a.label })}
                onClick={() => setConfirmAccount(a)}
              >
                <LuTrash2 />
              </button>
            </li>
          ))}
          {!accounts.data?.length && <li className="py-3 text-sm text-slate-500">{t("settings.noAccounts")}</li>}
        </ul>
      </section>

      <section className="card space-y-3">
        <h5 className="text-lg">{t("settings.data")}</h5>
        <Notice>
          {t("settings.dataNotice")}
        </Notice>
        <button type="button" className="cursor-pointer rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700" onClick={() => setConfirmAll(true)}>
          {t("settings.deleteData")}
        </button>
      </section>

      <Modal isOpen={Boolean(confirmAccount)} onClose={() => setConfirmAccount(null)} title={t("settings.confirmAccountTitle")}>
        <p className="text-sm">
          {t("settings.confirmAccountText", { label: confirmAccount?.label ?? "" })}
        </p>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={() => setConfirmAccount(null)}>
            {t("common.cancel")}
          </button>
          <button
            type="button"
            className="cursor-pointer rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white"
            disabled={removeAccount.isPending}
            onClick={() =>
              confirmAccount &&
              removeAccount.mutate(confirmAccount.id, {
                onSuccess: () => {
                  toast.success(t("settings.accountDeleted"));
                  setConfirmAccount(null);
                },
                onError: (err) => toast.error(firstError(err)),
              })
            }
          >
            {t("settings.deleteAccount")}
          </button>
        </div>
      </Modal>

      <Modal isOpen={confirmAll} onClose={() => setConfirmAll(false)} title={t("settings.confirmAllTitle")}>
        <p className="text-sm">{t("settings.confirmAllText")}</p>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={() => setConfirmAll(false)}>
            {t("common.cancel")}
          </button>
          <button
            type="button"
            className="cursor-pointer rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white"
            disabled={deleting}
            onClick={deleteEverything}
          >
            {deleting ? t("settings.deleting") : t("settings.deleteEverything")}
          </button>
        </div>
      </Modal>
    </div>
  );
}
