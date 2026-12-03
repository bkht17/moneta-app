import { describe, expect, it } from "vitest";

import { squarify } from "./treemap";

const value = (item: { amount: number }) => item.amount;
const area = (tile: { w: number; h: number }) => tile.w * tile.h;

describe("squarify", () => {
  const items = [
    { name: "Groceries", amount: 12000 },
    { name: "Cafés", amount: 6900 },
    { name: "Food delivery", amount: 4600 },
    { name: "Study", amount: 3000 },
    { name: "Transport", amount: 1800 },
  ];

  it("gives each item an area proportional to its value", () => {
    const tiles = squarify(items, value);
    const total = items.reduce((s, i) => s + i.amount, 0);
    for (const tile of tiles) {
      expect(area(tile) / (100 * 100)).toBeCloseTo(tile.item.amount / total, 5);
    }
  });

  it("fills the container exactly, without overlaps or spills", () => {
    const tiles = squarify(items, value);
    const covered = tiles.reduce((s, t) => s + area(t), 0);
    expect(covered).toBeCloseTo(100 * 100, 5);
    for (const t of tiles) {
      expect(t.x).toBeGreaterThanOrEqual(-1e-9);
      expect(t.y).toBeGreaterThanOrEqual(-1e-9);
      expect(t.x + t.w).toBeLessThanOrEqual(100 + 1e-9);
      expect(t.y + t.h).toBeLessThanOrEqual(100 + 1e-9);
    }
  });

  it("puts the largest item first and leaves out empty ones", () => {
    const tiles = squarify([...items, { name: "Nothing", amount: 0 }], value);
    expect(tiles[0].item.name).toBe("Groceries");
    expect(tiles.map((t) => t.item.name)).not.toContain("Nothing");
  });

  it("returns nothing when there is no spending", () => {
    expect(squarify([{ name: "x", amount: 0 }], value)).toEqual([]);
  });
});
