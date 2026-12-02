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
      <div className="w-full lg:w-[70%]">
        <h3 className="text-xl font-semibold">{t("login.title")}</h3>
        <p className="mt-1 mb-6 text-xs text-slate-700">{t("login.subtitle")}</p>
        <form onSubmit={submit} noValidate>
          <Input label={t("field.email")} type="email" autoComplete="email" value={email} onChange={setEmail} placeholder="you@example.com" />
          <Input label={t("field.password")} type="password" autoComplete="current-password" value={password} onChange={setPassword} />
          {error && <p className="pb-2.5 text-xs text-red-600">{error}</p>}
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? t("login.busy") : t("login.submit")}
          </button>
          <p className="mt-3 text-[13px] text-slate-800">
            {t("login.new")}{" "}
            <Link className="font-medium text-primary underline" to="/signup">
              {t("login.create")}
            </Link>
          </p>
        </form>
      </div>
    </AuthLayout>
  );
}
