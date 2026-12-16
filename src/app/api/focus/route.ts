import { randomUUID } from "node:crypto";
import { fail, json, readJson, requireUser } from "@/lib/server/http";
import { collections } from "@/lib/server/mongo";
import { focusSchema } from "@/lib/server/schemas";

/** Records a finished focus session, for the week's stats. */
export async function POST(request: Request) {
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;
  const body = await readJson(request, focusSchema);
  if (!body.ok) return body.response;
  const started = new Date(body.data.started_at);
  if (started.getTime() > Date.now() + 5 * 60_000) return fail(422, "A session can't start in the future.");
  try {
    const c = await collections();
    // A session can only point at one of the user's own tasks.
    if (body.data.task_id && !(await c.tasks.findOne({ _id: body.data.task_id, user_id: auth.user.id }, { projection: { _id: 1 } }))) {
      return fail(404, "Task not found.");
    }
    await c.focus.insertOne({
      _id: randomUUID(),
      user_id: auth.user.id,
      task_id: body.data.task_id,
      started_at: started,
      minutes: body.data.minutes,
      created_at: new Date(),
    });
    return json({ ok: true }, { status: 201 });
  } catch (err) {
    console.error("POST /api/focus", (err as Error).message);
    return fail(500, "Couldn't save the focus session.");
  }
}
