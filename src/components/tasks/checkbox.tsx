"use client";

import { m } from "motion/react";
import { useState } from "react";
import { Sparks } from "@/components/sparks";
import { EASE_OUT } from "@/lib/motion";
import styles from "./rows.module.css";

/**
 * A 22px circle in a 44px target. Fills and draws its check mark when
 * checked, with a small burst of sparks.
 */
export function Checkbox({
  checked,
  onToggle,
  label,
  tone = "plain",
  animate = true,
  size = "md",
}: {
  checked: boolean;
  onToggle?: () => void;
  label: string;
  tone?: "plain" | "due" | "overdue";
  animate?: boolean;
  /** "lg" is the 36px check on Top 3 tickets. */
  size?: "md" | "lg";
}) {
  // Burst only when it changes to checked while on screen, not when it first renders checked.
  const [wasChecked, setWasChecked] = useState(checked);
  const [burst, setBurst] = useState(0);
  if (checked !== wasChecked) {
    setWasChecked(checked);
    if (checked && animate) setBurst(burst + 1);
  }

  const fill = animate ? { duration: 0.2, ease: EASE_OUT } : { duration: 0 };
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      className={styles.check}
      data-tone={tone}
      data-size={size === "lg" ? "lg" : undefined}
      onClick={(e) => {
        e.stopPropagation();
        onToggle?.();
      }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <span className={styles.ring} />
      <m.span
        className={styles.fill}
        initial={false}
        animate={{ scale: checked ? 1 : 0.4, opacity: checked ? 1 : 0 }}
        transition={fill}
      />
      <svg className={styles.checkSvg} viewBox="0 0 22 22" fill="none" aria-hidden="true">
        <m.path
          d="M6.5 11.5l3 3 6-6.5"
          stroke="currentColor"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={false}
          animate={{ pathLength: checked ? 1 : 0, opacity: checked ? 1 : 0 }}
          transition={animate ? { duration: 0.2, ease: EASE_OUT, delay: checked ? 0.06 : 0 } : { duration: 0 }}
        />
      </svg>
      {burst > 0 ? (
        <Sparks key={burst} count={size === "lg" ? 12 : 8} distance={size === "lg" ? 34 : 22} size={size === "lg" ? 5 : 4} />
      ) : null}
    </button>
  );
}
