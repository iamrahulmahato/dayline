"use client";

import { PresenceContext } from "motion/react";
import type { ReactNode } from "react";

/**
 * Detaches nested motion components from the surrounding AnimatePresence.
 *
 * Every motion component registers with the nearest presence and the exit
 * finishes only when all of them report back. Rows, panels, and sheets keep
 * re-rendering while they animate out (a task turns "done" mid-exit), and a
 * nested component that unmounts at that moment can leave the exit waiting
 * forever. Wrapping the contents means only the outer element takes part.
 */
export function OwnPresence({ children }: { children: ReactNode }) {
  return <PresenceContext value={null}>{children}</PresenceContext>;
}
