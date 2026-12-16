/** Motion timings from the design rules. Nothing in the app runs longer than 400ms. */

export const EASE_OUT = [0.22, 1, 0.36, 1] as const;
export const EASE_IN = [0.55, 0, 1, 0.45] as const;

export const DURATION = {
  press: 0.12,
  small: 0.2,
  sheet: 0.32,
} as const;

/** For anything dragged or moving across the screen. */
export const SPRING = { type: "spring", visualDuration: 0.35, bounce: 0.15 } as const;

export const FADE_IN = { duration: DURATION.small, ease: EASE_OUT } as const;
export const FADE_OUT = { duration: 0.15, ease: EASE_IN } as const;
