import { LuLanguages } from "react-icons/lu";

import { LANGS, getLang, setLang, t } from "../../i18n";

/** English / Қазақша / Русский toggle. The choice is kept in this browser. */
export default function LanguageSwitcher({ className = "", icon = true }: { className?: string; icon?: boolean }) {
  const lang = getLang();
  return (
    <div className={`flex items-center gap-2 ${className}`} role="group" aria-label={t("lang.label")}>
      {icon && <LuLanguages className="shrink-0 text-lg text-primary" aria-hidden="true" />}
      <div className="flex rounded-lg border border-gray-200 bg-white p-0.5 text-xs">
        {LANGS.map((option) => (
          <button
            key={option.value}
            type="button"
            lang={option.value}
            aria-pressed={lang === option.value}
            onClick={() => setLang(option.value)}
            className={`cursor-pointer rounded-md px-2 py-1 ${
              lang === option.value ? "bg-primary font-medium text-white" : "text-slate-600 hover:bg-mint"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
