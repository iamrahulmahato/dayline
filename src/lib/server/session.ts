import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { SESSION_COOKIE } from "@/lib/session-cookie";
import { collections } from "./mongo";

/**
 * Sessions: a random token in an HttpOnly cookie, stored in MongoDB only as
 * its SHA-256 hash. They last 30 days, and are extended when less than half
 * of that is left.
 */

export type SessionUser = { id: string; login_id: string };

const SESSION_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("base64url");
}

/** Cookies are Secure on https, so they still work on http://localhost and a phone on the same Wi-Fi. */
function isHttps(request: Request): boolean {
  const forwarded = request.headers.get("x-forwarded-proto");
  if (forwarded) return forwarded.split(",")[0].trim() === "https";
  return new URL(request.url).protocol === "https:";
}

async function setCookie(token: string, expires: Date, secure: boolean) {
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    expires,
  });
}

/** Signs the user in on this browser. Call from a route handler. */
export async function startSession(request: Request, userId: string): Promise<void> {
  const c = await collections();
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_DAYS * DAY_MS);
  await c.sessions.insertOne({ _id: hashToken(token), user_id: userId, created_at: now, expires_at: expires });
  await setCookie(token, expires, isHttps(request));
}

type Found = { user: SessionUser; sessionId: string; expires: Date; token: string };

const findSession = cache(async (): Promise<Found | null> => {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const c = await collections();
  const sessionId = hashToken(token);
  const session = await c.sessions.findOne({ _id: sessionId, expires_at: { $gt: new Date() } });
  if (!session) return null;
  const user = await c.users.findOne({ _id: session.user_id }, { projection: { login_id: 1 } });
  if (!user) return null;
  return { user: { id: user._id, login_id: user.login_id }, sessionId, expires: session.expires_at, token };
});

/** The signed-in user, or null. Checked once per request. */
export async function readSession(): Promise<{ user: SessionUser | null }> {
  const found = await findSession();
  return { user: found?.user ?? null };
}

/** Pushes the expiry out again for an active user. Route handlers only (pages can't set cookies). */
export async function extendSession(request: Request): Promise<void> {
  const found = await findSession();
  if (!found || found.expires.getTime() - Date.now() > (SESSION_DAYS / 2) * DAY_MS) return;
  const c = await collections();
  const expires = new Date(Date.now() + SESSION_DAYS * DAY_MS);
  await c.sessions.updateOne({ _id: found.sessionId }, { $set: { expires_at: expires } });
  await setCookie(found.token, expires, isHttps(request));
}

/** Signs out this browser. */
export async function endSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    const c = await collections();
    await c.sessions.deleteOne({ _id: hashToken(token) });
  }
  store.delete(SESSION_COOKIE);
}
