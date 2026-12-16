import { z } from "zod";
import { fail, json, readJson, requireUser } from "@/lib/server/http";
import { updateTaskSchema } from "@/lib/server/schemas";
import { TaskRuleError } from "@/lib/server/task-rules";
import { patchTask, removeTask, toTask, TopTakenError } from "@/lib/server/task-store";

const idSchema = z.uuid();

export async function PATCH(request: Request, ctx: RouteContext<"/api/tasks/[id]">) {
  const { id } = await ctx.params;
  if (!idSchema.safeParse(id).success) return fail(404, "Task not found.");
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;
  const body = await readJson(request, updateTaskSchema);
  if (!body.ok) return body.response;
  try {
    const doc = await patchTask(auth.user.id, id, body.data);
    if (!doc) return fail(404, "Task not found.");
    return json({ task: toTask(doc) });
  } catch (err) {
    if (err instanceof TopTakenError) return fail(409, err.message);
    if (err instanceof TaskRuleError) return fail(422, err.message);
    console.error("PATCH /api/tasks/[id]", (err as Error).message);
    return fail(500, "Couldn't save the change.");
  }
}

export async function DELETE(request: Request, ctx: RouteContext<"/api/tasks/[id]">) {
  const { id } = await ctx.params;
  if (!idSchema.safeParse(id).success) return fail(404, "Task not found.");
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;
  try {
    await removeTask(auth.user.id, id);
    return json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/tasks/[id]", (err as Error).message);
    return fail(500, "Couldn't delete the task.");
  }
}
