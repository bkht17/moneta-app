import { afterEach, describe, expect, it } from "vitest";

import { setLang } from "../i18n";
import {
  formatChangePct,
  formatPointTime,
  formatPrice,
  formatTenge,
  inTenge,
  marketName,
  seriesChangePct,
  trendOf,
} from "./markets";

const plain = (s: string) => s.replace(/[\s\u00a0\u202f]/g, " ");

describe("market formatting", () => {
  afterEach(() => setLang("en"));

  it("writes tenge rates with kopecks and big prices without", () => {
    setLang("ru");
    expect(plain(formatPrice(458.75, "KZT"))).toBe("458,75 ₸");
    expect(plain(formatPrice(5.0123, "KZT"))).toBe("5,01 ₸");
    expect(plain(formatPrice(66000, "USD"))).toBe("66 000 $");
  });

  it("writes dollars, points and unknown currencies", () => {
    setLang("en");
    expect(formatPrice(2.5, "USD")).toBe("$2.50");
    expect(formatPrice(6812.4, "USD", true)).toBe("6,812.40");
    expect(formatPrice(0.5432, "USD")).toBe("$0.5432");
    expect(formatPrice(12, "")).toBe("12.00");
  });

  it("signs the change with a real minus", () => {
    setLang("en");
    expect(formatChangePct(1.234)).toBe("+1.23%");
    expect(formatChangePct(-0.8)).toBe("−0.80%");
    expect(formatChangePct(0)).toBe("0.00%");
    expect(formatChangePct(null)).toBe("—");
  });

  it("tells the trend and the change over a series", () => {
    expect(trendOf(2)).toBe("up");
    expect(trendOf(-1)).toBe("down");
    expect(trendOf(null)).toBe("flat");
    expect(seriesChangePct([100, 90, 110])).toBeCloseTo(10);
    expect(seriesChangePct([5])).toBeNull();
  });

  it("gives a tenge value only for dollar prices", () => {
    expect(inTenge({ currency: "USD", index: false }, 2, 500)).toBe(1000);
    expect(inTenge({ currency: "USD", index: true }, 2, 500)).toBeNull();
    expect(inTenge({ currency: "KZT", index: false }, 2, 500)).toBeNull();
    expect(plain(formatTenge(33_000_000))).toMatch(/^33.000.000 ₸$/);
  });

  it("names instruments in the app language", () => {
    setLang("ru");
    expect(marketName("usd")).toBe("Доллар США");
    setLang("kk");
    expect(marketName("gold")).toBe("Алтын");
  });

  it("shows the hour for a week and the year for longer periods", () => {
    setLang("kk");
    const iso = new Date(2026, 11, 3, 14, 0).toISOString();
    expect(formatPointTime(iso, "5d")).toBe("3 жел., 14:00");
    expect(formatPointTime(iso, "1y")).toBe("3 жел. 2026");
  });
});
