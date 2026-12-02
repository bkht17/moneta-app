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
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-lime text-xl text-ink">
        <LuLightbulb />
      </span>
      <div className="min-w-0 grow">
        <p className="text-xs text-slate-500">{t("tip.ofTheDay")}</p>
        <p className="font-medium">{text.title}</p>
        <p className="text-sm text-slate-500">{text.text}</p>
      </div>
      <Link to="/learn" className="card-btn">
        {t("tip.more")}
      </Link>
    </section>
  );
}
