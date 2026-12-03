import { parseIsoDate } from "./format";

export type Pace = "onTrack" | "ahead" | "over";

export interface MonthPace {
  daysInMonth: number;
  /** Day of the month the overview runs to (the last date every source covers). */
  asOfDay: number;
  daysLeft: number;
  /** Share of the month gone by and of the budget spent, 0–1 (spent can exceed 1). */
  timeShare: number;
  spentShare: number;
  /** What can still be spent per remaining day; null when nothing is left or no days remain. */
  perDay: number | null;
  pace: Pace;
}

/** A little slack so spending one coffee ahead of the calendar doesn't flip the verdict. */
const SLACK = 0.03;

/**
 * Is spending keeping pace with the month? Compares the share of the budget spent with the
 * share of the month the overview covers, and works out a daily amount for the rest.
 */
export function monthPace(month: string, asOf: string, budget: number, spending: number): MonthPace {
  const start = parseIsoDate(month);
  const daysInMonth = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate();
  const end = parseIsoDate(asOf);
  const sameMonth = end.getFullYear() === start.getFullYear() && end.getMonth() === start.getMonth();
  const asOfDay = sameMonth ? end.getDate() : daysInMonth;
  const daysLeft = daysInMonth - asOfDay;
  const remaining = budget - spending;
  const timeShare = asOfDay / daysInMonth;
  const spentShare = budget > 0 ? spending / budget : spending > 0 ? Infinity : 0;

  const pace: Pace = remaining < 0 ? "over" : spentShare > timeShare + SLACK ? "ahead" : "onTrack";
  const perDay = remaining > 0 && daysLeft > 0 ? remaining / daysLeft : null;
  return { daysInMonth, asOfDay, daysLeft, timeShare, spentShare, perDay, pace };
}
