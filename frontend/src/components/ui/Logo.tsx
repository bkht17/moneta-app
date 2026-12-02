import { Link } from "react-router";

import { t } from "../../i18n";

export default function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2 rounded-lg" aria-label={t("logo.home")}>
      <img src="/favicon.svg" alt="" className="h-7 w-7" />
      <span className="text-[1.0625rem] font-bold tracking-[0.04em] text-ink">MONETA</span>
    </Link>
  );
}
