import { describe, expect, it } from "vitest";
import { loginIdProblem, normalizeLoginId, passwordProblem } from "@/lib/login-id";
import { hashPassword, verifyPassword } from "@/lib/server/passwords";

describe("sign-in IDs", () => {
  it("ignores case and outer spaces", () => {
    expect(normalizeLoginId("  Rahul_S ")).toBe("rahul_s");
  });

  it("accepts letters, numbers, dots, dashes, and underscores", () => {
    expect(loginIdProblem("rahul.s-2026_x")).toBeNull();
    expect(loginIdProblem("demo")).toBeNull();
  });

  it("explains what's wrong with an ID", () => {
    expect(loginIdProblem("ab")).toMatch(/at least 3/);
    expect(loginIdProblem("a".repeat(31))).toMatch(/up to 30/);
    expect(loginIdProblem("rahul@gmail.com")).toMatch(/letters, numbers/);
    expect(loginIdProblem("_rahul")).toMatch(/start with a letter or number/);
    expect(loginIdProblem("my name")).toMatch(/letters, numbers/);
  });

  it("asks for passwords of 8 characters or more", () => {
    expect(passwordProblem("1234567")).toMatch(/at least 8/);
    expect(passwordProblem("12345678")).toBeNull();
    expect(passwordProblem("x".repeat(129))).toMatch(/up to 128/);
  });
});

describe("passwords", () => {
  it("stores a salted scrypt hash, never the password", async () => {
    const a = await hashPassword("correct horse battery");
    const b = await hashPassword("correct horse battery");
    expect(a).toMatch(/^scrypt\$32768\$8\$3\$[\w-]+\$[\w-]+$/);
    expect(a).not.toContain("correct");
    expect(a).not.toBe(b);
  });

  it("checks a password against its hash", async () => {
    const stored = await hashPassword("correct horse battery");
    expect(await verifyPassword("correct horse battery", stored)).toBe(true);
    expect(await verifyPassword("correct horse batterY", stored)).toBe(false);
    expect(await verifyPassword("", stored)).toBe(false);
  });

  it("rejects stored values it doesn't understand", async () => {
    expect(await verifyPassword("anything", "!")).toBe(false);
    expect(await verifyPassword("anything", "bcrypt$10$abc")).toBe(false);
  });
});
