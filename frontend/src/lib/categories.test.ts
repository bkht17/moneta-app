import { describe, expect, it } from "vitest";

import { categorySpent, categoryTransactions, spentByAccount } from "./categories";
import type { OverviewTransaction } from "./types";

function tx(partial: Partial<OverviewTransaction>): OverviewTransaction {
  return {
    id: Math.random().toString(36).slice(2),
    date: "2026-10-12",
    amount: -1000,
    description: "",
    operation: "Покупка",
    kind: "purchase",
    category: "Cafés",
    category_editable: true,
    excluded_reason: "",
    own_transfer_toggle: null,
    account: { id: "a", label: "Kaspi Gold" },
    ...partial,
  };
}

// The reference month from ledger/samples.py, as /overview/ returns it.
const transactions = [
  tx({ description: "Coffee Boom", amount: -1200 }),
  tx({ description: "Coffee Boom", amount: -1200 }),
  tx({ description: "Coffee Boom", amount: -1200, excluded_reason: "duplicate" }),
  tx({ description: "Lanzhou cafe", amount: -4500 }),
  tx({ description: "Glovo", amount: -4600, category: "Food delivery" }),
  tx({ description: "Refund", amount: 500, kind: "refund" }),
  tx({ description: "Halyk *5678", amount: -20000, kind: "own_transfer", category: "Own transfers" }),
  tx({ description: "Стипендия", amount: 42000, kind: "transfer_in", category: "Other" }),
];
const apiCategories = [
  { name: "Cafés", amount: 6400 },
  { name: "Food delivery", amount: 4600 },
];

describe("category details", () => {
  it("lists only the counted rows of a category", () => {
    const rows = categoryTransactions(transactions, "Cafés");
    expect(rows.map((r) => r.description)).toEqual(["Coffee Boom", "Coffee Boom", "Lanzhou cafe", "Refund"]);
  });

  it("adds up to the category amount from the API", () => {
    for (const category of apiCategories) {
      expect(categorySpent(categoryTransactions(transactions, category.name))).toBe(category.amount);
    }
  });

  it("keeps own transfers and income out of every category", () => {
    expect(categoryTransactions(transactions, "Own transfers")).toEqual([]);
    expect(categoryTransactions(transactions, "Other")).toEqual([]);
  });
});

describe("spentByAccount", () => {
  it("adds up each card's counted spending, refunds included, own transfers and duplicates left out", () => {
    const halyk = { id: "h", label: "Halyk card" };
    const rows = [...transactions, tx({ description: "LC Waikiki", amount: -2500, account: halyk })];
    const spent = spentByAccount(rows);
    // 1200 + 1200 + 4500 + 4600 - 500 refund; the duplicate and the own transfer don't count.
    expect(spent.get("a")).toBe(11000);
    expect(spent.get("h")).toBe(2500);
  });
});
