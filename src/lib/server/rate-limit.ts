import "server-only";
import { createHash } from "node:crypto";
import { collections, duplicateKey } from "./mongo";

/**
 * Counts attempts in MongoDB, so the limit holds across server instances.
 * Expired counters are removed by a TTL index.
 */
export async function overLimit(key: string, limit: number, windowMs: number): Promise<boolean> {
  const c = await collections();
  const now = new Date();
  await c.attempts.deleteOne({ _id: key, expires_at: { $lte: now } });
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const doc = await c.attempts.findOneAndUpdate(
        { _id: key },
        { $inc: { count: 1 }, $setOnInsert: { expires_at: new Date(now.getTime() + windowMs) } },
        { upsert: true, returnDocument: "after" },
      );
      return (doc?.count ?? 0) > limit;
    } catch (err) {
      // Two first attempts at once: the second upsert retries as an update.
      if (!duplicateKey(err)) throw err;
    }
  }
  return true;
}

export async function clearLimit(key: string): Promise<void> {
  const c = await collections();
  await c.attempts.deleteOne({ _id: key });
}

/** The caller's address, hashed: enough to count attempts without storing it. */
export function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || request.headers.get("x-real-ip") || "local";
  return createHash("sha256").update(ip).digest("base64url").slice(0, 22);
}
