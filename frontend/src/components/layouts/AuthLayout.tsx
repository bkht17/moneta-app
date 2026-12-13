import type { ReactNode } from "react";
import { Link } from "react-router";

import { t } from "../../i18n";
import LanguageSwitcher from "../ui/LanguageSwitcher";
import { ThemeToggle } from "../ui/ThemeSwitcher";
import Logo from "../ui/Logo";

const POINTS = [
  { title: "auth.point1.title", text: "auth.point1.text" },
  { title: "auth.point2.title", text: "auth.point2.text" },
  { title: "auth.point3.title", text: "auth.point3.text" },
] as const;

/**
 * Sign-in and sign-up. The right side shows what the product answers — one number for
 * the month — as a sample of the overview card, instead of decorative shapes.
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh bg-surface">
      <div className="flex w-full flex-col px-6 pt-6 pb-10 sm:px-10 lg:w-[52%] lg:px-16">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Logo />
          <div className="flex flex-wrap items-center gap-2">
            <LanguageSwitcher size="sm" />
            <ThemeToggle />
          </div>
        </div>
        <div className="flex grow items-center py-10">
          <div className="mx-auto w-full max-w-sm">{children}</div>
        </div>
        <p className="mx-auto w-full max-w-sm text-center text-sm">
          <Link className="link" to="/faq">
            {t("auth.faqLink")}
          </Link>
        </p>
      </div>

      <aside className="hidden grow flex-col justify-center gap-10 bg-canvas p-12 lg:flex xl:p-16">
        <div className="max-w-md rounded-lg bg-night p-8 text-white shadow-2xl shadow-black/10" aria-hidden="true">
          <p className="text-[0.9375rem] text-white/70">{t("auth.sample.period")}</p>
          <p className="mt-1 text-[1.0625rem] font-medium text-white/90">{t("auth.sample.left")}</p>
          <p className="num mt-1 font-display text-[3.5rem] leading-none font-semibold tracking-[-0.02em]">38 450 ₸</p>
          <p className="mt-2 text-[0.9375rem] text-white/70">{t("auth.sample.of")}</p>
          <div className="mt-6 flex h-3 overflow-hidden rounded-full bg-white/12">
            <span className="h-full w-[62%] bg-sun" />
            <span className="h-full w-[12%] bg-sun/55" />
          </div>
        </div>

        <ul className="max-w-md space-y-5">
          {POINTS.map((p) => (
            <li key={p.title}>
              <p className="text-[1.0625rem] font-semibold tracking-[-0.01em]">{t(p.title)}</p>
              <p className="mt-0.5 text-[0.9375rem] text-muted">{t(p.text)}</p>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
