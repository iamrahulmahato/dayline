"use client";

import { AnimatePresence, m } from "motion/react";
import { Art, type ArtKind } from "@/components/art";
import { FlameIcon, TimerIcon } from "@/components/icons";
import { OwnPresence } from "@/components/own-presence";
import { CATEGORY_LABEL, CATEGORY_TONE, categoryFor, type Category } from "@/lib/category";
import { SPRING } from "@/lib/motion";
import { currentStreak, type WeekDay } from "@/lib/stats";
import type { Task } from "@/lib/tasks";
import { formatDayHeading, formatDuration } from "@/lib/time";
import { RollingNumber } from "./header";
import { useApp, useTodayView } from "./store";
import styles from "./week-stats.module.css";

/** The picture for a day: what you did most, a trophy for a big day, the moon for a rest day. */
function artFor(tasks: Task[], isToday: boolean): ArtKind {
  if (tasks.length >= 5) return "trophy";
  if (tasks.length === 0) return isToday ? "target" : "moon";
  const counts = new Map<Category, number>();
  for (const t of tasks) {
    const c = categoryFor(t.title);
    counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
}

/**
 * The top of the Done tab: the week as tall bars. Tap a day and its bar
 * lights up, the number rolls to that day's count, the picture swaps, and
 * the list below shows what you finished.
 */
export function WeekStats({
  days,
  doneByDay,
  selected,
  onSelect,
}: {
  days: WeekDay[];
  doneByDay: Record<string, Task[]>;
  selected: string;
  onSelect: (key: string) => void;
}) {
  const stats = useApp((s) => s.stats);
  const view = useTodayView();
  const streak = currentStreak(stats, view.doneToday);
  const day = days.find((d) => d.key === selected) ?? days[days.length - 1];
  const doneWeek = days.reduce((n, d) => n + d.done, 0);
  const focusWeek = days.reduce((n, d) => n + d.focusMinutes, 0);
  const max = Math.max(1, ...days.map((d) => d.done));
  const tasks = doneByDay[day.key] ?? [];
  const art = artFor(tasks, day.isToday);
  const share = doneWeek === 0 ? 0 : Math.round((day.done / doneWeek) * 100);
  const label = formatDayHeading(day.key, view.today);

  return (
    <>
      <section className={styles.card} data-tone="sky" aria-labelledby="week-heading">
        <div className={styles.top}>
          <div className={styles.text}>
            <h2 id="week-heading" className={styles.eyebrow}>
              This week
            </h2>
            <p className={styles.day}>{label}</p>
            <p className={styles.count}>
              <RollingNumber value={day.done} />
              <span className={styles.unit}>done</span>
            </p>
            <p className={styles.sub}>
              {day.focusMinutes > 0 ? `${formatDuration(day.focusMinutes)} focused` : "No focus time"} · {share}% of the
              week
            </p>
          </div>
          <div className={styles.art} aria-hidden="true">
            <AnimatePresence mode="popLayout" initial={false}>
              <m.div
                key={`${day.key}-${art}`}
                initial={{ scale: 0.3, rotate: -18, y: 12, opacity: 0 }}
                animate={{
                  scale: 1,
                  rotate: 0,
                  y: 0,
                  opacity: 1,
                  transition: { type: "spring", visualDuration: 0.45, bounce: 0.4 },
                }}
                exit={{ scale: 0.5, rotate: 12, opacity: 0, transition: { duration: 0.14 } }}
              >
                <OwnPresence>
                  <span className={styles.bob}>
                    <Art kind={art} size={84} />
                  </span>
                </OwnPresence>
              </m.div>
            </AnimatePresence>
          </div>
        </div>
        <div className={styles.chart} role="group" aria-label="Pick a day">
          {days.map((d, i) => {
            const on = d.key === day.key;
            const level = d.done === 0 ? "none" : d.done >= max * 0.6 ? "high" : "low";
            return (
              <button
                key={d.key}
                type="button"
                className={styles.col}
                aria-pressed={on}
                aria-label={`${formatDayHeading(d.key, view.today)}, ${d.done} done`}
                onClick={() => onSelect(d.key)}
              >
                {on ? <m.span layoutId="week-column" className={styles.colPill} transition={SPRING} /> : null}
                <span className={styles.barSlot}>
                  <m.span
                    className={styles.bar}
                    data-level={level}
                    style={{ height: d.done === 0 ? "8px" : `${Math.max(18, (d.done / max) * 100)}%` }}
                    initial={{ scaleY: 0 }}
                    animate={{ scaleY: 1 }}
                    transition={{ type: "spring", visualDuration: 0.55, bounce: 0.3, delay: 0.05 + i * 0.05 }}
                  />
                </span>
                <span className={styles.weekday}>{d.label.slice(0, 1)}</span>
                <span className={styles.date} data-on={on ? "true" : undefined}>
                  {Number(d.key.slice(8))}
                </span>
              </button>
            );
          })}
        </div>
      </section>
      <div className={styles.facts}>
        <span className={styles.fact}>
          <FlameIcon size={18} />
          <span>
            <strong className="tnum">{streak}</strong> {streak === 1 ? "day" : "days"} in a row
          </span>
        </span>
        <span className={styles.fact}>
          <TimerIcon size={18} />
          <span>
            <strong className="tnum">{formatDuration(focusWeek) || "0 min"}</strong> focused
          </span>
        </span>
      </div>
    </>
  );
}

/** What the week's done tasks were about, as chips with their pictures. */
export function BiggerPicture({ tasks }: { tasks: Task[] }) {
  const counts = new Map<Category, number>();
  for (const t of tasks) {
    const c = categoryFor(t.title);
    counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  const rows = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  if (rows.length === 0) return null;
  return (
    <section aria-labelledby="picture-heading" className={styles.picture}>
      <div className={styles.pictureHead}>
        <h2 id="picture-heading" className={styles.sectionTitle}>
          The bigger picture
        </h2>
        <span className={styles.pictureMeta}>This week</span>
      </div>
      <ul className={styles.chips}>
        {rows.map(([c, n]) => (
          <li key={c} className={styles.chip} data-tone={CATEGORY_TONE[c]}>
            <span className={styles.chipArt}>
              <Art kind={c} size={22} />
            </span>
            <span className={styles.chipLabel}>{CATEGORY_LABEL[c]}</span>
            <span className={styles.chipCount}>{n}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
