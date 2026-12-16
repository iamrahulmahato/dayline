import {
  dateKey,
  formatDayHeading,
  formatDuration,
  formatShortDay,
  formatTime,
  TIME,
  zonedTimeToUtc,
  type DateKey,
} from "./time";

export type Priority = "high" | "medium" | "low";
export type TaskStatus = "open" | "done";

export type Step = {
  id: string;
  title: string;
  done: boolean;
};

export type Task = {
  id: string;
  title: string;
  notes: string;
  status: TaskStatus;
  priority: Priority;
  /** Calendar day in the user's time zone. */
  due_on: DateKey | null;
  /** Exact time (ISO string), only when the task has a time. */
  due_at: string | null;
  estimate_minutes: number | null;
  steps: Step[];
  top_rank: number | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type Profile = {
  id: string;
  /** The ID the user signs in with. */
  login_id: string;
  display_name: string;
  timezone: string;
  remind_lead_minutes: number;
  /** The day the timeline plans into, in minutes after midnight. */
  day_start_minutes: number;
  day_end_minutes: number;
  /** Minutes between repeat reminders; 0 is off. */
  nag_minutes: number;
  /** When the evening check-in goes out; null is off. */
  review_minutes: number | null;
  telegram_connected: boolean;
  telegram_username: string | null;
};

export const TOP_LIMIT = 3;
export const DONE_WINDOW_DAYS = 14;

const PRIORITY_ORDER: Record<Priority, number> = { high: 0, medium: 1, low: 2 };

function byPriorityThenCreated(a: Task, b: Task): number {
  return (
    PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] ||
    a.created_at.localeCompare(b.created_at) ||
    a.id.localeCompare(b.id)
  );
}

/** When a task is due, as an instant. Untimed tasks count from the start of their day. */
function dueInstant(task: Task, timeZone: string): number {
  if (task.due_at) return Date.parse(task.due_at);
  if (task.due_on) return zonedTimeToUtc(task.due_on, 0, 0, timeZone);
  return Number.POSITIVE_INFINITY;
}

export function isOverdue(task: Task, now: number, today: DateKey): boolean {
  if (task.status !== "open") return false;
  if (task.due_at) return Date.parse(task.due_at) < now;
  return task.due_on !== null && task.due_on < today;
}

/** Due within the next hour. */
export function isDueSoon(task: Task, now: number): boolean {
  if (task.status !== "open" || !task.due_at) return false;
  const due = Date.parse(task.due_at);
  return due >= now && due - now <= TIME.HOUR;
}

export function compareToday(now: number, today: DateKey, timeZone: string) {
  return (a: Task, b: Task): number => {
    const aOver = isOverdue(a, now, today);
    const bOver = isOverdue(b, now, today);
    if (aOver !== bOver) return aOver ? -1 : 1;
    const aTimed = a.due_at !== null;
    const bTimed = b.due_at !== null;
    if (aOver && bOver) {
      return dueInstant(a, timeZone) - dueInstant(b, timeZone) || byPriorityThenCreated(a, b);
    }
    if (aTimed !== bTimed) return aTimed ? -1 : 1;
    if (aTimed && bTimed) {
      return Date.parse(a.due_at!) - Date.parse(b.due_at!) || byPriorityThenCreated(a, b);
    }
    return byPriorityThenCreated(a, b);
  };
}

export type TodayView = {
  today: DateKey;
  top: Task[];
  rest: Task[];
  doneToday: number;
  total: number;
  open: number;
};

export function todayView(tasks: Task[], now: number, timeZone: string): TodayView {
  const today = dateKey(now, timeZone);
  const top: Task[] = [];
  const rest: Task[] = [];
  let doneToday = 0;
  for (const t of tasks) {
    if (t.status === "done") {
      if (t.completed_at && dateKey(Date.parse(t.completed_at), timeZone) === today) doneToday++;
      continue;
    }
    if (t.top_rank !== null) top.push(t);
    else if (t.due_on !== null && t.due_on <= today) rest.push(t);
  }
  top.sort((a, b) => (a.top_rank ?? 0) - (b.top_rank ?? 0));
  rest.sort(compareToday(now, today, timeZone));
  const open = top.length + rest.length;
  return { today, top, rest, doneToday, total: doneToday + open, open };
}

export type TaskGroup = {
  key: string;
  label: string;
  tasks: Task[];
};

