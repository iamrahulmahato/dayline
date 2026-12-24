"use client";

import { m, useReducedMotion, useScroll, useSpring, useTransform } from "motion/react";
import { useRef, type ReactNode } from "react";
import { Art, type ArtKind } from "@/components/art";
import styles from "./landing.module.css";

/** A light runs down the timeline as you scroll to it and uncovers the day behind it. */
export function TimelineReveal({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.9", "end 0.6"] });
  const progress = useSpring(scrollYProgress, { stiffness: 220, damping: 40, restDelta: 0.001 });
  const cover = useTransform(progress, (p) => 1 - p);
  const head = useTransform(progress, (p) => `${p * 100}%`);
  const glow = useTransform(progress, [0, 0.04, 0.96, 1], [0, 1, 1, 0]);

  return (
    <div ref={ref} className={styles.reveal}>
      {children}
      {reduce ? null : (
        <>
          <m.div className={styles.revealCover} style={{ scaleY: cover }} aria-hidden="true" />
          <m.div className={styles.revealHeadTrack} style={{ y: head, opacity: glow }} aria-hidden="true">
            <span className={styles.revealHead} />
          </m.div>
        </>
      )}
    </div>
  );
}

type Move = { keyframes: Record<string, number[]>; origin: string; duration: number };

// Every move ends where it started, so the picture looks right without JavaScript too.
const HOP: Move = { keyframes: { y: [0, -12, 0, -5, 0], scaleY: [1, 1.06, 0.92, 1.02, 1] }, origin: "50% 100%", duration: 0.8 };
const MOVES: Partial<Record<ArtKind, Move>> = {
  call: { keyframes: { rotate: [0, -12, 10, -8, 5, 0] }, origin: "50% 60%", duration: 0.8 },
  clock: { keyframes: { rotate: [0, 14, -12, 8, -4, 0], y: [0, -4, 0, -2, 0, 0] }, origin: "50% 30%", duration: 0.9 },
  mail: { keyframes: { x: [0, 16, -16, 0], y: [0, -12, 12, 0], opacity: [1, 0, 0, 1] }, origin: "50% 50%", duration: 0.8 },
};

/** A picture that plays its move once, when it scrolls into view. */
export function FeatureArt({ kind, size }: { kind: ArtKind; size: number }) {
  const reduce = useReducedMotion();
  const move = MOVES[kind] ?? HOP;
  return (
    <m.span
      aria-hidden="true"
      style={{ display: "block", transformOrigin: move.origin }}
      whileInView={reduce ? undefined : move.keyframes}
      viewport={{ once: true, amount: 0.8 }}
      transition={{ duration: move.duration, ease: "easeInOut", delay: 0.15 }}
    >
      <Art kind={kind} size={size} />
    </m.span>
  );
}
