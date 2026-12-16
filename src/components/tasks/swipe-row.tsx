"use client";

import { animate, m, useMotionValue, useTransform } from "motion/react";
import { useRef, type ReactNode } from "react";
import { AnimatedClockIcon } from "@/components/animated-icons";
import { CheckIcon } from "@/components/icons";
import { SPRING } from "@/lib/motion";
import styles from "./rows.module.css";

/** Distance at which a swipe commits. Past it the row resists like a rubber band. */
export const SWIPE_THRESHOLD = 88;

/**
 * Swipe right to complete, left to snooze. Gestures are a shortcut only:
 * the checkbox and the task sheet do the same things.
 */
export function SwipeRow({
  children,
  onSwipeRight,
  onSwipeLeft,
  disabled = false,
  onHaptic,
}: {
  children: ReactNode;
  onSwipeRight?: () => void;
  onSwipeLeft?: () => void;
  disabled?: boolean;
  onHaptic?: () => void;
}) {
  const x = useMotionValue(0);
  const doneOpacity = useTransform(x, [0, 24, SWIPE_THRESHOLD], [0, 0.5, 1]);
  const snoozeOpacity = useTransform(x, [-SWIPE_THRESHOLD, -24, 0], [1, 0.5, 0]);
  const armed = useRef(false);
  const dragged = useRef(false);

  return (
    <div className={styles.swipe}>
      {onSwipeRight ? (
        <m.div className={[styles.reveal, styles.revealDone].join(" ")} style={{ opacity: doneOpacity }} aria-hidden="true">
          <CheckIcon size={20} />
          Done
        </m.div>
      ) : null}
      {onSwipeLeft ? (
        <m.div className={[styles.reveal, styles.revealSnooze].join(" ")} style={{ opacity: snoozeOpacity }} aria-hidden="true">
          Snooze
          <AnimatedClockIcon size={20} />
        </m.div>
      ) : null}
      <m.div
        className={styles.swipeContent}
        style={{ x }}
        drag={disabled ? false : "x"}
        dragDirectionLock
        dragConstraints={{
          left: onSwipeLeft ? -SWIPE_THRESHOLD : 0,
          right: onSwipeRight ? SWIPE_THRESHOLD : 0,
        }}
        dragElastic={0.16}
        dragMomentum={false}
        onPointerDownCapture={() => {
          dragged.current = false;
        }}
        onClickCapture={(e) => {
          // A drag that ends over the row shouldn't also open it.
          if (dragged.current) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
        onDragStart={() => {
          dragged.current = true;
          armed.current = false;
        }}
        onDrag={(_, info) => {
          const past = Math.abs(info.offset.x) >= SWIPE_THRESHOLD;
          if (past !== armed.current) {
            armed.current = past;
            if (past) onHaptic?.();
          }
        }}
        onDragEnd={(_, info) => {
          const dx = info.offset.x;
          const fast = Math.abs(info.velocity.x) > 650 && Math.abs(dx) > 40;
          void animate(x, 0, SPRING);
          if (dx > 0 && (dx >= SWIPE_THRESHOLD || fast) && info.velocity.x >= -200) onSwipeRight?.();
          else if (dx < 0 && (dx <= -SWIPE_THRESHOLD || fast) && info.velocity.x <= 200) onSwipeLeft?.();
        }}
      >
        {children}
      </m.div>
    </div>
  );
}
