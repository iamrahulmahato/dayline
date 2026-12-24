"use client";

import { m } from "motion/react";
import { Icon, type IconProps } from "./icons";
import { EASE_OUT } from "@/lib/motion";

/** The bell swings once each time `ring` changes. */
export function AnimatedBellIcon({ ring = 0, ...p }: IconProps & { ring?: number }) {
  return (
    <Icon {...p}>
      <m.g
        key={ring}
        initial={false}
        animate={ring > 0 ? { rotate: [0, 16, -12, 7, -3, 0] } : { rotate: 0 }}
        transition={{ duration: 0.4, ease: EASE_OUT }}
        style={{ originX: 0.5, originY: 0.05 }}
      >
        <path d="M6.75 16.5v-5.25a5.25 5.25 0 0 1 10.5 0v5.25l1.5 1.75H5.25z" />
        <path d="M10 20.25a2 2 0 0 0 4 0" />
      </m.g>
    </Icon>
  );
}

/** The hands make one turn each time `turn` changes. */
export function AnimatedClockIcon({ turn = 0, ...p }: IconProps & { turn?: number }) {
  return (
    <Icon {...p}>
      <circle cx="12" cy="12" r="8.25" />
      <m.g
        key={turn}
        initial={false}
        animate={turn > 0 ? { rotate: [0, 360] } : { rotate: 0 }}
        transition={{ duration: 0.4, ease: EASE_OUT }}
        style={{ originX: 0.5, originY: 0.5 }}
      >
        {/* Invisible face so the group rotates around the clock's center. */}
        <circle cx="12" cy="12" r="8.25" stroke="none" />
        <path d="M12 7.5V12l3 2" />
      </m.g>
    </Icon>
  );
}
