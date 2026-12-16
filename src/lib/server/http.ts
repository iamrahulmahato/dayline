import "server-only";
import { NextResponse } from "next/server";
import type { z } from "zod";
import { extendSession, readSession, type SessionUser } from "./session";

export function json(data: unknown, init?: ResponseInit): NextResponse {
  const headers = new Headers(init?.headers);
  headers.set("Cache-Control", "private, no-store");
  return NextResponse.json(data, { ...init, headers });
}

export function fail(status: number, message: string): NextResponse {
  return json({ error: message }, { status });
}

/**
 * Rejects cross-site requests. Browsers send Origin on every POST, PATCH,
 * and DELETE; requests without one come from non-browser clients, which
 * can't carry the user's cookies by accident.
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return request.headers.get("sec-fetch-site") !== "cross-site";
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

type Parsed<T> = { ok: true; data: T } | { ok: false; response: NextResponse };

export async function readJson<T>(request: Request, schema: z.ZodType<T>): Promise<Parsed<T>> {
  const type = request.headers.get("content-type") ?? "";
  if (!type.toLowerCase().includes("application/json")) {
    return { ok: false, response: fail(415, "Send JSON.") };
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return { ok: false, response: fail(400, "The request body isn't valid JSON.") };
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return { ok: false, response: fail(422, "Some fields are missing or invalid.") };
  }
  return { ok: true, data: parsed.data };
}

type Authed = { ok: true; user: SessionUser } | { ok: false; response: NextResponse };

/** Same-origin check plus a verified session. Use in every user route. */
export async function requireUser(request: Request): Promise<Authed> {
  if (request.method !== "GET" && !isSameOrigin(request)) {
    return { ok: false, response: fail(403, "Cross-site requests aren't allowed.") };
  }
  const { user } = await readSession();
  if (!user) return { ok: false, response: fail(401, "Sign in again to continue.") };
  await extendSession(request);
  return { ok: true, user };
}

/** Compares secrets without leaking their length or content through timing. */
export async function secretsMatch(given: string, expected: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(given)),
    crypto.subtle.digest("SHA-256", encoder.encode(expected)),
  ]);
  const x = new Uint8Array(a);
  const y = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}
