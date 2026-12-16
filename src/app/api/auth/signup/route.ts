import { loginIdProblem, normalizeLoginId, passwordProblem } from "@/lib/login-id";
import { fail, isSameOrigin, json, readJson } from "@/lib/server/http";
import { clientKey, overLimit } from "@/lib/server/rate-limit";
import { credentialsSchema } from "@/lib/server/schemas";
import { startSession } from "@/lib/server/session";
import { createAccount, LoginIdTakenError } from "@/lib/server/users";

/** Creates an account with an ID and password, and signs it in. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail(403, "Cross-site requests aren't allowed.");
  const body = await readJson(request, credentialsSchema);
  if (!body.ok) return fail(422, "Choose an ID and a password.");
  const problem = loginIdProblem(body.data.id) ?? passwordProblem(body.data.password);
  if (problem) return fail(422, problem);

  // 10 new accounts per address per hour.
  if (await overLimit(`signup-ip:${clientKey(request)}`, 10, 60 * 60_000)) {
    return fail(429, "Too many new accounts from here. Try again in an hour.");
  }

  try {
    const user = await createAccount(normalizeLoginId(body.data.id), body.data.password, {
      timezone: body.data.timezone,
    });
    await startSession(request, user._id);
    return json({ ok: true }, { status: 201 });
  } catch (err) {
    if (err instanceof LoginIdTakenError) return fail(409, err.message);
    console.error("POST /api/auth/signup", (err as Error).message);
    return fail(500, "Couldn't create the account. Try again.");
  }
}
