import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";

import AuthLayout from "../../components/layouts/AuthLayout";
import Notice from "../../components/ui/Notice";
import Spinner from "../../components/ui/Spinner";
import { useAuth } from "../../context/AuthContext";
import { t, tRich } from "../../i18n";
import { firstError } from "../../lib/api";

type State = { status: "pending" } | { status: "done"; email: string } | { status: "error"; message: string };

/** A10-P07: opened from the link in the confirmation email. Works signed in or out. */
export default function ConfirmEmail() {
  const { user, confirmEmailChange } = useAuth();
  const [params] = useSearchParams();
  const token = params.get("token");
  const [state, setState] = useState<State>(
    token ? { status: "pending" } : { status: "error", message: t("confirm.noToken") },
  );
  const sent = useRef(false);

  useEffect(() => {
    // StrictMode runs effects twice in development; the token must be used once.
    if (!token || sent.current) return;
    sent.current = true;
    confirmEmailChange(token)
      .then((updated) => setState({ status: "done", email: updated.email }))
      .catch((err) => setState({ status: "error", message: firstError(err) }));
  }, [token, confirmEmailChange]);

  return (
    <AuthLayout>
      <div className="w-full space-y-4 lg:w-[70%]">
        <h3 className="text-xl font-semibold">{t("confirm.title")}</h3>
        {state.status === "pending" && <Spinner label={t("confirm.pending")} />}
        {state.status === "done" && (
          <Notice tone="ok">
            {tRich("confirm.done", { email: <b>{state.email}</b> })}
          </Notice>
        )}
        {state.status === "error" && <Notice tone="error">{state.message}</Notice>}
        {state.status !== "pending" && (
          <Link className="btn-primary block text-center" to={user ? "/settings" : "/login"}>
            {user ? t("confirm.backSettings") : t("login.submit")}
          </Link>
        )}
      </div>
    </AuthLayout>
  );
}
