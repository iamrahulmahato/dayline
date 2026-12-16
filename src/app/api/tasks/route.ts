import { loadUserData } from "@/lib/server/data";
import { fail, json, readJson, requireUser } from "@/lib/server/http";
import { createTaskSchema } from "@/lib/server/schemas";
import { insertTask, TopTakenError } from "@/lib/server/task-store";

/** The signed-in user's open tasks, recent done tasks, profile, and stats. */
export async function GET(request: Request) {
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;
  try {
    const data = await loadUserData(auth.user, Date.now());
    if (!data) return fail(401, "Sign in again to continue.");
    return json(data);
  } catch (err) {
    console.error("GET /api/tasks", (err as Error).message);
    return fail(500, "Couldn't load your tasks.");
  }
}

export async function POST(request: Request) {
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;
  const body = await readJson(request, createTaskSchema);
  if (!body.ok) return body.response;
  try {
    const { task, created } = await insertTask(auth.user.id, body.data);
    return json({ task }, { status: created ? 201 : 200 });
  } catch (err) {
    if (err instanceof TopTakenError) return fail(409, err.message);
    console.error("POST /api/tasks", (err as Error).message);
    return fail(500, "Couldn't add the task.");
  }
}
