import { LuLightbulb } from "react-icons/lu";
import { Link } from "react-router";

import { learnText, t } from "../../i18n";
import { useHiddenCards } from "../../lib/hiddenCards";
import { CARDS, tipOfTheDay } from "../../lib/learn";

/** One learning tip on the overview, so the Learn section is found (A10-P09). */
export default function TipCard() {
  const { hidden } = useHiddenCards();
  const tip = tipOfTheDay(CARDS, hidden);
  if (!tip) return null;
  const text = learnText("card", tip.id, tip.title, tip.body);

  return (
    <section className="card flex flex-wrap items-center gap-4" aria-label={t("tip.ofTheDay")}>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px] bg-primary-soft text-lg text-primary" aria-hidden="true">
        <LuLightbulb />
      </span>
      <div className="min-w-0 grow">
        <p className="text-[0.8125rem] text-muted">{t("tip.ofTheDay")}</p>
        <p className="text-[0.9375rem] font-semibold">{text.title}</p>
        <p className="text-sm text-muted">{text.text}</p>
      </div>
      <Link to="/learn" className="card-btn">
        {t("tip.more")}
      </Link>
    </section>
  );
}
