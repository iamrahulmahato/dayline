"use client";

import { useSyncExternalStore } from "react";

/**
 * The running focus session, kept in localStorage so a reload or a trip to
 * another app picks up where it left off.
 */
export type FocusSession = {
  taskId: string;
  startedAt: number;
  totalMs: number;
  /** Set while paused. */
  pausedAt: number | null;
  /** Time spent paused before the current pause. */
  pausedMs: number;
};

const KEY = "st-focus";
let cached: FocusSession | null | undefined;
const listeners = new Set<() => void>();

function load(): FocusSession | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<FocusSession>;
    if (typeof v.taskId !== "string" || typeof v.startedAt !== "number" || typeof v.totalMs !== "number") return null;
    return {
      taskId: v.taskId,
      startedAt: v.startedAt,
      totalMs: v.totalMs,
      pausedAt: typeof v.pausedAt === "number" ? v.pausedAt : null,
      pausedMs: typeof v.pausedMs === "number" ? v.pausedMs : 0,
    };
  } catch {
    return null;
  }
}

export function getFocusSession(): FocusSession | null {
  if (cached === undefined) cached = load();
  return cached;
}

export function setFocusSession(session: FocusSession | null) {
  cached = session;
  try {
    if (session) localStorage.setItem(KEY, JSON.stringify(session));
    else localStorage.removeItem(KEY);
  } catch {
    // Private mode: the session lasts for this visit.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useFocusSession(): FocusSession | null {
  return useSyncExternalStore(subscribe, getFocusSession, () => null);
}

/** Time focused so far, not counting pauses. */
export function elapsedMs(session: FocusSession, now: number): number {
  return Math.max(0, (session.pausedAt ?? now) - session.startedAt - session.pausedMs);
}
