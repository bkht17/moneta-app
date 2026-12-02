import { afterEach, describe, expect, it } from "vitest";

import { categoryLabel, getLang, learnText, operationLabel, setLang, t } from ".";
import { en } from "./en";
import { kk } from "./kk";
import { ru } from "./ru";
import { emailError } from "../lib/profile";

const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("translations", () => {
  afterEach(() => setLang("en"));

  it("uses the same placeholders in English, Kazakh and Russian", () => {
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      expect(placeholders(kk[key]), key).toEqual(placeholders(en[key]));
      expect(placeholders(ru[key]), key).toEqual(placeholders(en[key]));
    }
  });

  it("switches to Russian", () => {
    setLang("ru");
    expect(t("st.rowsNew", { rows: 129, new: 12 })).toBe("Прочитано строк: 129, новых: 12.");
    expect(categoryLabel("Groceries")).toBe("Продукты");
    expect(learnText("card", "patience", "Patience pays off", "").title).toBe("Терпение окупается");
  });

  it("fills in values in the chosen language", () => {
    expect(getLang()).toBe("en");
    expect(t("st.rowsNew", { rows: 129, new: 12 })).toBe("129 rows read, 12 new.");
    setLang("kk");
    expect(t("st.rowsNew", { rows: 129, new: 12 })).toBe("129 жол оқылды, 12 жаңа.");
    expect(emailError("not-an-email")).toBe("Дұрыс email енгізіңіз, мысалы you@example.com.");
  });

  it("translates category, operation and Learn names but keeps unknown ones", () => {
    setLang("kk");
    expect(categoryLabel("Groceries")).toBe("Азық-түлік");
    expect(categoryLabel("My own category")).toBe("My own category");
    expect(operationLabel("Покупка")).toBe("Сатып алу");
    expect(learnText("video", "compound-interest", "Compound Interest", "").title).toBe("Күрделі пайыз");
    setLang("en");
    expect(categoryLabel("Groceries")).toBe("Groceries");
    expect(operationLabel("Покупка")).toBe("Purchase");
  });
});
