import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type MotionValue,
  type PanInfo,
} from "motion/react";
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { LuHeart, LuRotateCcw, LuX } from "react-icons/lu";

import { learnText, t } from "../i18n";
import { useHiddenCards } from "../lib/hiddenCards";
import { CARDS, topicLabel, visibleCards, wrapIndex, type LearnCard } from "../lib/learn";
import { logEvent } from "../lib/queries";

/** How far (px) or how fast (px/s) a card must be thrown to count as a choice. */
const THROW_DISTANCE = 110;
const THROW_SPEED = 600;
/** Where a thrown card flies to before the next one takes its place. */
const FLY_TO = 640;
const SPRING = { type: "spring", stiffness: 420, damping: 34 } as const;

type Step = { kind: "next" } | { kind: "hide"; id: string };

/**
 * Learning tips as a deck of cards, one at a time (CR-04 asked for a single tip instead of
 * a crowded grid). Throw a card right if the tip is useful, left to hide it; Back undoes
 * the last choice. Buttons and keys do the same for people who don't drag: → useful,
 * ← back, Delete hide. The deck is the one moving thing on the Learn page.
 */
export default function TipCarousel() {
  const { hidden, hide, show, restoreAll } = useHiddenCards();
  const cards = visibleCards(CARDS, hidden);
  const [index, setIndex] = useState(0);
  const [steps, setSteps] = useState<Step[]>([]);
  const [busy, setBusy] = useState(false);
  const x = useMotionValue(0);
  const reduceMotion = useReducedMotion();
  // The card leans the way it is dragged, like a card held by one corner.
  const rotate = useTransform(x, [-300, 0, 300], reduceMotion ? [0, 0, 0] : [-12, 0, 12]);
  const enterFrom = useRef<number | null>(null);
  const seen = useRef(new Set<string>());
  const hintId = useId();

  const position = cards.length ? wrapIndex(index, cards.length) : 0;
  const current = cards[position] ?? null;
  // The top card and up to two waiting behind it.
  const deck = cards.length
    ? Array.from({ length: Math.min(3, cards.length) }, (_, k) => cards[wrapIndex(position + k, cards.length)])
    : [];

  // Count each tip once per visit when the student actually moves to it.
  useEffect(() => {
    if (!current || index === 0 || seen.current.has(current.id)) return;
    seen.current.add(current.id);
    logEvent("learn_card_opened", null, { card: current.id });
  }, [current, index]);

  // After Back, the returning card slides in from the side it left, before it is painted.
  useLayoutEffect(() => {
    if (enterFrom.current === null) return;
    x.set(enterFrom.current);
    enterFrom.current = null;
    animate(x, 0, SPRING);
  }, [current?.id, x]);

  const choose = (direction: 1 | -1) => {
    if (!current) return;
    if (direction === 1) {
      setSteps((s) => [...s.slice(-30), { kind: "next" }]);
      setIndex((i) => wrapIndex(i + 1, cards.length));
    } else {
      hide(current.id);
      setSteps((s) => [...s.slice(-30), { kind: "hide", id: current.id }]);
      // The next tip moves into the same place; go to the start after the last one.
      setIndex((i) => (wrapIndex(i, cards.length) >= cards.length - 1 ? 0 : i));
    }
    x.set(0);
  };

  const throwCard = async (direction: 1 | -1) => {
    if (!current || busy) return;
    if (reduceMotion) {
      choose(direction);
      return;
    }
    setBusy(true);
    await animate(x, direction * FLY_TO, { duration: 0.26, ease: [0.32, 0.72, 0, 1] });
    choose(direction);
    setBusy(false);
  };

  const back = () => {
    if (busy) return;
    const last = steps.at(-1);
    setSteps((s) => s.slice(0, -1));
    if (last?.kind === "hide") {
      show(last.id);
      const restored = visibleCards(CARDS, new Set([...hidden].filter((id) => id !== last.id)));
      setIndex(Math.max(0, restored.findIndex((card) => card.id === last.id)));
      if (!reduceMotion) enterFrom.current = -FLY_TO;
      return;
    }
    if (cards.length < 2) return;
    setIndex((i) => wrapIndex(i - 1, cards.length));
    if (!reduceMotion) enterFrom.current = FLY_TO;
  };

  const onDragEnd = (_: unknown, info: PanInfo) => {
    const { offset, velocity } = info;
    if (offset.x > THROW_DISTANCE || velocity.x > THROW_SPEED) void throwCard(1);
    else if (offset.x < -THROW_DISTANCE || velocity.x < -THROW_SPEED) void throwCard(-1);
    else animate(x, 0, SPRING);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight") void throwCard(1);
    else if (e.key === "ArrowLeft") back();
    else if (e.key === "Delete" || e.key === "Backspace") void throwCard(-1);
    else return;
    e.preventDefault();
  };

  const canGoBack = steps.length > 0 || cards.length > 1;

  return (
    <section aria-labelledby="tips-title" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 id="tips-title" className="section-title">
          {t("tips.title")}
        </h2>
        <div className="flex items-center gap-3">
          {hidden.size > 0 && (
            <button type="button" className="card-btn" onClick={restoreAll}>
              <LuRotateCcw aria-hidden="true" />
              {hidden.size === 1 ? t("tips.showHiddenOne") : t("tips.showHiddenMany", { count: hidden.size })}
            </button>
          )}
          {current && (
            <p className="num text-sm text-muted">{t("tips.of", { n: position + 1, total: cards.length })}</p>
          )}
        </div>
      </div>

      {current ? (
        <div className="mx-auto w-full max-w-md">
          <div
            className="relative rounded-[28px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-4 focus-visible:ring-offset-canvas"
            role="group"
            aria-roledescription={t("tips.deck")}
            aria-label={t("tips.position", { n: position + 1, total: cards.length })}
            aria-describedby={hintId}
            tabIndex={0}
            onKeyDown={onKeyDown}
          >
            <p id={hintId} className="sr-only">
              {t("tips.hint")}
            </p>

            {/* Cards waiting behind, deepest first so the nearer one is painted on top. */}
            {deck
              .slice(1)
              .reverse()
              .map((card) => (
                <WaitingCard key={card.id} card={card} depth={deck.indexOf(card)} x={x} />
              ))}

            <motion.article
              key={current.id}
              drag={busy ? false : "x"}
              dragMomentum={false}
              onDragEnd={onDragEnd}
              style={{ x, rotate }}
              className="relative z-10 cursor-grab touch-pan-y overflow-hidden rounded-[28px] bg-surface shadow-[0_18px_50px_-20px_rgb(0_0_0/0.35)] ring-1 ring-line select-none active:cursor-grabbing"
              aria-live="polite"
            >
              <CardFace card={current} />
              <Stamp x={x} direction={1}>
                {t("tips.like")}
              </Stamp>
              <Stamp x={x} direction={-1}>
                {t("tips.hideShort")}
              </Stamp>
            </motion.article>
          </div>

          {/* Clears the two card edges peeking out under the top card. */}
          <div className="mt-12 flex items-start justify-center gap-6">
            <RoundButton label={t("tips.hide")} caption={t("tips.hideShort")} tone="danger" onClick={() => void throwCard(-1)}>
              <LuX />
            </RoundButton>
            <RoundButton
              label={t("tips.backLabel")}
              caption={t("tips.back")}
              tone="neutral"
              size="sm"
              disabled={!canGoBack}
              onClick={back}
            >
              <LuRotateCcw />
            </RoundButton>
            <RoundButton label={t("tips.likeLabel")} caption={t("tips.like")} tone="primary" onClick={() => void throwCard(1)}>
              <LuHeart />
            </RoundButton>
          </div>
        </div>
      ) : (
        <div className="card mx-auto flex max-w-md flex-col items-center gap-3 py-10 text-center">
          <p className="text-sm text-muted">{t("tips.allHidden")}</p>
          <button type="button" className="add-btn" onClick={restoreAll}>
            <LuRotateCcw aria-hidden="true" />
            {t("tips.showHiddenMany", { count: hidden.size })}
          </button>
        </div>
      )}
    </section>
  );
}

