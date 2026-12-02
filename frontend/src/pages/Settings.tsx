import { useState } from "react";
import { toast } from "sonner";
import { LuTrash2 } from "react-icons/lu";
import { useNavigate } from "react-router";

import Modal from "../components/ui/Modal";
import Notice from "../components/ui/Notice";
import { useAuth } from "../context/AuthContext";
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
      toast.success("Your MONETA account and data are deleted.");
    } catch (err) {
      toast.error(firstError(err));
      setDeleting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <h1 className="page-title">Settings</h1>

      <section className="card">
        <h2 className="section-title">Profile</h2>
        <p className="mb-4 text-[0.8125rem] text-muted">The name shown in MONETA.</p>
        <NameForm key={user?.full_name} />
      </section>

      <section className="card">
        <h2 className="section-title">Email</h2>
        <p className="mb-4 text-[0.8125rem] text-muted">
          You log in with this email. A new one starts working after you open the link we send to it.
        </p>
        <EmailForm />
      </section>

      <section className="card">
        <h2 className="section-title">Password</h2>
        <p className="mb-4 text-[0.8125rem] text-muted">Enter your current password to choose a new one.</p>
        <PasswordForm />
      </section>

      <section className="card">
        <h2 className="section-title">Accounts</h2>
        <p className="text-[0.8125rem] text-muted">Only a name and the card's last four digits are stored.</p>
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
                aria-label={`Delete ${a.label}`}
                onClick={() => setConfirmAccount(a)}
              >
                <LuTrash2 />
              </button>
            </li>
          ))}
          {!accounts.data?.length && <li className="py-3 text-sm text-muted">No accounts yet.</li>}
        </ul>
      </section>

      <section className="card space-y-3">
        <h2 className="section-title">Your data</h2>
        <Notice>
          Statement PDFs are read once and never stored. MONETA keeps the transactions it read from them so you can
          compare months. Deleting your data removes your account, accounts, transactions and every review.
        </Notice>
        <button type="button" className="btn-danger" onClick={() => setConfirmAll(true)}>
          Delete my data
        </button>
      </section>

      {/* On phones the sidebar with its log-out button is replaced by the tab bar. */}
      <section className="card flex items-center justify-between gap-3 lg:hidden">
        <p className="min-w-0 truncate text-sm text-muted">Logged in as {user?.email}</p>
        <button
          type="button"
          className="btn-secondary shrink-0 whitespace-nowrap"
          onClick={() => {
            logout();
            navigate("/login");
          }}
        >
          Log out
        </button>
      </section>

      <Modal isOpen={Boolean(confirmAccount)} onClose={() => setConfirmAccount(null)} title="Delete this account?">
        <p className="text-sm">
          {confirmAccount?.label} and all transactions read from its statements will be removed. Past reviews that used
          it will change.
        </p>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={() => setConfirmAccount(null)}>
            Cancel
          </button>
          <button
            type="button"
            className="btn-danger"
            disabled={removeAccount.isPending}
            onClick={() =>
              confirmAccount &&
              removeAccount.mutate(confirmAccount.id, {
                onSuccess: () => {
                  toast.success("Account deleted.");
                  setConfirmAccount(null);
                },
                onError: (err) => toast.error(firstError(err)),
              })
            }
          >
            Delete account
          </button>
        </div>
      </Modal>

      <Modal isOpen={confirmAll} onClose={() => setConfirmAll(false)} title="Delete all your MONETA data?">
        <p className="text-sm">This removes your login, accounts, transactions and reviews. It can't be undone.</p>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={() => setConfirmAll(false)}>
            Cancel
          </button>
          <button
            type="button"
            className="btn-danger"
            disabled={deleting}
            onClick={deleteEverything}
          >
            {deleting ? "Deleting…" : "Delete everything"}
          </button>
        </div>
      </Modal>
    </div>
  );
}
