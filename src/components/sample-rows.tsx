import type { Task } from "@/lib/tasks";

/** A fixed moment so sample tasks render the same on the server and in the browser. */
export const SAMPLE_NOW = Date.UTC(2026, 11, 12, 10, 30);
export const SAMPLE_ZONE = "Europe/London";

/** A task with sample data, for pages that show what the app looks like. */
export function sampleTask(id: number, fields: Partial<Task>): Task {
  return {
    id: `00000000-0000-4000-8000-${String(id).padStart(12, "0")}`,
    title: "",
    notes: "",
    status: "open",
    priority: "low",
    due_on: "2026-12-12",
    due_at: null,
    estimate_minutes: null,
    steps: [],
    top_rank: null,
    completed_at: null,
    created_at: "2026-12-12T08:00:00.000Z",
    updated_at: "2026-12-12T08:00:00.000Z",
    ...fields,
  };
}
