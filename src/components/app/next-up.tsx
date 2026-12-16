"use client";

import { m } from "motion/react";
import type { MouseEvent } from "react";
import { PlayIcon } from "@/components/icons";
import { EASE_OUT } from "@/lib/motion";
import { nextUp, type DayPlan } from "@/lib/plan";
import { formatTime, zonedParts } from "@/lib/time";
import styles from "./next-up.module.css";
import { useApp, useDayPlan } from "./store";

const HOUR = 3_600_000;
const R = 24;

/** "in 25 min", "in 1 h 5 min", "now". */
function until(ms: number): string {
  const minutes = Math.max(0, Math.round(ms / 60_000));
  if (minutes === 0) return "now";
  if (minutes < 60) return `in ${minutes} min`;
  const h = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `in ${h} h` : `in ${h} h ${rest} min`;
}

/** Where each of today's tasks sits on a strip from the first hour to the last. */
function DayStrip({ plan, timeZone }: { plan: DayPlan; timeZone: string }) {
  // From the hour before the first task to the hour after the last, on the user's clock.
  const floorHour = (t: number) => {
    const p = zonedParts(t, timeZone);
    return t - (p.minute * 60 + p.second) * 1000 - (t % 1000);
  };
  const times = [plan.now, ...plan.items.flatMap((i) => [i.start, i.end])];
  const from = floorHour(Math.min(...times));
  const to = floorHour(Math.max(...times)) + HOUR;
  const span = Math.max(HOUR, to - from);
  const at = (t: number) => `${Math.min(100, Math.max(0, ((t - from) / span) * 100))}%`;
  return (
    <div className={styles.strip} aria-hidden="true">
      <div className={styles.stripTrack}>
        <m.div
          className={styles.stripPast}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.7, ease: EASE_OUT, delay: 0.1 }}
          style={{ width: at(plan.now) }}
        />
        {plan.items.map((item, i) => (
          <m.span
            key={item.task.id}
            className={styles.stripDot}
            data-kind={item.kind}
            style={{ left: at(item.start) }}
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ duration: 0.25, ease: EASE_OUT, delay: 0.2 + Math.min(i, 10) * 0.04 }}
          />
        ))}
        <span className={styles.stripNow} style={{ left: at(plan.now) }} />
      </div>
      <div className={styles.stripLabels}>
        <span>{formatTime(from, timeZone)}</span>
        <span>{formatTime(to, timeZone)}</span>
      </div>
    </div>
  );
}

/**
 * The top of Today: the one task to do next, how soon it starts, a Start
 * button for Focus, and today drawn as a strip. Tapping it opens the task.
 */
export function NextUp({ onOpen, onFocus }: { onOpen: (id: string) => void; onFocus: (id: string) => void }) {
  const plan = useDayPlan();
  const timeZone = useApp((s) => s.timeZone);
  const next = nextUp(plan);
  if (!next) return null;

  const running = next.start <= plan.now;
  // The ring fills over the last hour before the start, then through the task itself.
  const fill = running
    ? Math.min(1, (plan.now - next.start) / Math.max(1, next.end - next.start))
    : Math.max(0.04, 1 - (next.start - plan.now) / HOUR);
  const lead = running ? `Now · until ${formatTime(next.end, timeZone)}` : `Next ${until(next.start - plan.now)}`;
  const planned = next.kind === "planned";
  const done = plan.items.filter((i) => i.kind === "done").length;

  function open(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    onOpen(next!.task.id);
  }

  return (
    <section className={styles.card} aria-label="Next up">
      <div className={styles.row}>
        <div className={styles.ring} aria-hidden="true">
          <svg viewBox="0 0 60 60" className={styles.ringSvg}>
            <circle className={styles.ringTrack} cx="30" cy="30" r={R} />
            <m.circle
              className={styles.ringFill}
              cx="30"
              cy="30"
              r={R}
              initial={{ pathLength: 0 }}
              animate={{ pathLength: fill }}
              transition={{ duration: 0.9, ease: EASE_OUT }}
            />
          </svg>
          <span className={styles.ringText}>{running ? "Now" : `${Math.max(0, Math.round((next.start - plan.now) / 60_000))}`}</span>
          {running ? null : <span className={styles.ringUnit}>min</span>}
        </div>
        <a className={styles.body} href={`/tasks/${next.task.id}`} onClick={open}>
          <span className={styles.lead}>{lead}</span>
          <span className={styles.title}>{next.task.title}</span>
          <span className={styles.meta}>
            {formatTime(next.start, timeZone)}–{formatTime(next.end, timeZone)}
            {planned ? " · suggested slot" : ""}
            {done > 0 ? ` · ${done} done today` : ""}
          </span>
        </a>
        <button
          type="button"
          className={styles.start}
          onClick={() => onFocus(next.task.id)}
          aria-label={`Start focus on "${next.task.title}"`}
          title="Start focus"
        >
          <PlayIcon size={22} />
        </button>
      </div>
      <DayStrip plan={plan} timeZone={timeZone} />
    </section>
  );
}
