"use client";

import { AnimatePresence, m } from "motion/react";
import { useState, type MouseEvent, type ReactNode } from "react";
import { BellIcon } from "@/components/icons";
import { LiveMark, type Mood } from "@/components/live-mark";
import { DURATION, EASE_OUT, SPRING } from "@/lib/motion";
import styles from "./header.module.css";

/** A count that rolls to its new value: up when it grows, down when it shrinks. */
export function RollingNumber({ value }: { value: number }) {
  const [last, setLast] = useState({ value, direction: 1 });
  if (last.value !== value) setLast({ value, direction: value > last.value ? 1 : -1 });
  const direction = last.value === value ? last.direction : value > last.value ? 1 : -1;
  return (
    <span className={styles.roll}>
      <AnimatePresence initial={false} mode="popLayout" custom={direction}>
        <m.span
          key={value}
          custom={direction}
          variants={{
            enter: (d: number) => ({ y: d > 0 ? "100%" : "-100%", opacity: 0 }),
            center: { y: 0, opacity: 1 },
            exit: (d: number) => ({ y: d > 0 ? "-100%" : "100%", opacity: 0 }),
          }}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ duration: DURATION.small, ease: EASE_OUT }}
        >
          {value}
        </m.span>
      </AnimatePresence>
    </span>
  );
}

/** Up to this many tasks, the day's progress is drawn as one segment per task. */
const MAX_SEGMENTS = 12;

/**
 * Today's progress: one segment per task (filled as each is done), or a
 * rounded bar for a long day, with a glowing head at the end of what's done.
 */
export function ProgressLine({ value, label, segments = 0 }: { value: number; label: string; segments?: number }) {
  const ratio = Math.max(0, Math.min(1, value));
  const count = segments >= 2 && segments <= MAX_SEGMENTS ? segments : 0;
  const filled = Math.round(ratio * count);
  return (
    <div
      className={styles.track}
      data-segmented={count > 0 ? "true" : undefined}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(ratio * 100)}
    >
      {count > 0 ? (
        Array.from({ length: count }, (_, i) => (
          <span key={i} className={styles.segment}>
            <m.span
              className={styles.segmentFill}
              initial={false}
              animate={{ scaleX: i < filled ? 1 : 0 }}
              transition={{ duration: DURATION.sheet, ease: EASE_OUT, delay: i < filled ? 0 : 0.05 }}
            />
          </span>
        ))
      ) : (
        <m.div
          className={styles.fill}
          initial={false}
          animate={{ scaleX: ratio }}
          transition={{ duration: DURATION.sheet, ease: EASE_OUT }}
          style={{ originX: 0 }}
        />
      )}
      <m.div
        className={styles.orbTrack}
        initial={false}
        animate={{ x: `${ratio * 100}%`, opacity: ratio > 0 ? 1 : 0 }}
        transition={SPRING}
        aria-hidden="true"
      >
        <span className={styles.orb} data-progress-orb="" data-full={ratio >= 1 ? "true" : undefined} />
      </m.div>
    </div>
  );
}

export type HeaderViewProps = {
  title: string;
  meta: ReactNode;
  /** A small line above the title, like "Hi, Rahul". */
  eyebrow?: string;
  progress: number;
  progressLabel: string;
  /** Today's task count: the progress bar draws one segment per task. */
  segments?: number;
  initials: string;
  /** Overdue tasks, shown on the bell. Leave out to hide the bell. */
  alerts?: number;
  onOpenReview?: () => void;
  onOpenSettings?: () => void;
  /** How the logo looks: it blinks when idle, and reacts to the day. */
  mood?: Mood;
  /** Change it to send rings around the logo once. */
  celebrate?: number;
  /** The logo's eyes follow the pointer or the last tap. */
  follow?: boolean;
};

function linkHandler(run?: () => void) {
  return (event: MouseEvent<HTMLAnchorElement>) => {
    if (!run || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    run();
  };
}

/**
 * The top of every tab: the living Dayline mark, the check-in bell, and
 * your initials; then a greeting, the screen's big title, a meta line,
 * and today's progress.
 */
export function HeaderView({
  title,
  meta,
  eyebrow,
  progress,
  progressLabel,
  segments = 0,
  initials,
  alerts,
  onOpenReview,
  onOpenSettings,
  mood = "idle",
  celebrate = 0,
  follow = false,
}: HeaderViewProps) {
  return (
    <header className={styles.header}>
      <div className={styles.top}>
        <span className={styles.brand}>
          <LiveMark size={34} mood={mood} celebrate={celebrate} follow={follow} />
          <span>Dayline</span>
        </span>
        <div className={styles.actions}>
          {alerts !== undefined ? (
            <a
              href="/review"
              className={styles.iconButton}
              aria-label={alerts > 0 ? `Check-in, ${alerts} overdue` : "Check-in"}
              onClick={linkHandler(onOpenReview)}
            >
              <m.span
                className={styles.bell}
                key={alerts > 0 ? "ring" : "still"}
                animate={alerts > 0 ? { rotate: [0, 16, -12, 8, -4, 0] } : { rotate: 0 }}
                transition={{ duration: 0.8, ease: "easeInOut", delay: 0.4 }}
              >
                <BellIcon size={22} />
              </m.span>
              <AnimatePresence>
                {alerts > 0 ? (
                  <m.span
                    key="badge"
                    className={styles.badge}
                    aria-hidden="true"
                    initial={{ scale: 0 }}
                    animate={{ scale: 1, transition: SPRING }}
                    exit={{ scale: 0, transition: { duration: 0.15 } }}
                  >
                    {alerts > 9 ? "9+" : alerts}
                  </m.span>
                ) : null}
              </AnimatePresence>
            </a>
          ) : null}
          <a
            href="/settings"
            className={styles.avatar}
            aria-label={`Settings, ${initials}`}
            onClick={linkHandler(onOpenSettings)}
          >
            <span aria-hidden="true">{initials}</span>
          </a>
        </div>
      </div>
      <div className={styles.heading}>
        <p className={styles.eyebrow}>{eyebrow ?? "\u00a0"}</p>
        <h1 className={styles.title}>{title}</h1>
        <p className={styles.meta}>{meta}</p>
      </div>
      <ProgressLine value={progress} label={progressLabel} segments={segments} />
    </header>
  );
}
