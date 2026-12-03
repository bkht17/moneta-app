import { Link } from "react-router";

import { t } from "../../i18n";

/**
 * The mark: an M whose two stems curl into ram's horns, the қошқар мүйіз of Kazakh
 * ornament (and of the tenge banknotes). Open curls, so it stays clear at favicon size.
 * Same paths as public/favicon.svg.
 */
export function LogoMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={`text-primary ${className}`} aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M19 55V26C19 13 9 8.5 5 14.8 2.4 19 5.2 25 11 24.4" />
        <path d="M45 55V26C45 13 55 8.5 59 14.8 61.6 19 58.8 25 53 24.4" />
        <path d="M19 26C24 33 28 38 32 40 36 38 40 33 45 26" />
      </g>
    </svg>
  );
}

export default function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2 rounded-lg" aria-label={t("logo.home")}>
      <LogoMark />
      <span className="font-display text-[1.25rem] leading-none font-bold tracking-[0.04em] text-ink">MONETA</span>
    </Link>
  );
}
