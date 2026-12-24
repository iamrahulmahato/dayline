"use client";

import { PresenceContext } from "motion/react";
import type { ReactNode } from "react";

/**
 * Detaches nested motion components from the surrounding AnimatePresence. Otherwise a nested one
 * that unmounts mid-exit can leave the exiting element stuck on screen.
 */
export function OwnPresence({ children }: { children: ReactNode }) {
  return <PresenceContext value={null}>{children}</PresenceContext>;
}
