import "server-only";
import type { Stats } from "@/lib/stats";
import type { Profile, Task } from "@/lib/tasks";
import type { SessionUser } from "./session";
import { listTasks } from "./task-store";
import { loadProfile, loadStats } from "./users";

/** Everything the app needs on load: profile, tasks, and the week's stats. */
export async function loadUserData(
  user: SessionUser,
  now: number,
): Promise<{ profile: Profile; tasks: Task[]; stats: Stats } | null> {
  // Stats need the profile's time zone; the task list doesn't wait for either.
  const profileAndStats = loadProfile(user.id).then(async (profile) =>
    profile ? { profile, stats: await loadStats(user.id, profile.timezone, now) } : null,
  );
  const [loaded, tasks] = await Promise.all([profileAndStats, listTasks(user.id, now)]);
  return loaded ? { ...loaded, tasks } : null;
}
