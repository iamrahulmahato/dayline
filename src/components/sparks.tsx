"use client";

import { m, useReducedMotion } from "motion/react";
import { EASE_OUT } from "@/lib/motion";
import styles from "./sparks.module.css";

/**
 * A small burst of light from the centre of the parent. Give it a new key to
 * play it again. Nothing plays with Reduce Motion on.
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
        return (
          <m.span
            key={i}
            className={styles.spark}
            style={{ width: size, height: size, left: -size / 2, top: -size / 2 }}
            initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
            animate={{ x: Math.cos(angle) * reach, y: Math.sin(angle) * reach, scale: 0.3, opacity: 0 }}
            transition={{ duration, ease: EASE_OUT }}
          />
        );
      })}
    </span>
  );
}
