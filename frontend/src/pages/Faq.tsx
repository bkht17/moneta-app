import type { ReactNode } from "react";
import { Link } from "react-router";

import LanguageSwitcher from "../components/ui/LanguageSwitcher";
import Logo from "../components/ui/Logo";
import { ThemeToggle } from "../components/ui/ThemeSwitcher";
import { useAuth } from "../context/AuthContext";
import { t, type MessageKey } from "../i18n";
import { supportTelegram } from "../lib/features";
import { gaMeasurementId } from "../lib/googleAnalytics";

interface Item {
  id: string;
  question: MessageKey;
  answer: ReactNode;
}

/**
 * A13 L4 / R-14: what MONETA keeps from a statement, how to delete it, and where to ask.
 * Public, so a student can read it before signing up; linked from sign-in, the upload
 * step, Settings and the Pass page.
 */
export default function Faq() {
  const { user } = useAuth();
  const items: Item[] = [
    {
      id: "pdf",
      question: "faq.pdf.q",
      answer: (
        <ul className="space-y-2">
          <li>
            <b className="font-semibold">{t("faq.pdf.kaspi")}</b> {t("drop.kaspi.steps")}
          </li>
          <li>
            <b className="font-semibold">{t("faq.pdf.halyk")}</b> {t("drop.halyk.steps")}
          </li>
        </ul>
      ),
    },
    { id: "store", question: "faq.store.q", answer: t("faq.store.a") },
    {
      id: "who",
      question: "faq.who.q",
      answer: gaMeasurementId ? `${t("faq.who.a")} ${t("faq.who.ga")}` : t("faq.who.a"),
    },
    {
      id: "delete",
      question: "faq.delete.q",
      answer: (
        <>
          {t("faq.delete.a")}{" "}
          {user && (
            <Link className="link" to="/settings">
              {t("faq.delete.link")}
            </Link>
          )}
        </>
      ),
    },
    { id: "banks", question: "faq.banks.q", answer: t("faq.banks.a") },
    { id: "advice", question: "faq.advice.q", answer: t("faq.advice.a") },
    {
      id: "cost",
      question: "faq.cost.q",
      answer: (
        <>
          {t("faq.cost.a")}{" "}
          {user && (
            <Link className="link" to="/pass">
              {t("faq.cost.link")}
            </Link>
          )}
        </>
      ),
    },
  ];
  if (supportTelegram) {
    items.push({
      id: "contact",
      question: "faq.contact.q",
      answer: (
        <>
          {t("faq.contact.a")}{" "}
          <a className="link" href={`https://t.me/${supportTelegram}`} target="_blank" rel="noreferrer">
            @{supportTelegram}
          </a>
        </>
      ),
    });
  }

  return (
    <div className="min-h-dvh bg-surface">
      <header className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-6 pt-6 sm:px-10">
        <Logo />
        <div className="flex items-center gap-2">
          <LanguageSwitcher size="sm" />
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-6 pt-12 pb-16 sm:px-10">
        <h1 className="page-title">{t("faq.title")}</h1>
        <p className="mt-2 max-w-[56ch] text-[1.0625rem] text-muted">{t("faq.lead")}</p>

        <div className="mt-8 border-t border-line">
          {items.map((item) => (
            <details key={item.id} id={item.id} className="group border-b border-line">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 text-[1.0625rem] font-semibold tracking-[-0.01em] [&::-webkit-details-marker]:hidden">
                {t(item.question)}
                <span
                  className="text-xl leading-none font-normal text-muted transition-transform duration-150 group-open:rotate-45 motion-reduce:transition-none"
                  aria-hidden="true"
                >
                  +
                </span>
              </summary>
              <div className="max-w-[64ch] pb-5 text-[0.9375rem] leading-relaxed text-muted">{item.answer}</div>
            </details>
          ))}
        </div>

        <p className="mt-10">
          <Link className="link" to={user ? "/" : "/signup"}>
            {user ? t("faq.backHome") : t("faq.signUp")}
          </Link>
        </p>
      </main>
    </div>
  );
}
