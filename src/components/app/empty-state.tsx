"use client";

import { m } from "motion/react";
import { LiveMark, type Mood } from "@/components/live-mark";
import type { Tone } from "@/lib/category";
import { FADE_IN } from "@/lib/motion";
import styles from "./lists.module.css";

type Kind = "today" | "upcoming" | "done";

/**
 * Empty lists show the Dayline mark on a colored tile, in a mood that fits:
 * on Today it looks down at the + in the menu, on Upcoming it naps, and on
 * Done it waits and glances around.
 */
const COPY: Record<Kind, { title: string; body: string; mood: Mood; look?: { x: number; y: number }; tone: Tone }> = {
  today: {
    title: "Nothing planned for today.",
    body: "Tap + below. Try typing: Call mom tomorrow 6pm 15 min.",
    mood: "idle",
    look: { x: 0.35, y: 1 },
    tone: "peach",
  },
  upcoming: {
    title: "Nothing coming up.",
    body: "Tasks for tomorrow and later show up here, grouped by day.",
    mood: "sleep",
    tone: "sky",
  },
  done: {
    title: "Nothing done yet.",
    body: "Finished tasks from the last two weeks show up here.",
    mood: "idle",
    tone: "butter",
  },
};

/** The mark on its colored tile: pops in, then floats. Decorative. */
function EmptyArt({ kind }: { kind: Kind }) {
  const copy = COPY[kind];
  return (
    <m.span
      className={styles.emptyArt}
      data-tone={copy.tone}
      aria-hidden="true"
      initial={{ scale: 0.6, rotate: -8, opacity: 0 }}
      animate={{ scale: 1, rotate: 0, opacity: 1 }}
      transition={{ type: "spring", visualDuration: 0.5, bounce: 0.35 }}
    >
      <LiveMark size={64} mood={copy.mood} look={copy.look ?? null} glance={!copy.look} float />
    </m.span>
  );
}

export function EmptyState({ kind }: { kind: Kind }) {
  const copy = COPY[kind];
  return (
    <m.div className={styles.empty} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={FADE_IN}>
      <EmptyArt kind={kind} />
      <p className={styles.emptyTitle}>{copy.title}</p>
      {copy.body ? <p className={styles.emptyBody}>{copy.body}</p> : null}
    </m.div>
  );
}

/** Shown under the tiles when everything for today is done. The tile above celebrates. */
export function AllClear() {
  return (
    <m.div
      className={styles.allClear}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...FADE_IN, delay: 0.32 }}
      role="status"
    >
      <p className={styles.emptyTitle}>All clear for today.</p>
    </m.div>
  );
}
