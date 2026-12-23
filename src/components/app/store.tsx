"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { createStore, useStore, type StoreApi } from "zustand";
import { planDay } from "@/lib/plan";
import { lastSevenDays, type Stats } from "@/lib/stats";
import {
  countDoneSince,
  doneGroups,
  todayView,
  upcomingGroups,
  type Profile,
  type Task,
} from "@/lib/tasks";
import { addDays, dateKey, zonedTimeToUtc } from "@/lib/time";

export type ToastAction = { label: string; run: () => void };

export type Toast = {
  id: number;
  message: string;
  action?: ToastAction;
  duration: number;
};

export type InitialData = {
  profile: Profile;
  tasks: Task[];
  stats: Stats;
  now: number;
  vapidKey: string | null;
  telegramEnabled: boolean;
};

export type AppState = {
  tasks: Record<string, Task>;
  profile: Profile;
  stats: Stats;
  timeZone: string;
  now: number;
  /** Checked and striking through, not yet moved to Done. */
  completing: Record<string, true>;
  /** Sliding out after a snooze. */
  leaving: Record<string, true>;
  /** Saves in flight per task. */
  pending: Record<string, number>;
  toasts: Toast[];
  syncedAt: number;
  vapidKey: string | null;
  telegramEnabled: boolean;
  /** When the last task of the day was finished; plays the all-clear moment. */
  celebrateAt: number;
  /** A day picked in a calendar: Done shows it, Upcoming scrolls to it. */
  pickedDay: string | null;
};

export type AppStore = StoreApi<AppState>;

export function createAppStore(initial: InitialData): AppStore {
  return createStore<AppState>(() => ({
    tasks: Object.fromEntries(initial.tasks.map((t) => [t.id, t])),
    profile: initial.profile,
    stats: initial.stats,
    timeZone: initial.profile.timezone,
    now: initial.now,
    completing: {},
    leaving: {},
    pending: {},
    toasts: [],
    syncedAt: initial.now,
    vapidKey: initial.vapidKey,
    telegramEnabled: initial.telegramEnabled,
    celebrateAt: 0,
    pickedDay: null,
  }));
}

const StoreContext = createContext<AppStore | null>(null);

export function StoreProvider({ store, children }: { store: AppStore; children: ReactNode }) {
  return <StoreContext value={store}>{children}</StoreContext>;
}

export function useStoreApi(): AppStore {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useStoreApi must be used inside StoreProvider");
  return store;
}

export function useApp<T>(selector: (state: AppState) => T): T {
  return useStore(useStoreApi(), selector);
}

export function useTaskList(): Task[] {
  const tasks = useApp((s) => s.tasks);
  return useMemo(() => Object.values(tasks), [tasks]);
}

export function useTodayView() {
  const tasks = useTaskList();
  const now = useApp((s) => s.now);
  const timeZone = useApp((s) => s.timeZone);
  return useMemo(() => todayView(tasks, now, timeZone), [tasks, now, timeZone]);
}

export function useDayPlan() {
  const tasks = useTaskList();
  const now = useApp((s) => s.now);
  const timeZone = useApp((s) => s.timeZone);
  const startMinutes = useApp((s) => s.profile.day_start_minutes);
  const endMinutes = useApp((s) => s.profile.day_end_minutes);
  return useMemo(
    () => planDay(tasks, now, timeZone, { startMinutes, endMinutes }),
    [tasks, now, timeZone, startMinutes, endMinutes],
  );
}

export function useWeek() {
  const tasks = useTaskList();
  const stats = useApp((s) => s.stats);
  const now = useApp((s) => s.now);
  const timeZone = useApp((s) => s.timeZone);
  return useMemo(() => lastSevenDays(tasks, stats, now, timeZone), [tasks, stats, now, timeZone]);
}

export function useUpcomingGroups() {
  const tasks = useTaskList();
  const now = useApp((s) => s.now);
  const timeZone = useApp((s) => s.timeZone);
  return useMemo(() => upcomingGroups(tasks, now, timeZone), [tasks, now, timeZone]);
}

export function useDoneGroups() {
  const tasks = useTaskList();
  const now = useApp((s) => s.now);
  const timeZone = useApp((s) => s.timeZone);
  return useMemo(() => doneGroups(tasks, now, timeZone), [tasks, now, timeZone]);
}

export function useDoneThisWeek(): number {
  const tasks = useTaskList();
  const now = useApp((s) => s.now);
  const timeZone = useApp((s) => s.timeZone);
  return useMemo(() => {
    const weekAgo = zonedTimeToUtc(addDays(dateKey(now, timeZone), -6), 0, 0, timeZone);
    return countDoneSince(tasks, weekAgo);
  }, [tasks, now, timeZone]);
}
