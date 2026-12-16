import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { uuid } from "@/lib/uuid";

const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("uuid", () => {
  it("uses crypto.randomUUID when the page has it", () => {
    expect(uuid()).toMatch(V4);
  });

  it("falls back on plain http pages, where randomUUID is missing", () => {
    const real = globalThis.crypto;
    vi.stubGlobal("crypto", { getRandomValues: real.getRandomValues.bind(real) });
    const ids = new Set(Array.from({ length: 200 }, () => uuid()));
    expect(ids.size).toBe(200);
    for (const id of ids) {
      expect(id).toMatch(V4);
      // The API validates ids with zod, so the fallback must pass it too.
      expect(z.uuid().safeParse(id).success).toBe(true);
    }
  });
});
