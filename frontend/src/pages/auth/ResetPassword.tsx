import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router";

import AuthLayout from "../../components/layouts/AuthLayout";
import Input from "../../components/ui/Input";
import Notice from "../../components/ui/Notice";
import { t } from "../../i18n";
import { api, firstError } from "../../lib/api";

/** Opened from the emailed link: sets a new password. Works signed out. */
export default function ResetPassword() {
  const [params] = useSearchParams();
  const uid = params.get("uid");
  const token = params.get("token");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!uid || !token || !password) return;
    setBusy(true);
    setError(null);
    try {
      await api.post("/auth/password-reset/confirm/", { uid, token, new_password: password });
      setDone(true);
    } catch (err) {
      setError(firstError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout>
      <div className="w-full space-y-6">
        <h1 className="page-title">{t("reset.title")}</h1>
        {!uid || !token ? (
          <>
            <Notice tone="error">{t("reset.noLink")}</Notice>
            <Link className="btn-primary block text-center" to="/forgot-password">
              {t("reset.askAgain")}
            </Link>
          </>
        ) : done ? (
          <>
            <Notice tone="ok">{t("reset.done")}</Notice>
            <Link className="btn-primary block text-center" to="/login">
              {t("login.submit")}
            </Link>
          </>
        ) : (
          <>
            <p className="-mt-3 text-[0.9375rem] text-muted">{t("reset.subtitle")}</p>
            <form onSubmit={submit} noValidate>
              <Input label={t("field.password")} type="password" autoComplete="new-password" value={password} onChange={setPassword} />
              {error && <p className="pb-3 text-[0.8125rem] text-danger" role="alert">{error}</p>}
              <button type="submit" className="btn-primary" disabled={busy || !password}>
                {busy ? t("reset.busy") : t("reset.submit")}
              </button>
            </form>
          </>
        )}
      </div>
    </AuthLayout>
  );
}
