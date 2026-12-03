import { LANGS, getLang, setLang, t, type Lang } from "../../i18n";
import SegmentedControl from "./SegmentedControl";

/** English / Қазақша / Русский. The choice is kept in this browser. */
export default function LanguageSwitcher({
  size = "md",
  short = false,
  className = "",
}: {
  size?: "sm" | "md";
  /** EN / KK / RU instead of full names, for narrow places like the sidebar. */
  short?: boolean;
  className?: string;
}) {
  return (
    <SegmentedControl<Lang>
      label={t("lang.label")}
      value={getLang()}
      onChange={setLang}
      size={size}
      className={className}
      options={LANGS.map((option) => ({
        value: option.value,
        lang: option.value,
        label: short ? option.value.toUpperCase() : option.label,
        ariaLabel: short ? option.label : undefined,
      }))}
    />
  );
}
