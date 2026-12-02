import { LuLightbulb } from "react-icons/lu";
import { Link } from "react-router";

import { useHiddenCards } from "../../lib/hiddenCards";
import { CARDS, tipOfTheDay } from "../../lib/learn";

/** One learning tip on the overview, so the Learn section is found (A10-P09). */
export default function TipCard() {
  const { hidden } = useHiddenCards();
  const tip = tipOfTheDay(CARDS, hidden);
  if (!tip) return null;

  return (
    <section className="card flex flex-wrap items-center gap-4" aria-label="Tip of the day">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px] bg-primary-soft text-lg text-primary" aria-hidden="true">
        <LuLightbulb />
      </span>
      <div className="min-w-0 grow">
        <p className="text-[0.8125rem] text-muted">Tip of the day</p>
        <p className="text-[0.9375rem] font-semibold">{tip.title}</p>
        <p className="text-sm text-muted">{tip.body}</p>
      </div>
      <Link to="/learn" className="card-btn">
        More tips and videos
      </Link>
    </section>
  );
}
