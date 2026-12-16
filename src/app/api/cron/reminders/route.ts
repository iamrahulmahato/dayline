import { runReminderCycle } from "@/lib/server/cycle";
import { cronSecret } from "@/lib/server/env";
import { fail, json, secretsMatch } from "@/lib/server/http";

/**
 * Called every minute: by the app itself when it runs on this computer
 * (LOCAL_CRON=1, see src/instrumentation.ts), and by cron-job.org online
 * (SETUP.md). Sends due reminders, their repeats, and the evening check-ins.
 */
export async function POST(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  const given = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!given || !(await secretsMatch(given, cronSecret()))) return fail(401, "Unauthorized.");
  try {
    return json(await runReminderCycle());
  } catch (err) {
    console.error("cron: run failed", (err as Error).message);
    return fail(500, "Couldn't send reminders.");
  }
}
