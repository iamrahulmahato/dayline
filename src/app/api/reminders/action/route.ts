import { verifyActionToken } from "@/lib/server/action-token";
import { fail, isSameOrigin, json, readJson } from "@/lib/server/http";
import { reminderActionSchema } from "@/lib/server/schemas";
import { completeForUser, snoozeHourForUser } from "@/lib/server/task-store";

/** Done and Snooze 1h buttons on a phone notification, posted by the service worker. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail(403, "Cross-site requests aren't allowed.");
  const body = await readJson(request, reminderActionSchema);
  if (!body.ok) return body.response;
  const claims = await verifyActionToken(body.data.token);
  if (!claims) return fail(401, "This reminder has expired. Open the app to update the task.");
  try {
    if (body.data.action === "done") {
      const task = await completeForUser(claims.userId, claims.taskId);
      return task ? json({ ok: true, title: task.title }) : fail(404, "Task not found.");
    }
    const task = await snoozeHourForUser(claims.userId, claims.taskId);
    return task ? json({ ok: true, title: task.title, until: task.until }) : fail(404, "Task not found.");
  } catch (err) {
    console.error("reminder action failed", (err as Error).message);
    return fail(500, "Couldn't update the task.");
  }
}
