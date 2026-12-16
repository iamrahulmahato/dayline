import "server-only";
import { actionSecret } from "./env";

/**
 * Signed tokens for the Done and Snooze 1h buttons on a phone notification.
 * The service worker posts the token back without a session cookie, so the
 * token itself names the task and the user, and expires after a week.
 */

const encoder = new TextEncoder();
const WEEK_SECONDS = 7 * 24 * 60 * 60;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ActionClaims = { taskId: string; userId: string };

let cachedKey: { secret: string; key: CryptoKey } | null = null;

async function hmacKey(): Promise<CryptoKey> {
  const secret = actionSecret();
  if (cachedKey?.secret === secret) return cachedKey.key;
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ]);
  cachedKey = { secret, key };
  return key;
}

export async function signActionToken(
  claims: ActionClaims,
  nowSeconds = Math.floor(Date.now() / 1000),
): Promise<string> {
  const payload = Buffer.from(
    JSON.stringify({ t: claims.taskId, u: claims.userId, e: nowSeconds + WEEK_SECONDS }),
  ).toString("base64url");
  const signature = await crypto.subtle.sign("HMAC", await hmacKey(), encoder.encode(payload));
  return `${payload}.${Buffer.from(signature).toString("base64url")}`;
}

export async function verifyActionToken(
  token: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): Promise<ActionClaims | null> {
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra !== undefined) return null;
  const valid = await crypto.subtle.verify(
    "HMAC",
    await hmacKey(),
    Buffer.from(signature, "base64url"),
    encoder.encode(payload),
  );
  if (!valid) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Record<string, unknown>;
    if (typeof data.t !== "string" || typeof data.u !== "string" || typeof data.e !== "number") return null;
    if (!UUID.test(data.t) || !UUID.test(data.u) || data.e < nowSeconds) return null;
    return { taskId: data.t, userId: data.u };
  } catch {
    return null;
  }
}
