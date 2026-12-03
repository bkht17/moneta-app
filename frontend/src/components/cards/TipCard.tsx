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
    // No label above the title and no icon tile: the tip's own title says what it is, set
    // large in the display face. An open band between hairlines, not another white card.
    <section className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-y border-line py-6" aria-label={t("tip.ofTheDay")}>
      <div className="min-w-0 max-w-[60ch]">
        <p className="font-display text-[1.375rem] leading-snug font-semibold tracking-[-0.01em] text-balance">{text.title}</p>
        <p className="mt-1 text-[0.9375rem] text-muted">{text.text}</p>
      </div>
      <Link to="/learn" className="link inline-flex shrink-0 items-center text-sm pointer-coarse:min-h-11">
        {t("tip.more")}
      </Link>
    </section>
  );
}
