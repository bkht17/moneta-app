import { useId, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { LuEye, LuEyeOff } from "react-icons/lu";

import { t } from "../../i18n";

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, "onChange"> {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: ReactNode;
  error?: string | null;
  suffix?: ReactNode;
}

export default function Input({ label, value, onChange, hint, error, suffix, type, id, ...rest }: Props) {
  const [showPassword, setShowPassword] = useState(false);
  const autoId = useId();
  const inputId = id ?? autoId;
  const noteId = `${inputId}-note`;
  const isPassword = type === "password";

  return (
    <div>
      <label htmlFor={inputId} className="text-[0.8125rem] font-medium text-muted">
        {label}
      </label>
      <div className={`input-box ${error ? "border-danger! ring-4 ring-danger/15" : ""}`}>
        <input
          id={inputId}
          type={isPassword && showPassword ? "text" : type}
          className="h-full w-full bg-transparent outline-none placeholder:text-faint"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error || hint ? noteId : undefined}
          {...rest}
        />
        {suffix && <span className="font-medium text-faint">{suffix}</span>}
        {isPassword && (
          <button
            type="button"
            className="-mr-2 flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-faint hover:text-ink"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? t("input.hidePassword") : t("input.showPassword")}
          >
            {showPassword ? <LuEye size={18} /> : <LuEyeOff size={18} />}
          </button>
        )}
      </div>
      {(error || hint) && (
        <p id={noteId} className={`-mt-2.5 mb-4 text-[0.8125rem] ${error ? "text-danger" : "text-muted"}`}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}
