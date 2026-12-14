import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router";

import AuthLayout from "../../components/layouts/AuthLayout";
import Input from "../../components/ui/Input";
import { useAuth } from "../../context/AuthContext";
import { t } from "../../i18n";
import { firstError } from "../../lib/api";

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError(t("login.missing"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await login(email.trim(), password);
      navigate("/");
    } catch (err) {
      setError(firstError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout>
      <div className="w-full">
        <h1 className="page-title">{t("login.title")}</h1>
        <p className="mt-2 mb-8 text-[0.9375rem] text-muted">{t("login.subtitle")}</p>
        <form onSubmit={submit} noValidate>
          <Input label={t("field.email")} type="email" autoComplete="email" value={email} onChange={setEmail} placeholder="you@example.com" />
          <Input label={t("field.password")} type="password" autoComplete="current-password" value={password} onChange={setPassword} />
          <div className="-mt-2 mb-5 text-right">
            <Link className="link text-sm" to="/forgot-password">
              {t("login.forgot")}
            </Link>
          </div>
          {error && <p className="pb-3 text-[0.8125rem] text-danger" role="alert">{error}</p>}
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? t("login.busy") : t("login.submit")}
          </button>
          <p className="mt-5 text-center text-sm text-muted">
            {t("login.new")}{" "}
            <Link className="link" to="/signup">
              {t("login.create")}
            </Link>
          </p>
        </form>
      </div>
    </AuthLayout>
  );
}
