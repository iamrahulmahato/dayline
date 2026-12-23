"use client";

import type { CSSProperties } from "react";
import { addDays, dateKey, monthName, parseKey, weekdayName, weekdayOf, weekdayShort } from "@/lib/time";
import type { Tab } from "./nav";
import { useApp, useStoreApi, useTaskList, useTodayView } from "./store";
import styles from "./week-strip.module.css";

/** Monday of the week that holds `key`. */
export function weekStart(key: string): string {
  return addDays(key, -((weekdayOf(key) + 6) % 7));
}

/** Open tasks per due day and done tasks per completion day. */
export function useDayCounts() {
  const tasks = useTaskList();
  const timeZone = useApp((s) => s.timeZone);
  const open = new Map<string, number>();
  const done = new Map<string, number>();
  for (const t of tasks) {
    if (t.status === "open") {
      if (t.due_on) open.set(t.due_on, (open.get(t.due_on) ?? 0) + 1);
    } else if (t.completed_at) {
      const key = dateKey(Date.parse(t.completed_at), timeZone);
      done.set(key, (done.get(key) ?? 0) + 1);
    }
  }
  return { open, done };
}

/**
 * This week as a row of circles. Today glows orange, days with tasks to do
 * are yellow, past days with something done are green with a check, and
 * empty past days are striped. Tap a past day to see what you did, a later
 * day to see what's coming.
 */
export function WeekStrip({ onShowTab }: { onShowTab: (tab: Tab) => void }) {
  const view = useTodayView();
  const store = useStoreApi();
  const { open, done } = useDayCounts();
  const today = view.today;
  const monday = weekStart(today);
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));

  function pick(key: string) {
    if (key === today) {
      document.getElementById("list")?.scrollIntoView({ block: "start", behavior: "smooth" });
      return;
    }
    onShowTab(key < today ? "done" : "upcoming");
    store.setState({ pickedDay: key });
  }

  return (
    <div className={styles.strip} role="group" aria-label="Days of this week">
      {days.map((key, i) => {
        const when = key < today ? "past" : key === today ? "today" : "future";
        const toDo = when === "today" ? view.open : when === "future" ? (open.get(key) ?? 0) : 0;
        const finished = done.get(key) ?? 0;
        const detail =
          when === "today"
            ? `, ${view.open} left`
            : when === "future"
              ? toDo > 0
                ? `, ${toDo} to do`
                : ""
              : finished > 0
                ? `, ${finished} done`
                : ", nothing done";
        // The name is read from the content: "Monday 21 December, 2 to do". The
        // visible day number is part of it, so voice control can say "21".
        return (
          <button
            key={key}
            type="button"
            className={styles.day}
            data-when={when}
            data-busy={toDo > 0 && when === "future" ? "true" : undefined}
            data-done={finished > 0 && when === "past" ? "true" : undefined}
            aria-current={when === "today" ? "date" : undefined}
            style={{ "--i": i } as CSSProperties}
            onClick={() => pick(key)}
          >
            <span className={styles.weekday}>
              <span aria-hidden="true">{weekdayShort(key).slice(0, 1)}</span>
              <span className="visually-hidden">{weekdayName(key)} </span>
            </span>
            <span className={styles.circle}>
              <span className={styles.number}>{parseKey(key).day}</span>
              <span className="visually-hidden">
                {" "}
                {monthName(parseKey(key).month)}
                {detail}
              </span>
              {when === "past" && finished > 0 ? (
                <svg className={styles.check} viewBox="0 0 16 16" aria-hidden="true">
                  <circle cx="8" cy="8" r="8" />
                  <path d="M4.6 8.3l2.2 2.2 4.6-4.9" />
                </svg>
              ) : null}
            </span>
            <span className={styles.dots} aria-hidden="true">
              {Array.from({ length: Math.min(3, toDo) }, (_, d) => (
                <span key={d} className={styles.dot} />
              ))}
            </span>
          </button>
        );
      })}
    </div>
  );
}
