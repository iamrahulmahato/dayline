"use client";

import { m } from "motion/react";
import { FlameIcon } from "@/components/icons";
import { EASE_OUT } from "@/lib/motion";
import { currentStreak } from "@/lib/stats";
import { formatDuration } from "@/lib/time";
import { RollingNumber } from "./header";
import { useApp, useTodayView, useWeek } from "./store";
import styles from "./week-stats.module.css";

/** The top of the Done tab: this week's count, the streak, focus time, and a chart. */
export function WeekStats() {
  const days = useWeek();
  const stats = useApp((s) => s.stats);
  const view = useTodayView();
  const streak = currentStreak(stats, view.doneToday);
  const doneWeek = days.reduce((n, d) => n + d.done, 0);
  const focusWeek = days.reduce((n, d) => n + d.focusMinutes, 0);
  const max = Math.max(1, ...days.map((d) => d.done));

  return (
    <section className={styles.stats} aria-labelledby="week-heading">
      <h2 id="week-heading" className={styles.heading}>
        This week
      </h2>
      <dl className={styles.numbers}>
        <div>
          <dt className={styles.label}>Done</dt>
          <dd className={styles.big}>
            <RollingNumber value={doneWeek} />
          </dd>
        </div>
        <div>
          <dt className={styles.label}>
            <FlameIcon size={16} />
            Days in a row
          </dt>
          <dd className={styles.big} data-hot={streak >= 3 ? "true" : undefined}>
            {streak}
          </dd>
        </div>
        <div>
          <dt className={styles.label}>Focused</dt>
          <dd className={styles.big}>{focusWeek > 0 ? formatDuration(focusWeek) : "0 min"}</dd>
        </div>
      </dl>
      {streak > 0 && view.doneToday === 0 ? (
        <p className={styles.hint}>Finish one task today to keep the streak going.</p>
      ) : null}
      <ol className={styles.chart} aria-label="Tasks done each day this week">
        {days.map((d, i) => (
          <li key={d.key} className={styles.day} data-today={d.isToday ? "true" : undefined}>
            <span className={styles.count}>{d.done > 0 ? d.done : ""}</span>
            <span className={styles.barTrack}>
              <m.span
                className={styles.bar}
                style={{ height: `${Math.max(d.done > 0 ? 8 : 0, (d.done / max) * 100)}%` }}
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ duration: 0.45, ease: EASE_OUT, delay: 0.05 + i * 0.04 }}
              />
            </span>
            <span className={styles.dayLabel}>{d.isToday ? "Today" : d.label}</span>
            <span className="visually-hidden">
              {d.done} {d.done === 1 ? "task" : "tasks"}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
