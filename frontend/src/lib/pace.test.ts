import { describe, expect, it } from "vitest";

import { monthPace } from "./pace";

describe("monthPace", () => {
  it("is on track when spending is behind the calendar", () => {
    // 15 of 31 days (48%), 39% of the budget spent.
    const p = monthPace("2026-10-01", "2026-10-15", 100_000, 39_000);
    expect(p.daysInMonth).toBe(31);
    expect(p.asOfDay).toBe(15);
    expect(p.daysLeft).toBe(16);
    expect(p.pace).toBe("onTrack");
    expect(p.perDay).toBeCloseTo(61_000 / 16);
  });

  it("says spending runs ahead of the month", () => {
    const p = monthPace("2026-11-01", "2026-11-10", 100_000, 60_000);
    expect(p.pace).toBe("ahead");
  });

  it("allows a little slack before calling it ahead", () => {
    // 50% of the month, 52% spent: within the slack.
    expect(monthPace("2026-11-01", "2026-11-15", 100_000, 52_000).pace).toBe("onTrack");
  });

  it("is over budget once nothing is left, with no daily amount", () => {
    const p = monthPace("2026-10-01", "2026-10-20", 100_000, 104_000);
    expect(p.pace).toBe("over");
    expect(p.perDay).toBeNull();
  });

  it("has no daily amount on the last day of the month", () => {
    const p = monthPace("2026-02-01", "2026-02-28", 50_000, 20_000);
    expect(p.daysLeft).toBe(0);
    expect(p.perDay).toBeNull();
  });

  it("treats a zero budget with spending as over budget", () => {
    expect(monthPace("2026-10-01", "2026-10-05", 0, 1_000).pace).toBe("over");
  });
});
