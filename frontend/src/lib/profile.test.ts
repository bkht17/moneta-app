import { describe, expect, it } from "vitest";

import { cleanName, emailError, nameError, newPasswordError } from "./profile";

describe("profile form checks", () => {
  it("accepts names of 1 to 150 characters", () => {
    expect(nameError("A")).toBeNull();
    expect(nameError("x".repeat(150))).toBeNull();
    expect(nameError("   ")).toBe("Enter your name.");
    expect(nameError("x".repeat(151))).toMatch(/under 151/);
    expect(cleanName("  Demo   Student ")).toBe("Demo Student");
  });

  it("checks the new email", () => {
    expect(emailError("new@example.test")).toBeNull();
    expect(emailError("not-an-email")).toMatch(/valid email/);
    expect(emailError("Me@Example.test", "me@example.test")).toMatch(/already/);
  });

  it("checks the new password", () => {
    expect(newPasswordError("old-pass-1", "short", "short")).toMatch(/at least 8/);
    expect(newPasswordError("old-pass-1", "old-pass-1", "old-pass-1")).toMatch(/different/);
    expect(newPasswordError("old-pass-1", "new-pass-22", "new-pass-23")).toMatch(/match/);
    expect(newPasswordError("old-pass-1", "new-pass-22", "new-pass-22")).toBeNull();
  });
});
