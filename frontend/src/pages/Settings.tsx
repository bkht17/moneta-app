import { useState } from "react";
import { toast } from "sonner";
import { LuTrash2 } from "react-icons/lu";
import { Link, useNavigate } from "react-router";

import LanguageSwitcher from "../components/ui/LanguageSwitcher";
import ThemeSwitcher from "../components/ui/ThemeSwitcher";
import Modal from "../components/ui/Modal";
import Notice from "../components/ui/Notice";
import { useAuth } from "../context/AuthContext";
import { t } from "../i18n";
import { firstError } from "../lib/api";
import { useAccounts, useDeleteAccount } from "../lib/queries";
import type { BankAccount } from "../lib/types";
import { EmailForm, NameForm, PasswordForm } from "./settings/ProfileForms";

export default function Settings() {
  const { user, deleteAccount, logout } = useAuth();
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
    <div className="mx-auto max-w-2xl space-y-5">
      <h1 className="page-title">{t("menu.settings")}</h1>

      <section className="card space-y-6">
        <div>
          <h2 className="section-title">{t("lang.label")}</h2>
          <p className="mb-3 text-[0.8125rem] text-muted">{t("lang.hint")}</p>
          <LanguageSwitcher className="w-full sm:w-auto" />
        </div>
        <div>
          <h2 className="section-title">{t("theme.label")}</h2>
          <p className="mb-3 text-[0.8125rem] text-muted">{t("theme.hint")}</p>
          <ThemeSwitcher className="w-full sm:w-auto" />
        </div>
      </section>

      <section className="card">
        <h2 className="section-title">{t("settings.profile")}</h2>
        <p className="mb-4 text-[0.8125rem] text-muted">{t("settings.profileHint")}</p>
        <NameForm key={user?.full_name} />
      </section>

      <section className="card">
        <h2 className="section-title">{t("field.email")}</h2>
        <p className="mb-4 text-[0.8125rem] text-muted">
          {t("settings.emailHint")}
        </p>
        <EmailForm />
      </section>

      <section className="card">
        <h2 className="section-title">{t("field.password")}</h2>
        <p className="mb-4 text-[0.8125rem] text-muted">{t("settings.passwordHint")}</p>
        <PasswordForm />
      </section>

      <section className="card">
        <h2 className="section-title">{t("settings.accounts")}</h2>
        <p className="text-[0.8125rem] text-muted">{t("settings.accountsHint")}</p>
        <ul className="mt-3 divide-y divide-line">
          {accounts.data?.map((a) => (
            <li key={a.id} className="flex items-center justify-between py-3 text-sm">
              <span>
                {a.label} {a.last4 && <span className="text-muted">••{a.last4}</span>}
                <span className="ml-2 text-[0.8125rem] text-muted">{a.bank === "kaspi" ? "Kaspi" : "Halyk"}</span>
              </span>
              <button
                type="button"
                className="-mr-2 flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-danger-soft hover:text-danger"
                aria-label={t("settings.deleteLabel", { label: a.label })}
                onClick={() => setConfirmAccount(a)}
              >
                <LuTrash2 />
              </button>
            </li>
          ))}
          {!accounts.data?.length && <li className="py-3 text-sm text-muted">{t("settings.noAccounts")}</li>}
        </ul>
      </section>

      <section className="card space-y-3">
        <h2 className="section-title">{t("settings.data")}</h2>
        <Notice>
          {t("settings.dataNotice")}
        </Notice>
        <p className="text-sm">
          <Link className="link" to="/faq">
            {t("settings.faqLink")}
          </Link>
        </p>
        <button type="button" className="btn-danger" onClick={() => setConfirmAll(true)}>
          {t("settings.deleteData")}
        </button>
      </section>

      {user?.is_staff && (
        <section className="card flex flex-wrap items-center justify-between gap-3 lg:hidden">
          <div className="min-w-0">
            <h2 className="section-title">{t("stats.title")}</h2>
            <p className="text-[0.8125rem] text-muted">{t("stats.settingsHint")}</p>
          </div>
          <Link className="card-btn" to="/stats">
            {t("settings.passOpen")}
          </Link>
        </section>
      )}

      {/* Phones have no account menu, so the Pass is reached from here. */}
      <section className="card flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="section-title">{t("menu.pass")}</h2>
          <p className="text-[0.8125rem] text-muted">{t("settings.passHint")}</p>
        </div>
        <Link className="card-btn" to="/pass">
          {t("settings.passOpen")}
        </Link>
      </section>

      {/* On phones the sidebar with its log-out button is replaced by the tab bar. */}
      <section className="card flex items-center justify-between gap-3 lg:hidden">
        <p className="min-w-0 truncate text-sm text-muted">{t("settings.loggedInAs", { email: user?.email ?? "" })}</p>
        <button
          type="button"
          className="btn-secondary shrink-0 whitespace-nowrap"
          onClick={() => {
            logout();
            navigate("/login");
          }}
        >
          {t("menu.logout")}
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
            className="btn-danger"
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
            className="btn-danger"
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
