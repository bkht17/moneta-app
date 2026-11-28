/// <reference types="node" />
import { existsSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { CARDS, VIDEOS, tipOfTheDay, visibleCards, wrapIndex } from "./learn";

const publicFile = (url: string) => new URL(`../../public${url}`, import.meta.url);

describe("learning content (A10-P09, P11)", () => {
  it("has 15 cards and 5 videos with unique ids", () => {
    expect(CARDS).toHaveLength(15);
    expect(VIDEOS).toHaveLength(5);
    expect(new Set(CARDS.map((c) => c.id)).size).toBe(15);
    expect(VIDEOS.map((v) => v.episode)).toEqual([1, 2, 3, 4, 5]);
  });

  it("points every card and video at a file that exists", () => {
    for (const c of CARDS) expect(existsSync(publicFile(c.image)), c.image).toBe(true);
    for (const v of VIDEOS) {
      expect(existsSync(publicFile(v.src)), v.src).toBe(true);
      expect(existsSync(publicFile(v.poster)), v.poster).toBe(true);
    }
  });

  it("leaves hidden cards out", () => {
    const hidden = new Set(["fees", "patience"]);
    const visible = visibleCards(CARDS, hidden);
    expect(visible).toHaveLength(13);
    expect(visible.some((c) => hidden.has(c.id))).toBe(false);
  });

  it("keeps the same tip all day and skips hidden ones", () => {
    const day = new Date(2026, 10, 28, 9);
    const evening = new Date(2026, 10, 28, 22);
    const tip = tipOfTheDay(CARDS, new Set(), day);
    expect(tipOfTheDay(CARDS, new Set(), evening)).toEqual(tip);
    expect(tipOfTheDay(CARDS, new Set([tip!.id]), day)?.id).not.toBe(tip!.id);
    expect(tipOfTheDay(CARDS, new Set(CARDS.map((c) => c.id)), day)).toBeNull();
  });

  it("loops the carousel at both ends", () => {
    expect(wrapIndex(0, 15)).toBe(0);
    expect(wrapIndex(15, 15)).toBe(0);
    expect(wrapIndex(-1, 15)).toBe(14);
    expect(wrapIndex(31, 15)).toBe(1);
    expect(wrapIndex(3, 0)).toBe(0);
  });
});
