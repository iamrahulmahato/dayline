import { TaskRow } from "@/components/tasks/task-row";
import rowStyles from "@/components/tasks/rows.module.css";
import type { Task } from "@/lib/tasks";

/** A fixed moment so sample rows render the same on the server and in the browser. */
export const SAMPLE_NOW = Date.UTC(2026, 11, 12, 10, 30);
export const SAMPLE_ZONE = "Europe/London";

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

const PREVIEW: Task[] = [
  sampleTask(1, { title: "Call the dentist", due_at: "2026-12-12T11:00:00.000Z", estimate_minutes: 15, priority: "high" }),
  sampleTask(2, {
    title: "Finish the report draft",
    due_at: "2026-12-12T16:00:00.000Z",
    steps: [
      { id: "a", title: "a", done: true },
      { id: "b", title: "b", done: true },
      { id: "c", title: "c", done: false },
    ],
  }),
  sampleTask(3, { title: "Morning run", status: "done", completed_at: "2026-12-12T07:40:00.000Z" }),
];

/** Real app rows with sample data, for pages that show what the app looks like. Not interactive. */
export function SampleRows({ tasks = PREVIEW, label }: { tasks?: Task[]; label?: string }) {
  return (
    <ul className={rowStyles.list} aria-label={label} aria-hidden={label ? undefined : true} inert>
      {tasks.map((task) => (
        <li key={task.id} className={rowStyles.item}>
          <TaskRow
            task={task}
            context={task.status === "done" ? "done" : "today"}
            now={SAMPLE_NOW}
            timeZone={SAMPLE_ZONE}
            animateCheck={false}
          />
        </li>
      ))}
    </ul>
  );
}