function CardFace({ card }: { card: LearnCard }) {
  const text = learnText("card", card.id, card.title, card.body);
  return (
    <>
      <img
        src={card.image}
        alt={`${text.title}. ${text.text}`}
        draggable={false}
        className="pointer-events-none aspect-[7/4] w-full bg-surface-2 object-cover"
      />
      <div className="space-y-2 p-5 sm:p-6">
        <span className="chip bg-primary-soft px-2.5 text-primary">{topicLabel(card.topic)}</span>
        <h3 className="text-xl leading-snug font-semibold tracking-[-0.01em] text-balance">{text.title}</h3>
        <p className="text-[0.9375rem] text-muted">{text.text}</p>
      </div>
    </>
  );
}

/**
 * A card behind the top one: smaller and lower, it grows into place as the top card moves.
 * At rest only its clean edge shows; the next tip fades in while the top card is dragged.
 */
function WaitingCard({ card, depth, x }: { card: LearnCard; depth: number; x: MotionValue<number> }) {
  const progress = useTransform(x, (value) => Math.min(Math.abs(value) / THROW_DISTANCE, 1));
  const scale = useTransform(progress, (p) => 1 - 0.05 * (depth - p));
  const y = useTransform(progress, (p) => 16 * (depth - p));
  const contentOpacity = useTransform(progress, (p) => (depth === 1 ? Math.min(p / 0.6, 1) : 0));
  return (
    <motion.div
      aria-hidden="true"
      style={{ scale, y, transformOrigin: "50% 100%" }}
      className={`absolute inset-0 overflow-hidden rounded-[28px] bg-surface ring-1 ring-line ${
        depth === 1 ? "shadow-[0_10px_30px_-18px_rgb(0_0_0/0.3)]" : "opacity-70"
      }`}
    >
      <motion.div style={{ opacity: contentOpacity }}>
        <CardFace card={card} />
      </motion.div>
    </motion.div>
  );
}

