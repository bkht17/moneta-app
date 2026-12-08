import { describe, expect, it } from "vitest";

import { formatRelativeTime, groupByDay, hasOtherLanguage, newsTopic, topicsIn, withoutRepeats } from "./news";
import type { NewsItem } from "./types";

// Local times, so the tests don't depend on the machine's time zone.
const now = new Date(2026, 11, 2, 15, 0);
const at = (...parts: [number, number, number, number, number]) => new Date(...parts).toISOString();

const headline = (title: string, published_at: string | null): NewsItem => ({
  id: title,
  title,
  source: "Example",
  published_at,
  url: "https://example.kz",
  lang: "ru",
});

describe("formatRelativeTime", () => {
  it("says how long ago a headline was published", () => {
    expect(formatRelativeTime(at(2026, 11, 2, 14, 59), now)).toBe("1 min ago");
    expect(formatRelativeTime(at(2026, 11, 2, 14, 15), now)).toBe("45 min ago");
    expect(formatRelativeTime(now.toISOString(), now)).toBe("just now");
    expect(formatRelativeTime(at(2026, 11, 2, 12, 10), now)).toBe("2 h ago");
    expect(formatRelativeTime(at(2026, 11, 1, 23, 0), now)).toBe("yesterday");
    expect(formatRelativeTime(at(2026, 10, 28, 9, 0), now)).toBe("28 Nov");
  });

  it("counts hours across midnight for recent headlines", () => {
    const justAfterMidnight = new Date(2026, 11, 2, 0, 30);
    expect(formatRelativeTime(at(2026, 11, 1, 23, 10), justAfterMidnight)).toBe("1 h ago");
    expect(formatRelativeTime(at(2026, 11, 1, 23, 50), justAfterMidnight)).toBe("40 min ago");
  });

  it("treats a clock slightly ahead of ours as just now", () => {
    expect(formatRelativeTime(at(2026, 11, 2, 15, 2), now)).toBe("just now");
  });

  it("returns nothing for a missing or broken date", () => {
    expect(formatRelativeTime(null, now)).toBe("");
    expect(formatRelativeTime("not a date", now)).toBe("");
  });
});

describe("newsTopic", () => {
  it("labels the money topics a student may care about", () => {
    expect(newsTopic("Нацбанк сохранил базовую ставку на уровне 16,5%")).toBe("rate");
    expect(newsTopic("Годовая инфляция в Казахстане замедлилась")).toBe("inflation");
    expect(newsTopic("Золото дорожает третий день подряд")).toBe("gold");
    expect(newsTopic("Freedom Bank меняет ставки по вкладам физлиц")).toBe("deposits");
    expect(newsTopic("Вложения нерезидентов в ГЦБ упали на 63,2 млрд тенге")).toBe("investing");
    expect(newsTopic("Курс доллара на 3 декабря: Нацбанк установил 454,49 тенге")).toBe("tenge");
    expect(newsTopic("Квартиры дорожают быстрее, чем падают ставки")).toBe("prices");
  });

  it("labels English and Kazakh headlines too", () => {
    expect(newsTopic("National Bank keeps the base rate at 15.75%")).toBe("rate");
    expect(newsTopic("Tenge weakened in November")).toBe("tenge");
    expect(newsTopic("Gold prices hit a record")).toBe("gold");
    expect(newsTopic("Ұлттық банк базалық мөлшерлемені сақтады")).toBe("rate");
    expect(newsTopic("Теңге бағамы әлсіреді")).toBe("tenge");
    expect(newsTopic("Kazakhstan wins gold at the boxing championship")).toBeNull();
  });

  it("doesn't call a sports medal gold", () => {
    expect(newsTopic("Кубок мира по боксу: три казахстанца поборются за золото")).toBeNull();
  });

  it("leaves other headlines without a topic", () => {
    expect(newsTopic("Президент выступил на форуме")).toBeNull();
  });
});

describe("groupByDay", () => {
  it("groups headlines by day and keeps their order", () => {
    const items = [
      headline("a", at(2026, 11, 2, 14, 0)),
      headline("b", at(2026, 11, 2, 0, 5)),
      headline("c", at(2026, 11, 1, 22, 0)),
      headline("d", at(2026, 10, 29, 10, 0)),
      headline("e", null),
    ];
    expect(groupByDay(items, now).map((g) => [g.day, g.items.map((i) => i.id)])).toEqual([
      ["Today", ["a", "b"]],
      ["Yesterday", ["c"]],
      ["Earlier", ["d", "e"]],
    ]);
  });

  it("leaves out empty days", () => {
    expect(groupByDay([headline("a", at(2026, 11, 2, 9, 0))], now).map((g) => g.day)).toEqual(["Today"]);
    expect(groupByDay([], now)).toEqual([]);
  });
});

describe("topicsIn", () => {
  it("lists each topic once, in the filter's order", () => {
    const items = [
      headline("Курс тенге укрепился", null),
      headline("Золото дорожает", null),
      headline("Тенге снова дешевеет", null),
      headline("Форум в Астане", null),
    ];
    expect(topicsIn(items)).toEqual(["gold", "tenge"]);
  });
});

describe("hasOtherLanguage", () => {
  it("notices Russian headlines added to a Kazakh list", () => {
    const kk = { ...headline("Теңге бағамы", null), lang: "kk" as const };
    expect(hasOtherLanguage([kk], "kk")).toBe(false);
    expect(hasOtherLanguage([kk, headline("Курс тенге", null)], "kk")).toBe(true);
  });
});

describe("withoutRepeats", () => {
  const h = (title: string) => ({ title });

  it("keeps one headline per story", () => {
    const items = [
      h("Нацбанк выпустит коллекционные монеты к 35-летию независимости Казахстана"),
      h("В Казахстане выпустят памятные монеты к 35-летию Независимости"),
      h("Нацбанк выпускает в обращение коллекционные монеты к 35-летию Независимости"),
      h("1000 и 5000 теңге: новые монеты выпустят в Казахстане"),
      h("Новая монета появится в Казахстане в преддверии 16 декабря"),
      h("Доллар вернулся к 459 теңге: чего ждать от валют 7 декабря"),
    ];
    expect(withoutRepeats(items).map((i) => i.title)).toEqual([
      items[0].title,
      items[3].title,
      items[4].title,
      items[5].title,
    ]);
  });

  it("keeps the headline with a picture and the list's order", () => {
    const items = [
      { title: "Нацбанк выпустит коллекционные монеты к 35-летию Независимости" },
      { title: "Курс тенге на 8 декабря" },
      { title: "Нацбанк выпускает коллекционные монеты к 35-летию Независимости", image: "https://x/1" },
    ];
    expect(withoutRepeats(items).map((i) => i.title)).toEqual([items[1].title, items[2].title]);
  });

  it("leaves out stories already shown in the picture cards", () => {
    const shown = [h("Нацбанк выпускает в обращение коллекционные монеты к 35-летию Независимости")];
    const items = [h("Нацбанк выпустит коллекционные монеты к 35-летию Независимости Казахстана"), h("Курс тенге на 8 декабря")];
    expect(withoutRepeats(items, shown).map((i) => i.title)).toEqual(["Курс тенге на 8 декабря"]);
  });
});
