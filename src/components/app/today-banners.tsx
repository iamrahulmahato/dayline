"use client";

import { Art } from "@/components/art";
import { addDays, formatDuration } from "@/lib/time";
import { useActions } from "./actions";
import styles from "./review.module.css";
import { useApp, useDayPlan, useTaskList } from "./store";

/** Shown on Today when tasks are left over from earlier days, or the day is overbooked. */
export function TodayBanners({ onReview }: { onReview: () => void }) {
  const plan = useDayPlan();
  const tasks = useTaskList();
  const actions = useActions();
  const pending = useApp((s) => s.pending);
  const earlier = tasks.filter((t) => t.status === "open" && t.due_on !== null && t.due_on < plan.today).length;
  const over = plan.overMinutes > 0 && plan.overflow.length > 0;
  if (earlier === 0 && !over) return null;
  const busy = plan.overflow.some((t) => (pending[t.id] ?? 0) > 0);

  return (
    <div className={styles.banners}>
      {earlier > 0 ? (
        <div className={`${styles.banner} scope-vivid`} data-tone="rose" role="status">
          <span className={styles.bannerArt}>
            <Art kind="task" size={40} />
          </span>
          <p className={styles.bannerText}>
            <strong>{earlier}</strong>{" "}
            {earlier === 1 ? "task left from an earlier day." : "tasks left from earlier days."}
          </p>
          <button type="button" className={styles.bannerButton} onClick={onReview}>
            {earlier === 1 ? "Sort it out" : "Sort them out"}
          </button>
        </div>
      ) : null}
      {over ? (
        <div className={`${styles.banner} scope-vivid`} data-tone="butter" role="status">
          <span className={styles.bannerArt}>
            <Art kind="clock" size={40} />
          </span>
          <p className={styles.bannerText}>
            Today is over by <strong className="tnum">{formatDuration(plan.overMinutes)}</strong>.
          </p>
          <button
            type="button"
            className={styles.bannerButton}
            disabled={busy}
            onClick={() => actions.moveToDay(plan.overflow.map((t) => t.id), addDays(plan.today, 1), "tomorrow")}
          >
            Move {plan.overflow.length} to tomorrow
          </button>
        </div>
      ) : null}
    </div>
  );
}
