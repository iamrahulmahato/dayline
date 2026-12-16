import { z } from "zod";
import { fail, json, readJson, requireUser } from "@/lib/server/http";
import { snoozeSchema } from "@/lib/server/schemas";
import { patchTask, toTask } from "@/lib/server/task-store";

const idSchema = z.uuid();

/** Moves the task to a later time and reminds again exactly then. */
export async function POST(request: Request, ctx: RouteContext<"/api/tasks/[id]/snooze">) {
  const { id } = await ctx.params;
  if (!idSchema.safeParse(id).success) return fail(404, "Task not found.");
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;
  const body = await readJson(request, snoozeSchema);
  if (!body.ok) return body.response;
  const until = new Date(body.data.until);
  try {
    const doc = await patchTask(
      auth.user.id,
      id,
      { due_at: until.toISOString(), due_on: body.data.due_on, remind_at: until },
      { onlyOpen: true },
    );
    if (!doc) return fail(404, "Task not found.");
    return json({ task: toTask(doc) });
  } catch (err) {
    console.error("POST /api/tasks/[id]/snooze", (err as Error).message);
    return fail(500, "Couldn't snooze the task.");
  }
}
