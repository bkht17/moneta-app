import { useEffect, useRef, useState, type KeyboardEvent, type TouchEvent } from "react";
import { LuChevronLeft, LuChevronRight, LuEyeOff, LuRotateCcw } from "react-icons/lu";

import { learnText, t } from "../i18n";
import { useHiddenCards } from "../lib/hiddenCards";
import { CARDS, topicLabel, visibleCards, wrapIndex } from "../lib/learn";
import { logEvent } from "../lib/queries";

const SWIPE_PX = 50;

/**
 * Learning tips one at a time (CR-04, requested by Madina on 28 Nov): a grid of 15
 * cards looked crowded. Arrows, the ← → keys and a swipe move between tips.
 */
export default function TipCarousel() {
  const { hidden, hide, restoreAll } = useHiddenCards();
  const cards = visibleCards(CARDS, hidden);
  const [index, setIndex] = useState(0);
  const touchX = useRef<number | null>(null);
  const seen = useRef(new Set<string>());

  const current = cards.length ? cards[wrapIndex(index, cards.length)] : null;
  const text = current ? learnText("card", current.id, current.title, current.body) : null;

  // Count each tip once per visit when the student actually moves to it.
  useEffect(() => {
    if (!current || index === 0 || seen.current.has(current.id)) return;
    seen.current.add(current.id);
    logEvent("learn_card_opened", null, { card: current.id });
  }, [current, index]);

  const go = (delta: number) => setIndex((i) => wrapIndex(i + delta, cards.length));

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "ArrowLeft") go(-1);
    if (e.key === "ArrowRight") go(1);
  };
  const onTouchStart = (e: TouchEvent) => {
    touchX.current = e.touches[0]?.clientX ?? null;
  };
  const onTouchEnd = (e: TouchEvent) => {
    const start = touchX.current;
    const end = e.changedTouches[0]?.clientX;
    touchX.current = null;
    if (start == null || end == null || Math.abs(end - start) < SWIPE_PX) return;
    go(end < start ? 1 : -1);
  };

  const hideCurrent = () => {
    if (!current) return;
    hide(current.id);
    // The next tip slides into the same position; step back if this was the last one.
    setIndex((i) => (wrapIndex(i, cards.length) >= cards.length - 1 ? 0 : i));
  };

  return (
    <section aria-labelledby="tips-title" className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 id="tips-title" className="section-title">
          {t("tips.title")}
        </h2>
        {hidden.size > 0 && (
          <button type="button" className="card-btn" onClick={restoreAll}>
            <LuRotateCcw />{" "}
            {hidden.size === 1 ? t("tips.showHiddenOne") : t("tips.showHiddenMany", { count: hidden.size })}
          </button>
        )}
      </div>

      {current && text ? (
        <div
          className="card mx-auto max-w-3xl p-4 outline-none focus-visible:ring-2 focus-visible:ring-primary sm:p-5"
          role="group"
          aria-roledescription="carousel"
          aria-label={t("tips.position", { n: wrapIndex(index, cards.length) + 1, total: cards.length })}
          tabIndex={0}
          onKeyDown={onKeyDown}
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          <div className="relative">
            <img
              key={current.id}
              src={current.image}
              alt={`${text.title}. ${text.text}`}
              className="tip-enter aspect-[7/4] w-full rounded-xl object-cover"
            />
            {cards.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => go(-1)}
                  aria-label={t("tips.prev")}
                  className="absolute top-1/2 left-2 hidden h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-surface/90 text-xl text-ink shadow-md ring-1 ring-line backdrop-blur hover:bg-surface sm:flex"
                >
                  <LuChevronLeft />
                </button>
                <button
                  type="button"
                  onClick={() => go(1)}
                  aria-label={t("tips.next")}
                  className="absolute top-1/2 right-2 hidden h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-surface/90 text-xl text-ink shadow-md ring-1 ring-line backdrop-blur hover:bg-surface sm:flex"
                >
                  <LuChevronRight />
                </button>
              </>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-start justify-between gap-3" aria-live="polite">
            <div className="min-w-0">
              <span className="chip bg-primary-soft px-2 py-0.5 text-primary">{topicLabel(current.topic)}</span>
              <h3 className="mt-2 text-lg font-medium">{text.title}</h3>
              <p className="text-sm text-muted">{text.text}</p>
            </div>
            <p className="text-sm whitespace-nowrap text-muted tabular-nums">
              {t("tips.of", { n: wrapIndex(index, cards.length) + 1, total: cards.length })}
            </p>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {cards.length > 1 && (
                <button
                  type="button"
                  onClick={() => go(-1)}
                  aria-label={t("tips.prev")}
                  className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-primary-soft text-lg text-primary sm:hidden"
                >
                  <LuChevronLeft />
                </button>
              )}
              <div className="flex flex-wrap gap-1 sm:gap-1.5" aria-label={t("tips.choose")}>
                {cards.map((c, i) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setIndex(i)}
                    aria-label={t("tips.item", { n: i + 1, title: learnText("card", c.id, c.title, c.body).title })}
                    aria-current={i === wrapIndex(index, cards.length)}
                    className={`h-2 cursor-pointer rounded-full transition-all sm:h-2.5 ${
                      i === wrapIndex(index, cards.length)
                        ? "w-5 bg-primary sm:w-6"
                        : "w-2 bg-surface-3 hover:bg-primary/50 sm:w-2.5"
                    }`}
                  />
                ))}
              </div>
              {cards.length > 1 && (
                <button
                  type="button"
                  onClick={() => go(1)}
                  aria-label={t("tips.next")}
                  className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-primary-soft text-lg text-primary sm:hidden"
                >
                  <LuChevronRight />
                </button>
              )}
            </div>
            <button
              type="button"
              className="flex cursor-pointer items-center gap-1.5 text-[0.8125rem] text-muted hover:text-primary"
              onClick={hideCurrent}
            >
              <LuEyeOff /> {t("tips.hide")}
            </button>
          </div>
        </div>
      ) : (
        <p className="card text-center text-sm text-muted">{t("tips.allHidden")}</p>
      )}
    </section>
  );
}
