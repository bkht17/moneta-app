import { useState, type FormEvent } from "react";
import { Link } from "react-router";

import AuthLayout from "../../components/layouts/AuthLayout";
import Input from "../../components/ui/Input";
import Notice from "../../components/ui/Notice";
import { t } from "../../i18n";
import { api, firstError } from "../../lib/api";

/** Asks for a reset link. Shows the same message for every address, with or without an account. */
export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.post("/auth/password-reset/", { email: email.trim() });
      setSent(true);
    } catch (err) {
      setError(firstError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout>
      <div className="w-full">
        <h1 className="page-title">{t("forgot.title")}</h1>
        <p className="mt-2 mb-8 text-[0.9375rem] text-muted">{t("forgot.subtitle")}</p>
        {sent ? (
          <div className="space-y-6">
            <Notice tone="ok">{t("forgot.sent")}</Notice>
            <Link className="btn-primary block text-center" to="/login">
              {t("forgot.back")}
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} noValidate>
            <Input label={t("field.email")} type="email" autoComplete="email" value={email} onChange={setEmail} placeholder="you@example.com" />
            {error && <p className="pb-3 text-[0.8125rem] text-danger" role="alert">{error}</p>}
            <button type="submit" className="btn-primary" disabled={busy || !email.trim()}>
              {busy ? t("forgot.busy") : t("forgot.submit")}
            </button>
            <p className="mt-5 text-center text-sm text-muted">
              <Link className="link" to="/login">
                {t("forgot.back")}
              </Link>
            </p>
          </form>
        )}
      </div>
    </AuthLayout>
  );
}
