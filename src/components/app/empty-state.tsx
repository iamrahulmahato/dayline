"use client";

import { m } from "motion/react";
import { EASE_OUT, FADE_IN } from "@/lib/motion";
import styles from "./lists.module.css";

type Kind = "today" | "upcoming" | "done" | "clear";

const COPY: Record<Kind, { title: string; body: string }> = {
  today: {
    title: "Nothing planned for today.",
    body: "Add a task below. Try typing: Call mom tomorrow 6pm 15 min.",
  },
  upcoming: { title: "Nothing coming up.", body: "Tasks for tomorrow and later show up here, grouped by day." },
  done: { title: "Nothing done yet.", body: "Finished tasks from the last two weeks show up here." },
  clear: { title: "All clear for today.", body: "" },
};

const draw = (delay: number) => ({
  initial: { pathLength: 0, opacity: 0 },
  animate: { pathLength: 1, opacity: 1 },
  transition: { duration: 0.6, ease: EASE_OUT, delay },
});

/** Drawings of the timeline: one line, a few nodes. Decorative. */
function LineArt({ kind }: { kind: Kind }) {
  return (
    <svg className={styles.art} width="160" height="96" viewBox="0 0 160 96" fill="none" aria-hidden="true">
      <defs>
        <radialGradient id={`art-glow-${kind}`}>
          <stop offset="0%" stopColor="var(--signal)" stopOpacity="var(--glow-spot)" />
          <stop offset="100%" stopColor="var(--signal)" stopOpacity="0" />
        </radialGradient>
      </defs>
      {kind === "upcoming" ? (
        <>
          <m.path d="M8 48 H64" className={styles.artLine} {...draw(0)} />
          <m.path d="M64 48 C84 48 88 20 112 20 H150" className={styles.artFaint} {...draw(0.2)} />
          <m.path d="M64 48 H150" className={styles.artFaint} {...draw(0.25)} />
          <m.path d="M64 48 C84 48 88 76 112 76 H150" className={styles.artFaint} {...draw(0.3)} />
          <circle cx="64" cy="48" r="22" fill={`url(#art-glow-${kind})`} />
          <circle cx="64" cy="48" r="5" className={styles.artOrb} />
          <circle cx="120" cy="20" r="4" className={styles.artNode} />
          <circle cx="130" cy="48" r="4" className={styles.artNode} />
          <circle cx="120" cy="76" r="4" className={styles.artNode} />
        </>
      ) : (
        <>
          <m.path d="M8 48 H152" className={kind === "today" ? styles.artFaint : styles.artLine} {...draw(0)} />
          {kind === "today" ? <m.path d="M8 48 H40" className={styles.artLine} {...draw(0.1)} /> : null}
          {kind === "done" || kind === "clear"
            ? [40, 80, 120].map((x, i) => (
                <g key={x}>
                  <m.circle
                    cx={x}
                    cy={48}
                    r={9}
                    className={styles.artDone}
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ duration: 0.3, ease: EASE_OUT, delay: 0.3 + i * 0.1 }}
                    style={{ transformBox: "fill-box", transformOrigin: "center" }}
                  />
                  <path d={`M${x - 4} ${48.5}l2.8 2.8 5.2-5.6`} className={styles.artCheck} />
                </g>
              ))
            : [72, 104, 136].map((x) => <circle key={x} cx={x} cy={48} r={5} className={styles.artNode} />)}
          {kind === "clear" ? <circle cx="152" cy="48" r="30" fill={`url(#art-glow-${kind})`} /> : null}
          {kind === "today" ? (
            <>
              <circle cx="40" cy="48" r="24" fill={`url(#art-glow-${kind})`} />
              <circle cx="40" cy="48" r="5.5" className={styles.artOrb} />
            </>
          ) : null}
        </>
      )}
    </svg>
  );
}

export function EmptyState({ kind }: { kind: Kind }) {
  const copy = COPY[kind];
  return (
    <m.div className={styles.empty} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={FADE_IN}>
      <LineArt kind={kind} />
      <p className={styles.emptyTitle}>{copy.title}</p>
      {copy.body ? <p className={styles.emptyBody}>{copy.body}</p> : null}
    </m.div>
  );
}

export function AllClear() {
  return (
    <m.div
      className={styles.allClear}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...FADE_IN, delay: 0.32 }}
      role="status"
    >
      <LineArt kind="clear" />
      <p className={styles.emptyTitle}>All clear for today.</p>
    </m.div>
  );
}