export function upcomingGroups(tasks: Task[], now: number, timeZone: string): TaskGroup[] {
  const today = dateKey(now, timeZone);
  const byDay = new Map<DateKey, Task[]>();
  const undated: Task[] = [];
  for (const t of tasks) {
    if (t.status !== "open" || t.top_rank !== null) continue;
    if (t.due_on === null) undated.push(t);
    else if (t.due_on > today) {
      const list = byDay.get(t.due_on);
      if (list) list.push(t);
      else byDay.set(t.due_on, [t]);
    }
  }
  const groups: TaskGroup[] = [...byDay.keys()].sort().map((key) => ({
    key,
    label: formatDayHeading(key, today),
    tasks: byDay.get(key)!.sort((a, b) => {
      const aTimed = a.due_at !== null;
      const bTimed = b.due_at !== null;
      if (aTimed !== bTimed) return aTimed ? -1 : 1;
      if (aTimed && bTimed) return Date.parse(a.due_at!) - Date.parse(b.due_at!) || byPriorityThenCreated(a, b);
      return byPriorityThenCreated(a, b);
    }),
  }));
  if (undated.length > 0) {
    groups.push({ key: "no-date", label: "No date", tasks: undated.sort(byPriorityThenCreated) });
  }
  return groups;
}

export function doneGroups(tasks: Task[], now: number, timeZone: string): TaskGroup[] {
  const today = dateKey(now, timeZone);
  const done = tasks
    .filter((t) => t.status === "done" && t.completed_at)
    .sort((a, b) => b.completed_at!.localeCompare(a.completed_at!));
  const groups: TaskGroup[] = [];
  for (const t of done) {
    const key = dateKey(Date.parse(t.completed_at!), timeZone);
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.tasks.push(t);
    else groups.push({ key, label: formatDayHeading(key, today), tasks: [t] });
  }
  return groups;
}

export function countUpcoming(groups: TaskGroup[]): number {
  return groups.reduce((n, g) => n + g.tasks.length, 0);
}

export function countDoneSince(tasks: Task[], since: number): number {
  let n = 0;
  for (const t of tasks) {
    if (t.status === "done" && t.completed_at && Date.parse(t.completed_at) >= since) n++;
  }
  return n;
}

export type MetaPart = {
  text: string;
  tone: "plain" | "due" | "overdue";
};

export type ListContext = "today" | "upcoming" | "done";

/** The row's meta line: due time, estimate, steps. */
export function taskMeta(
  task: Task,
  context: ListContext,
  now: number,
  timeZone: string,
): MetaPart[] {
  const today = dateKey(now, timeZone);
  const parts: MetaPart[] = [];
  if (context === "done" && task.completed_at) {
    parts.push({ text: `Done ${formatTime(Date.parse(task.completed_at), timeZone)}`, tone: "plain" });
  } else if (task.status === "open") {
    if (task.due_at) {
      const due = Date.parse(task.due_at);
      const day = dateKey(due, timeZone);
      if (due < now) {
        const when = day === today ? formatTime(due, timeZone) : formatShortDay(day, today);
        parts.push({ text: `Overdue · ${when}`, tone: "overdue" });
      } else if (context === "today" && day !== today) {
        parts.push({ text: `Due ${formatShortDay(day, today)} ${formatTime(due, timeZone)}`, tone: "plain" });
      } else {
        parts.push({ text: `Due ${formatTime(due, timeZone)}`, tone: isDueSoon(task, now) ? "due" : "plain" });
      }
    } else if (task.due_on && task.due_on < today) {
      parts.push({ text: `Overdue · ${formatShortDay(task.due_on, today)}`, tone: "overdue" });
    } else if (context === "today" && task.due_on && task.due_on > today) {
      parts.push({ text: `Due ${formatShortDay(task.due_on, today)}`, tone: "plain" });
    }
  }
  if (task.estimate_minutes) parts.push({ text: formatDuration(task.estimate_minutes), tone: "plain" });
  if (task.steps.length > 0) {
    const done = task.steps.filter((s) => s.done).length;
    parts.push({ text: `${done}/${task.steps.length} steps`, tone: "plain" });
  }
  return parts;
}

/** Initials for the settings button: from the name, else the sign-in ID. */
export function initialsFor(profile: Pick<Profile, "display_name" | "login_id">): string {
  const name = profile.display_name.trim();
  if (name) {
    const words = name.split(/\s+/).filter(Boolean);
    const letters = words.length > 1 ? words[0][0] + words[words.length - 1][0] : words[0].slice(0, 2);
    return letters.toUpperCase();
  }
  const id = profile.login_id;
  const pieces = id.split(/[._-]+/).filter(Boolean);
  const letters = pieces.length > 1 ? pieces[0][0] + pieces[1][0] : id.slice(0, 2);
  return (letters || "?").toUpperCase();
}

export function nextFreeTopRank(tasks: Task[]): number | null {
  const used = new Set(tasks.filter((t) => t.status === "open" && t.top_rank !== null).map((t) => t.top_rank));
  for (let r = 1; r <= TOP_LIMIT; r++) if (!used.has(r)) return r;
  return null;
}
