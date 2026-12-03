import { afterEach, describe, expect, it } from "vitest";

import { setLang } from "../i18n";
import {
  digitsOnly,
  firstOfMonth,
  formatDay,
  formatDayWithWeekday,
  formatKzt,
  formatMonth,
  formatMonthName,
  getInitials,
} from "./format";

describe("format helpers", () => {
  it("formats tenge without decimals", () => {
    expect(formatKzt(65000).replace(/\s/g, " ")).toBe("65 000 ₸");
    expect(formatKzt(null)).toBe("—");
  });

  it("keeps an empty cash field empty instead of turning it into 0", () => {
    expect(digitsOnly("")).toBe("");
    expect(digitsOnly("8 000")).toBe("8000");
  });

  it("builds the first day of a month", () => {
    expect(firstOfMonth(new Date(2026, 9, 22))).toBe("2026-10-01");
  });

  it("makes initials", () => {
    expect(getInitials("Demo Student")).toBe("DS");
  });
});

describe("Kazakh dates", () => {
  afterEach(() => setLang("en"));

  it("uses Kazakh month names instead of the browser's M10", () => {
    setLang("kk");
    expect(formatDay("2026-10-15")).toBe("15 қаз.");
    expect(formatMonth("2026-10-01")).toBe("қазан 2026");
    expect(formatMonthName("2026-12-01")).toBe("желтоқсан");
    expect(formatDayWithWeekday("2026-10-14")).toBe("14 қаз., ср");
  });
});
