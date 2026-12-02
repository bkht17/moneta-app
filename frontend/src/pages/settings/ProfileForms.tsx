import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import Input from "../../components/ui/Input";
import Notice from "../../components/ui/Notice";
import { useAuth } from "../../context/AuthContext";
import { fieldErrors, firstError } from "../../lib/api";
import { cleanName, emailError, NAME_MAX, nameError, newPasswordError } from "../../lib/profile";

/** A10-P06: edit the name shown in MONETA. */
export function NameForm() {
  const { user, updateName } = useAuth();
  const [name, setName] = useState(user?.full_name ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const unchanged = cleanName(name) === (user?.full_name ?? "");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const problem = nameError(name);
    setError(problem);
    if (problem) return;
    setBusy(true);
    try {
      await updateName(cleanName(name));
      setName(cleanName(name));
      toast.success("Name saved.");
    } catch (err) {
      setError(fieldErrors(err).full_name ?? firstError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate>
      <Input
        label="Name"
        autoComplete="name"
        value={name}
        onChange={(v) => {
          setName(v);
          setError(null);
        }}
        maxLength={NAME_MAX + 20}
        error={error}
        hint={`${cleanName(name).length}/${NAME_MAX}`}
      />
      <button type="submit" className="btn-secondary" disabled={busy || unchanged}>
        {busy ? "Saving…" : "Save name"}
      </button>
    </form>
  );
}

/** A10-P07: change the login email; it changes only after the link is confirmed. */
export function EmailForm() {
  const { user, requestEmailChange } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    const problem = emailError(email, user?.email);
    if (problem) next.new_email = problem;
    if (!password) next.password = "Enter your current password.";
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      await requestEmailChange(email.trim().toLowerCase(), password);
      setEmail("");
      setPassword("");
      toast.success("Check your new inbox for the confirmation link.");
    } catch (err) {
      const fields = fieldErrors(err);
      setErrors(fields.new_email || fields.password ? fields : { form: firstError(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate>
      <p className="mb-3 text-sm">
        Current email: <b>{user?.email}</b>
      </p>
      {user?.pending_email && (
        <div className="mb-4">
          <Notice>
            We sent a link to <b>{user.pending_email}</b>. Open it within 24 hours to finish the change. Until then,
            log in with {user.email}.
          </Notice>
        </div>
      )}
      <Input
        label="New email"
        type="email"
        autoComplete="email"
        value={email}
        onChange={setEmail}
        error={errors.new_email}
      />
      <Input
        label="Current password"
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={setPassword}
        error={errors.password}
      />
      {errors.form && <p className="pb-2.5 text-[0.8125rem] text-danger">{errors.form}</p>}
      <button type="submit" className="btn-secondary" disabled={busy}>
        {busy ? "Sending…" : "Send confirmation link"}
      </button>
    </form>
  );
}

/** A10-P08: change the password with the current one. */
export function PasswordForm() {
  const { changePassword } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (!current) found.current_password = "Enter your current password.";
    const problem = newPasswordError(current, next, repeat);
    if (problem) found.new_password = problem;
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await changePassword(current, next);
      setCurrent("");
      setNext("");
      setRepeat("");
      toast.success("Password changed.");
    } catch (err) {
      const fields = fieldErrors(err);
      setErrors(fields.current_password || fields.new_password ? fields : { form: firstError(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate>
      <Input
        label="Current password"
        type="password"
        autoComplete="current-password"
        value={current}
        onChange={setCurrent}
        error={errors.current_password}
      />
      <Input
        label="New password"
        type="password"
        autoComplete="new-password"
        value={next}
        onChange={setNext}
        error={errors.new_password}
        hint="At least 8 characters, not a common password."
      />
      <Input
        label="Repeat new password"
        type="password"
        autoComplete="new-password"
        value={repeat}
        onChange={setRepeat}
      />
      {errors.form && <p className="pb-2.5 text-[0.8125rem] text-danger">{errors.form}</p>}
      <button type="submit" className="btn-secondary" disabled={busy}>
        {busy ? "Saving…" : "Change password"}
      </button>
    </form>
  );
}
