"use client";

import { m } from "motion/react";
import { Art, type ArtKind } from "@/components/art";
import { LiveMark, type Mood, type Pose } from "@/components/live-mark";
import type { Tone } from "@/lib/category";
import { FADE_IN } from "@/lib/motion";
import styles from "./lists.module.css";

type Kind = "today" | "upcoming" | "done";

/**
 * Empty lists get a little scene on a bright card: the mascot waves on an
 * empty Today, naps under the moon when nothing is coming up, and waits by
 * the trophy when nothing is done yet.
 */
const COPY: Record<
  Kind,
  { title: string; body: string; tone: Tone; pose: Pose; mood: Mood; look?: { x: number; y: number }; prop: ArtKind }
> = {
  today: {
    title: "Nothing planned for today.",
    body: "Tap + below. Try typing: Call mom tomorrow 6pm 15 min.",
    tone: "butter",
    pose: "wave",
    mood: "happy",
    prop: "task",
  },
  upcoming: {
    title: "Nothing coming up.",
    body: "Tasks for tomorrow and later show up here, grouped by day.",
    tone: "sky",
    pose: "stand",
    mood: "sleep",
    prop: "moon",
  },
  done: {
    title: "Nothing done yet.",
    body: "Finished tasks from the last two weeks show up here.",
    tone: "lilac",
    pose: "stand",
    mood: "idle",
    look: { x: 0.9, y: -0.1 },
    prop: "trophy",
  },
};

function Scene({ kind }: { kind: Kind }) {
  const copy = COPY[kind];
  return (
    <div className={styles.scene} aria-hidden="true">
      <span className={styles.sceneSun} />
      <m.span
        className={styles.sceneProp}
        data-kind={kind}
        initial={{ scale: 0.3, rotate: -20, opacity: 0 }}
        animate={{ scale: 1, rotate: 0, opacity: 1 }}
        transition={{ type: "spring", visualDuration: 0.55, bounce: 0.4, delay: 0.15 }}
      >
        <span className={styles.sceneFloat}>
          <Art kind={copy.prop} size={kind === "upcoming" ? 96 : 76} />
        </span>
      </m.span>
      <m.span
        className={styles.sceneMark}
        initial={{ y: 40, scale: 0.7, opacity: 0 }}
        animate={{ y: 0, scale: 1, opacity: 1 }}
        transition={{ type: "spring", visualDuration: 0.6, bounce: 0.45 }}
      >
        <LiveMark size={80} pose={copy.pose} mood={copy.mood} look={copy.look ?? null} glance={!copy.look} />
      </m.span>
      <span className={styles.glint} />
      <span className={styles.glint} />
    </div>
  );
}

export function EmptyState({ kind }: { kind: Kind }) {
  const copy = COPY[kind];
  return (
    <m.div
      className={`${styles.empty} scope-vivid`}
      data-tone={copy.tone}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={FADE_IN}
    >
      <Scene kind={kind} />
      <p className={styles.emptyTitle}>{copy.title}</p>
      {copy.body ? <p className={styles.emptyBody}>{copy.body}</p> : null}
    </m.div>
  );
}

/** Shown under the card when everything for today is done. The card above celebrates. */
export function AllClear() {
  return (
    <m.div
      className={styles.allClear}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...FADE_IN, delay: 0.32 }}
      role="status"
    >
      <p className={styles.allClearTitle}>All clear for today.</p>
      <p className={styles.allClearBody}>New tasks for today show up here. Tomorrow&apos;s are in Upcoming.</p>
    </m.div>
  );
}
