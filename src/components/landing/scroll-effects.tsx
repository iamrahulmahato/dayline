"use client";

import { m, useReducedMotion, useScroll, useSpring, useTransform } from "motion/react";
import { useRef, type ReactNode } from "react";
import { BellIcon, CalendarIcon, FlameIcon, MicIcon, MoonIcon, PlayIcon, SendIcon } from "@/components/icons";
import styles from "./landing.module.css";

/**
 * The timeline appears as you scroll to it: a light runs down the line and
 * uncovers the day behind it. Scrolling back up covers it again. With Reduce
 * Motion on, the timeline is simply there.
 */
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

export type FeatureIconName = "mic" | "bell" | "play" | "moon" | "flame" | "send" | "calendar";

const ICONS: Record<FeatureIconName, ReactNode> = {
  mic: <MicIcon />,
  bell: <BellIcon />,
  play: <PlayIcon />,
  moon: <MoonIcon />,
  flame: <FlameIcon />,
  send: <SendIcon />,
  calendar: <CalendarIcon />,
};

// Each icon does its own small thing once, when it scrolls fully into view,
// and ends where it started, so it reads fine without JavaScript too.
const MOVES: Record<FeatureIconName, { keyframes: Record<string, number[]>; origin: string; duration: number }> = {
  mic: { keyframes: { scale: [1, 1.22, 0.94, 1.08, 1] }, origin: "50% 50%", duration: 0.8 },
  bell: { keyframes: { rotate: [0, 18, -14, 9, -5, 0] }, origin: "50% 15%", duration: 0.9 },
  play: { keyframes: { x: [0, 7, -3, 0], scale: [1, 1.1, 1, 1] }, origin: "50% 50%", duration: 0.7 },
  moon: { keyframes: { rotate: [0, -32, 8, 0] }, origin: "50% 50%", duration: 0.9 },
  flame: { keyframes: { scaleY: [1, 1.25, 0.9, 1.12, 1], scaleX: [1, 0.92, 1.04, 0.97, 1] }, origin: "50% 90%", duration: 0.9 },
  send: { keyframes: { x: [0, 14, -14, 0], y: [0, -14, 14, 0], opacity: [1, 0, 0, 1] }, origin: "50% 50%", duration: 0.8 },
  calendar: { keyframes: { y: [0, -6, 0, -3, 0] }, origin: "50% 100%", duration: 0.7 },
};

export function FeatureIcon({ name }: { name: FeatureIconName }) {
  const reduce = useReducedMotion();
  const move = MOVES[name];
  return (
    <m.span
      className={styles.featureIcon}
      aria-hidden="true"
      style={{ transformOrigin: move.origin }}
      whileInView={reduce ? undefined : move.keyframes}
      viewport={{ once: true, amount: 1 }}
      transition={{ duration: move.duration, ease: "easeInOut", delay: 0.1 }}
    >
      {ICONS[name]}
    </m.span>
  );
}
