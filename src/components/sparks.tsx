"use client";

import { m, useReducedMotion } from "motion/react";
import { EASE_OUT } from "@/lib/motion";
import styles from "./sparks.module.css";

// The card colors, so a burst looks like the rest of the app.
const COLORS = ["var(--signal)", "var(--c-lilac)", "var(--c-yellow)", "var(--c-mint)", "var(--c-sky)", "var(--c-pink)"];

/**
 * A small burst of confetti from the centre of the parent: dots and little
 * squares in the card colors that fly out, spin, and fade. Give it a new key
 * to play it again. Nothing plays with Reduce Motion on.
 */
export function Sparks({
  count = 8,
  distance = 22,
  size = 4,
  duration = 0.45,
}: {
  count?: number;
  distance?: number;
  size?: number;
  duration?: number;
}) {
  const reduce = useReducedMotion();
  if (reduce) return null;
  return (
    <span className={styles.sparks} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * Math.PI * 2 + 0.35;
        // Alternate near and far so the burst doesn't look like a perfect ring.
        const reach = distance * (i % 2 === 0 ? 1 : 0.72);
        const square = i % 3 === 1;
        const s = square ? size * 1.15 : size;
        return (
          <m.span
            key={i}
            className={square ? styles.confetti : styles.spark}
            style={{ width: s, height: s, left: -s / 2, top: -s / 2, background: COLORS[i % COLORS.length] }}
            initial={{ x: 0, y: 0, scale: 1, opacity: 1, rotate: 0 }}
            animate={{
              x: Math.cos(angle) * reach,
              y: Math.sin(angle) * reach + (square ? distance * 0.18 : 0),
              scale: 0.35,
              opacity: 0,
              rotate: square ? (i % 2 === 0 ? 160 : -160) : 0,
            }}
            transition={{ duration, ease: EASE_OUT }}
          />
        );
      })}
    </span>
  );
}
