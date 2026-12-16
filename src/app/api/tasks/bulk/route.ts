import { fail, json, readJson, requireUser } from "@/lib/server/http";
import { bulkSchema } from "@/lib/server/schemas";
import { TaskRuleError } from "@/lib/server/task-rules";
import { moveTasks, TopTakenError } from "@/lib/server/task-store";

/** Moves several tasks at once. Each move only touches the user's own open tasks. */
export async function POST(request: Request) {
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;
  const body = await readJson(request, bulkSchema);
  if (!body.ok) return body.response;
  const ids = body.data.updates.map((u) => u.id);
  if (new Set(ids).size !== ids.length) return fail(422, "Each task can appear once.");
  try {
    return json({ tasks: await moveTasks(auth.user.id, body.data.updates) });
  } catch (err) {
    if (err instanceof TopTakenError) return fail(409, err.message);
    if (err instanceof TaskRuleError) return fail(422, err.message);
    console.error("POST /api/tasks/bulk", (err as Error).message);
    return fail(500, "Couldn't move the tasks.");
  }
}
