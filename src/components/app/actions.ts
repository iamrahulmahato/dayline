"use client";

import type { PlanItem } from "@/lib/plan";
import { readStats, type Stats } from "@/lib/stats";
import { nextFreeTopRank, TOP_LIMIT, todayView, type Priority, type Profile, type Task } from "@/lib/tasks";
import { dateKey, formatMoment, zonedParts, zonedTimeToUtc, type DateKey } from "@/lib/time";
import { uuid } from "@/lib/uuid";
import { api, ApiError } from "./api";
import { useStoreApi, type AppStore, type Toast, type ToastAction } from "./store";

/** How long a checked row stays in place before it moves to Done. */
export const COMPLETE_DELAY_MS = 600;
/** How long a snoozed row takes to slide out. */
export const LEAVE_DELAY_MS = 260;

type NewTask = {
  title: string;
  due_on: string | null;
  due_at: string | null;
  estimate_minutes?: number | null;
  priority?: Priority;
};

type ProfilePatch = Partial<
  Pick<
    Profile,
    "display_name" | "timezone" | "remind_lead_minutes" | "day_start_minutes" | "day_end_minutes" | "nag_minutes" | "review_minutes"
  >
>;

type Move = { id: string; due_on: string | null; due_at: string | null; top_rank?: number | null };

export type Actions = ReturnType<typeof createActions>;

function haptic(ms = 10) {
  try {
    navigator.vibrate?.(ms);
  } catch {
    // Not supported (iOS) or blocked.
  }
}

