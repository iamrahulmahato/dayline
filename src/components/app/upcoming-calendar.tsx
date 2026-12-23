"use client";

import { m } from "motion/react";
import type { CSSProperties } from "react";
import { SPRING } from "@/lib/motion";
import { addDays, monthName, parseKey, weekdayName } from "@/lib/time";
import { useApp, useStoreApi, useTodayView } from "./store";
import styles from "./upcoming-calendar.module.css";
import { useDayCounts, weekStart } from "./week-strip";

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

/**
 * The next five weeks as a calendar of circles: today in orange, busy days
 * in yellow with their count, days gone by striped. Tap a busy day to jump
 * to its tasks.
 */
export function MonthGrid() {
  const view = useTodayView();
  const { open } = useDayCounts();
  const picked = useApp((s) => s.pickedDay);
  const store = useStoreApi();
  const today = view.today;
  const start = weekStart(today);
  const days = Array.from({ length: 35 }, (_, i) => addDays(start, i));
  const first = parseKey(days[0]);
  const last = parseKey(days[days.length - 1]);
  const label =
    first.month === last.month
      ? monthName(first.month)
      : `${monthName(first.month, true)} – ${monthName(last.month, true)}`;
  const busy = days.filter((k) => k > today && (open.get(k) ?? 0) > 0).length;

  function pick(key: string) {
    store.setState({ pickedDay: key });
    document.getElementById(`up-${key}`)?.scrollIntoView({ block: "start", behavior: "smooth" });
  }

  return (
    <section className={styles.card} aria-label="The next five weeks">
      <div className={styles.head}>
        <div>
          <p className={styles.eyebrow}>Schedule</p>
          <p className={styles.month}>{label}</p>
        </div>
        <p className={styles.count}>
          <span className={styles.countNumber}>{busy}</span> {busy === 1 ? "busy day" : "busy days"}
        </p>
      </div>
      <div className={styles.weekdays} aria-hidden="true">
        {WEEKDAYS.map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </div>
      <div className={styles.grid} role="group" aria-label="Pick a day">
        {days.map((key, i) => {
          const n = key >= today ? (open.get(key) ?? 0) : 0;
          const when = key < today ? "past" : key === today ? "today" : "future";
          const on = picked === key;
          const { day, month } = parseKey(key);
          return (
            <button
              key={key}
              type="button"
              className={styles.day}
              data-when={when}
              data-busy={n > 0 && when === "future" ? "true" : undefined}
              aria-pressed={on}
              style={{ "--i": i } as CSSProperties}
              onClick={() => pick(key)}
            >
              {on ? <m.span layoutId="month-pick" className={styles.pick} transition={SPRING} /> : null}
              {/* Read as "Thursday 24 December, 2 tasks", with the visible number in the middle. */}
              <span className="visually-hidden">{weekdayName(key)} </span>
              <span className={styles.number}>{day}</span>
              <span className="visually-hidden">
                {" "}
                {monthName(month)}
                {n > 0 ? `, ${n} ${n === 1 ? "task" : "tasks"}` : ""}
              </span>
              {day === 1 ? (
                <span className={styles.monthTag} aria-hidden="true">
                  {monthName(month, true)}
                </span>
              ) : null}
              {n > 1 && when === "future" ? (
                <span className={styles.badge} aria-hidden="true">
                  {n}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </section>
  );
}
