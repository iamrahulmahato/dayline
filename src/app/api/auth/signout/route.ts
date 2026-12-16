import { fail, isSameOrigin, json } from "@/lib/server/http";
import { endSession } from "@/lib/server/session";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail(403, "Cross-site requests aren't allowed.");
  await endSession();
  return json({ ok: true });
}