/** "Useful" or "Hide", fading in on the side the card is dragged towards. */
function Stamp({ x, direction, children }: { x: MotionValue<number>; direction: 1 | -1; children: ReactNode }) {
  const opacity = useTransform(
    x,
    direction === 1 ? [20, THROW_DISTANCE] : [-THROW_DISTANCE, -20],
    direction === 1 ? [0, 1] : [1, 0],
  );
  return (
    <motion.span
      aria-hidden="true"
      style={{ opacity }}
      className={`pointer-events-none absolute top-6 rounded-xl border-[3px] bg-surface/85 px-3 py-1 text-xl font-bold backdrop-blur-sm ${
        direction === 1 ? "left-6 -rotate-12 border-ok text-ok" : "right-6 rotate-12 border-danger text-danger"
      }`}
    >
      {children}
    </motion.span>
  );
}

function RoundButton({
  label,
  caption,
  tone,
  size = "lg",
  disabled,
  onClick,
  children,
}: {
  label: string;
  caption: string;
  tone: "primary" | "danger" | "neutral";
  size?: "sm" | "lg";
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  const tones = {
    primary: "bg-primary text-primary-ink hover:bg-primary-hover",
    danger: "bg-surface text-danger ring-1 ring-line hover:bg-danger-soft",
    neutral: "bg-surface text-muted ring-1 ring-line hover:text-ink",
  };
  return (
    <div className="flex flex-col items-center gap-1.5">
      <button
        type="button"
        aria-label={label}
        title={label}
        disabled={disabled}
        onClick={onClick}
        className={`flex cursor-pointer items-center justify-center rounded-full shadow-[0_8px_24px_-10px_rgb(0_0_0/0.35)] transition-[transform,background-color,color] duration-150 active:scale-90 disabled:cursor-not-allowed disabled:opacity-40 disabled:active:scale-100 ${
          size === "lg" ? "h-16 w-16 text-[1.75rem]" : "mt-2 h-12 w-12 text-xl"
        } ${tones[tone]}`}
      >
        {children}
      </button>
      <span className="text-[0.75rem] font-medium text-muted" aria-hidden="true">
        {caption}
      </span>
    </div>
  );
}