function createActions(store: AppStore) {
  const get = store.getState;
  const set = store.setState;

  // Saves for one task run in order, so "done" then "undo" can't arrive reversed.
  const queues = new Map<string, Promise<unknown>>();
  function enqueue<T>(key: string, run: () => Promise<T>): Promise<T> {
    const previous = queues.get(key) ?? Promise.resolve();
    const next = previous.catch(() => undefined).then(run);
    queues.set(key, next);
    void next
      .catch(() => undefined)
      .finally(() => {
        if (queues.get(key) === next) queues.delete(key);
      });
    return next;
  }

  let toastSeq = 0;
  function toast(message: string, action?: ToastAction, duration = 4000): number {
    const id = ++toastSeq;
    const entry: Toast = { id, message, action, duration };
    // One toast at a time; a new one replaces the last.
    set({ toasts: [entry] });
    return id;
  }
  function dismissToast(id: number) {
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
  }
  function failed(error: unknown, retry: () => void) {
    const offline = error instanceof ApiError && error.status === 0;
    const message = offline ? "You're offline. Nothing was saved." : "Couldn't save the change.";
    toast(message, { label: "Retry", run: retry }, 6000);
  }

  function putTask(task: Task) {
    set((s) => ({ tasks: { ...s.tasks, [task.id]: task } }));
  }
  function dropTask(id: string) {
    set((s) => {
      const tasks = { ...s.tasks };
      delete tasks[id];
      return { tasks };
    });
  }
  function bump(id: string, delta: number) {
    set((s) => {
      const count = (s.pending[id] ?? 0) + delta;
      const pending = { ...s.pending };
      if (count <= 0) delete pending[id];
      else pending[id] = count;
      return { pending };
    });
  }
  function setFlag(key: "completing" | "leaving", id: string, on: boolean) {
    set((s) => {
      const next = { ...s[key] };
      if (on) next[id] = true;
      else delete next[id];
      return { [key]: next } as Pick<typeof s, typeof key>;
    });
  }

  /**
   * Applies `patch` now, then saves it. If the save fails, fields that
   * nothing else has changed since go back to how they were.
   */
  async function save(id: string, patch: Partial<Task>, request: () => Promise<{ task: Task }>, retry: () => void) {
    const before = get().tasks[id];
    if (!before) return false;
    const optimistic: Task = { ...before, ...patch };
    putTask(optimistic);
    bump(id, 1);
    try {
      const { task } = await enqueue(id, request);
      const s = get();
      if ((s.pending[id] ?? 0) <= 1 && !s.completing[id] && s.tasks[id]) putTask(task);
      return true;
    } catch (error) {
      const current = get().tasks[id];
      if (current) {
        const restored = { ...current } as Record<string, unknown>;
        for (const key of Object.keys(patch) as (keyof Task)[]) {
          if (current[key] === optimistic[key]) restored[key] = before[key];
        }
        putTask(restored as Task);
      }
      failed(error, retry);
      return false;
    } finally {
      bump(id, -1);
    }
  }

  function patchTask(id: string, patch: Partial<Task>) {
    return save(id, patch, () => api(`/api/tasks/${id}`, "PATCH", patch), () => void patchTask(id, patch));
  }

  const completeTimers = new Map<string, ReturnType<typeof setTimeout>>();

  function complete(id: string) {
    const task = get().tasks[id];
    if (!task || task.status !== "open" || get().completing[id]) return;
    haptic();
    setFlag("completing", id, true);
    const topRank = task.top_rank;
    bump(id, 1);
    const request = enqueue(id, () => api<{ task: Task }>(`/api/tasks/${id}`, "PATCH", { status: "done" }));

    const timer = setTimeout(() => {
      completeTimers.delete(id);
      const current = get().tasks[id];
      if (!get().completing[id] || !current) return;
      putTask({ ...current, status: "done", completed_at: new Date().toISOString(), top_rank: null });
      setFlag("completing", id, false);
      // The last open task of the day plays the all-clear moment.
      const s = get();
      const view = todayView(Object.values(s.tasks), s.now, s.timeZone);
      if (view.open === 0 && view.total > 0 && Object.keys(s.completing).length === 0) {
        set({ celebrateAt: Date.now() });
        haptic(40);
        toast("All clear for today.", { label: "Undo", run: () => reopen(id, topRank) });
      } else {
        toast("Marked done", { label: "Undo", run: () => reopen(id, topRank) });
      }
    }, COMPLETE_DELAY_MS);
    completeTimers.set(id, timer);

    request
      .then(({ task: saved }) => {
        const s = get();
        if ((s.pending[id] ?? 0) <= 1 && !s.completing[id] && s.tasks[id]?.status === "done") putTask(saved);
      })
      .catch((error) => {
        clearTimeout(completeTimers.get(id));
        completeTimers.delete(id);
        setFlag("completing", id, false);
        const current = get().tasks[id];
        if (current) putTask({ ...current, status: "open", completed_at: null, top_rank: topRank });
        failed(error, () => complete(id));
      })
      .finally(() => bump(id, -1));
  }

  /** Unchecks a row that is still in its 600ms window. */
  function cancelComplete(id: string) {
    const timer = completeTimers.get(id);
    if (!timer) return;
    clearTimeout(timer);
    completeTimers.delete(id);
    setFlag("completing", id, false);
    const task = get().tasks[id];
    void patchTask(id, { status: "open", top_rank: task?.top_rank ?? null });
  }

  function reopen(id: string, topRank: number | null = null) {
    const task = get().tasks[id];
    if (!task) return;
    const rankFree =
      topRank !== null &&
      !Object.values(get().tasks).some((t) => t.id !== id && t.status === "open" && t.top_rank === topRank);
    const patch: Partial<Task> = { status: "open", completed_at: null, top_rank: rankFree ? topRank : null };
    void save(
      id,
      patch,
      () => api(`/api/tasks/${id}`, "PATCH", { status: "open", top_rank: patch.top_rank }),
      () => reopen(id, topRank),
    );
  }

  function toggle(id: string) {
    const s = get();
    const task = s.tasks[id];
    if (!task) return;
    if (s.completing[id]) cancelComplete(id);
    else if (task.status === "open") complete(id);
    else {
      haptic();
      reopen(id);
      toast("Marked not done", { label: "Undo", run: () => complete(id) });
    }
  }

  async function add(input: NewTask) {
    const id = uuid();
    const now = new Date().toISOString();
    const task: Task = {
      id,
      title: input.title.trim(),
      notes: "",
      status: "open",
      priority: input.priority ?? "low",
      due_on: input.due_on,
      due_at: input.due_at,
      estimate_minutes: input.estimate_minutes ?? null,
      steps: [],
      top_rank: null,
      completed_at: null,
      created_at: now,
      updated_at: now,
    };
    await create(task);
  }

  async function create(task: Task) {
    putTask(task);
    bump(task.id, 1);
    try {
      const { task: saved } = await enqueue(task.id, () =>
        api<{ task: Task }>("/api/tasks", "POST", {
          id: task.id,
          title: task.title,
          notes: task.notes,
          priority: task.priority,
          due_on: task.due_on,
          due_at: task.due_at,
          estimate_minutes: task.estimate_minutes,
          steps: task.steps,
          top_rank: task.top_rank,
        }),
      );
      if ((get().pending[task.id] ?? 0) <= 1 && get().tasks[task.id]) putTask(saved);
    } catch (error) {
      dropTask(task.id);
      failed(error, () => void create(task));
    } finally {
      bump(task.id, -1);
    }
  }

  function snooze(id: string, until: number) {
    const task = get().tasks[id];
    if (!task || task.status !== "open") return;
    const timeZone = get().timeZone;
    const iso = new Date(until).toISOString();
    const dueOn = dateKey(until, timeZone);
    const previous = { due_at: task.due_at, due_on: task.due_on };
    setFlag("leaving", id, true);
    setTimeout(() => {
      setFlag("leaving", id, false);
      toast(`Snoozed until ${formatMoment(until, Date.now(), timeZone)}`, {
        label: "Undo",
        run: () => void patchTask(id, previous),
      });
      void save(
        id,
        { due_at: iso, due_on: dueOn },
        () => api(`/api/tasks/${id}/snooze`, "POST", { until: iso, due_on: dueOn }),
        () => snooze(id, until),
      );
    }, LEAVE_DELAY_MS);
  }

  function remove(id: string) {
    const task = get().tasks[id];
    if (!task) return;
    dropTask(id);
    bump(id, 1);
    enqueue(id, () => api(`/api/tasks/${id}`, "DELETE"))
      .then(() => {
        toast("Task deleted", {
          label: "Undo",
          run: () => {
            const rankFree =
              task.top_rank === null ||
              !Object.values(get().tasks).some((t) => t.status === "open" && t.top_rank === task.top_rank);
            void create({ ...task, top_rank: rankFree ? task.top_rank : null });
          },
        });
      })
      .catch((error) => {
        putTask(task);
        failed(error, () => remove(id));
      })
      .finally(() => bump(id, -1));
  }

  function setTopOrder(ids: string[]) {
    const before = Object.values(get().tasks)
      .filter((t) => t.top_rank !== null)
      .map((t) => ({ id: t.id, rank: t.top_rank }));
    set((s) => {
      const tasks = { ...s.tasks };
      for (const t of Object.values(tasks)) {
        const index = ids.indexOf(t.id);
        const rank = index === -1 ? null : index + 1;
        if (t.top_rank !== rank) tasks[t.id] = { ...t, top_rank: rank };
      }
      return { tasks };
    });
    enqueue("top", () => api("/api/top", "PUT", { ids })).catch((error) => {
      set((s) => {
        const tasks = { ...s.tasks };
        for (const t of Object.values(tasks)) {
          const old = before.find((b) => b.id === t.id)?.rank ?? null;
          if (t.top_rank !== old) tasks[t.id] = { ...t, top_rank: old };
        }
        return { tasks };
      });
      failed(error, () => setTopOrder(ids));
    });
  }

  /** Adds to or removes from Top 3. Returns false when Top 3 is full. */
  function toggleTop(id: string): boolean {
    const task = get().tasks[id];
    if (!task || task.status !== "open") return false;
    if (task.top_rank !== null) {
      const ids = Object.values(get().tasks)
        .filter((t) => t.status === "open" && t.top_rank !== null && t.id !== id)
        .sort((a, b) => (a.top_rank ?? 0) - (b.top_rank ?? 0))
        .map((t) => t.id);
      setTopOrder(ids);
      return true;
    }
    const rank = nextFreeTopRank(Object.values(get().tasks));
    if (rank === null) {
      toast(`Top ${TOP_LIMIT} is full. Take one out first.`);
      return false;
    }
    void patchTask(id, { top_rank: rank });
    return true;
  }

  /**
   * Moves several tasks at once, on screen first. If the save fails they go
   * back where they were. Returns a way to undo the move.
   */
  async function moveMany(moves: Move[], message: string | null): Promise<boolean> {
    const before = new Map<string, Task>();
    for (const m of moves) {
      const t = get().tasks[m.id];
      if (t) before.set(m.id, t);
    }
    const valid = moves.filter((m) => before.has(m.id));
    if (valid.length === 0) return false;
    set((s) => {
      const tasks = { ...s.tasks };
      for (const m of valid) {
        const t = tasks[m.id];
        tasks[m.id] = { ...t, due_on: m.due_on, due_at: m.due_at, top_rank: m.top_rank === undefined ? t.top_rank : m.top_rank };
      }
      return { tasks };
    });
    for (const m of valid) bump(m.id, 1);
    const undo = () => {
      // Put Top 3 places back too, unless another task has taken one since.
      const taken = new Set(
        Object.values(get().tasks)
          .filter((t) => t.top_rank !== null && !before.has(t.id))
          .map((t) => t.top_rank),
      );
      void moveMany(
        valid.map((m) => {
          const t = before.get(m.id)!;
          const rank = t.top_rank !== null && !taken.has(t.top_rank) ? t.top_rank : null;
          return { id: m.id, due_on: t.due_on, due_at: t.due_at, top_rank: rank };
        }),
        null,
      );
    };
    if (message) toast(message, { label: "Undo", run: undo });
    try {
      const { tasks } = await enqueue("bulk", () => api<{ tasks: Task[] }>("/api/tasks/bulk", "POST", { updates: valid }));
      const s = get();
      for (const t of tasks) if ((s.pending[t.id] ?? 0) <= 1 && s.tasks[t.id]) putTask(t);
      return true;
    } catch (error) {
      set((s) => {
        const tasks = { ...s.tasks };
        for (const [id, t] of before) if (tasks[id]) tasks[id] = t;
        return { tasks };
      });
      failed(error, () => void moveMany(moves, message));
      return false;
    } finally {
      for (const m of valid) bump(m.id, -1);
    }
  }

  /** "Use this plan": gives each suggested task its slot, which also turns its reminder on. */
  function applyPlan(items: PlanItem[]) {
    const timeZone = get().timeZone;
    const planned = items.filter((i) => i.kind === "planned");
    if (planned.length === 0) return;
    const count = planned.length;
    void moveMany(
      planned.map((i) => ({ id: i.task.id, due_on: dateKey(i.start, timeZone), due_at: new Date(i.start).toISOString() })),
      `Planned ${count} ${count === 1 ? "task" : "tasks"}. Reminders are on.`,
    );
  }

  /** Moves tasks to another day, keeping their time of day. Top 3 places are freed. */
  function moveToDay(ids: string[], day: DateKey, label: string) {
    const timeZone = get().timeZone;
    const moves: Move[] = [];
    for (const id of ids) {
      const t = get().tasks[id];
      if (!t || t.status !== "open") continue;
      let dueAt: string | null = null;
      if (t.due_at) {
        const p = zonedParts(Date.parse(t.due_at), timeZone);
        dueAt = new Date(zonedTimeToUtc(day, p.hour, p.minute, timeZone)).toISOString();
      }
      moves.push({ id, due_on: day, due_at: dueAt, top_rank: null });
    }
    if (moves.length === 0) return;
    void moveMany(moves, `Moved ${moves.length} ${moves.length === 1 ? "task" : "tasks"} to ${label}`);
  }

  /** Saves a finished focus session and adds it to this week's minutes. */
  async function recordFocus(taskId: string | null, startedAt: number, minutes: number) {
    if (minutes < 1) return;
    const day = dateKey(startedAt, get().timeZone);
    const add = (delta: number) =>
      set((s) => ({ stats: { ...s.stats, focus: { ...s.stats.focus, [day]: Math.max(0, (s.stats.focus[day] ?? 0) + delta) } } }));
    add(minutes);
    try {
      await api("/api/focus", "POST", { task_id: taskId, started_at: new Date(startedAt).toISOString(), minutes });
    } catch (error) {
      add(-minutes);
      failed(error, () => void recordFocus(taskId, startedAt, minutes));
    }
  }

  async function updateProfile(patch: ProfilePatch) {
    const before = get().profile;
    set((s) => ({ profile: { ...s.profile, ...patch }, timeZone: patch.timezone ?? s.timeZone }));
    try {
      const { profile } = await enqueue("profile", () => api<{ profile: Profile }>("/api/profile", "PATCH", patch));
      set({ profile });
    } catch (error) {
      set({ profile: before, timeZone: before.timezone });
      failed(error, () => void updateProfile(patch));
    }
  }

  function setProfile(profile: Profile) {
    set({ profile });
  }

  let refreshing: Promise<void> | null = null;

  /** Reloads from the server, keeping rows that are mid-save or mid-animation. */
  function refresh(): Promise<void> {
    if (refreshing) return refreshing;
    refreshing = api<{ tasks: Task[]; profile: Profile; stats: Stats }>("/api/tasks")
      .then(({ tasks, profile, stats }) => {
        set((s) => {
          const busy = (id: string) => (s.pending[id] ?? 0) > 0 || s.completing[id] || s.leaving[id];
          const next: Record<string, Task> = {};
          for (const t of tasks) next[t.id] = busy(t.id) && s.tasks[t.id] ? s.tasks[t.id] : t;
          for (const t of Object.values(s.tasks)) if (!next[t.id] && busy(t.id)) next[t.id] = t;
          return { tasks: next, profile, stats: readStats(stats), syncedAt: Date.now(), now: Date.now() };
        });
      })
      .catch(() => {
        // Stale data stays on screen; the next foreground event tries again.
      })
      .finally(() => {
        refreshing = null;
      });
    return refreshing;
  }

  function tick(now = Date.now()) {
    if (Math.floor(now / 60_000) !== Math.floor(get().now / 60_000)) set({ now });
  }

  function setTimeZone(timeZone: string) {
    set({ timeZone });
  }

  return {
    add,
    toggle,
    complete,
    snooze,
    remove,
    patchTask,
    setTopOrder,
    toggleTop,
    applyPlan,
    moveToDay,
    recordFocus,
    updateProfile,
    setProfile,
    refresh,
    tick,
    setTimeZone,
    toast,
    dismissToast,
    haptic,
  };
}

const cache = new WeakMap<AppStore, Actions>();

export function useActions(): Actions {
  const store = useStoreApi();
  let actions = cache.get(store);
  if (!actions) {
    actions = createActions(store);
    cache.set(store, actions);
  }
  return actions;
}
