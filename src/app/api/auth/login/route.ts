import { normalizeLoginId } from "@/lib/login-id";
import { fail, isSameOrigin, json, readJson } from "@/lib/server/http";
import { clearLimit, clientKey, overLimit } from "@/lib/server/rate-limit";
import { credentialsSchema } from "@/lib/server/schemas";
import { startSession } from "@/lib/server/session";
import { checkLogin } from "@/lib/server/users";

const WINDOW = 15 * 60_000;

/** Signs in with an ID and password. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail(403, "Cross-site requests aren't allowed.");
  const body = await readJson(request, credentialsSchema);
  if (!body.ok) return fail(422, "Enter your ID and password.");
  const id = normalizeLoginId(body.data.id);
  if (!id || !body.data.password) return fail(422, "Enter your ID and password.");

  // 10 wrong tries per ID, and 30 per address, every 15 minutes.
  const idKey = `login:${id}`;
  const ipKey = `login-ip:${clientKey(request)}`;
  if ((await overLimit(idKey, 10, WINDOW)) || (await overLimit(ipKey, 30, WINDOW))) {
    return fail(429, "Too many tries. Wait 15 minutes, then try again.");
  }

  const user = await checkLogin(id, body.data.password);
  if (!user) return fail(401, "That ID and password don't match.");
  await clearLimit(idKey);
  await startSession(request, user._id);
  return json({ ok: true });
}
