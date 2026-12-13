import { beforeEach, describe, expect, it, vi } from "vitest";

import { captureSignupSource, cleanSource, clearSignupSource, signupSource } from "./signupSource";

describe("sign-up source", () => {
  // Tests run in Node, which has no localStorage: a Map stands in for it.
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    });
  });

  it("keeps the first tag from the link", () => {
    captureSignupSource("?src=kbtu-chat");
    captureSignupSource("?src=other-chat");
    expect(signupSource()).toBe("kbtu-chat");
  });

  it("accepts utm_source and cleans the value", () => {
    captureSignupSource("?utm_source=Telegram%20Friends!");
    expect(signupSource()).toBe("telegram-friends");
  });

  it("keeps nothing without a tag and starts clean after sign-up", () => {
    captureSignupSource("?page=2");
    expect(signupSource()).toBe("");
    captureSignupSource("?src=course");
    clearSignupSource();
    expect(signupSource()).toBe("");
  });

  it("limits the tag to 40 characters", () => {
    expect(cleanSource("a".repeat(60))).toHaveLength(40);
    expect(cleanSource("!!!")).toBe("");
  });
});
