import { fail, json, readJson, requireUser } from "@/lib/server/http";
import { topThreeSchema } from "@/lib/server/schemas";
import { setTopThree } from "@/lib/server/task-store";

/** Replaces the Top 3 with these task ids, in order. */
export async function PUT(request: Request) {
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;
  const body = await readJson(request, topThreeSchema);
  if (!body.ok) return body.response;
  if (new Set(body.data.ids).size !== body.data.ids.length) return fail(422, "Each task can appear once.");
  try {
    await setTopThree(auth.user.id, body.data.ids);
    return json({ ok: true });
  } catch (err) {
    console.error("PUT /api/top", (err as Error).message);
    return fail(500, "Couldn't save the order.");
  }
}
