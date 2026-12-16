"use client";

import { useLayoutEffect, useState } from "react";
import { Sparks } from "@/components/sparks";
import { useApp } from "./store";

/**
 * When the last task of the day is done, a burst of light leaves the head of
 * the progress line. Plays once per finish.
 */
export function Celebration() {
  const celebrateAt = useApp((s) => s.celebrateAt);
  const [seen, setSeen] = useState(celebrateAt);
  const [burst, setBurst] = useState<{ key: number; x: number; y: number } | null>(null);
  const [pending, setPending] = useState(0);
  if (celebrateAt !== seen) {
    setSeen(celebrateAt);
    if (celebrateAt > 0) setPending(celebrateAt);
  }

  // Find where the progress head is on screen, then play.
  useLayoutEffect(() => {
    if (!pending) return;
    const orb = document.querySelector("[data-progress-orb]");
    const rect = orb?.getBoundingClientRect();
    const x = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
    const y = rect ? rect.top + rect.height / 2 : 120;
    // Measuring the page is the point of this effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBurst({ key: pending, x, y });
    setPending(0);
    const done = setTimeout(() => setBurst(null), 1400);
    return () => clearTimeout(done);
  }, [pending]);

  if (!burst) return null;
  return (
    <div
      aria-hidden="true"
      style={{ position: "fixed", left: burst.x, top: burst.y, width: 0, height: 0, zIndex: 80, pointerEvents: "none" }}
    >
      <Sparks key={`a-${burst.key}`} count={22} distance={110} size={6} duration={1} />
      <Sparks key={`b-${burst.key}`} count={14} distance={60} size={4} duration={0.7} />
    </div>
  );
}
