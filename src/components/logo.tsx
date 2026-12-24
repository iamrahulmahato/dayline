/** Eye centers and size on the 512 grid, used by LiveMark. scripts/icons.mjs has a copy to keep in step. */
export const EYES = { left: 248, right: 302, y: 230, width: 34, height: 72 } as const;

/**
 * Same shapes as assets/logo.svg, LiveMark, and scripts/icons.mjs; keep them in step.
 * The colors follow the theme, so the tile turns light in dark mode.
 */
export function LogoMark({ size = 32, title }: { size?: number; title?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <rect width="512" height="512" rx="116" fill="var(--ink, #141414)" />
      <path
        d="M196 136H244A120 120 0 0 1 244 376H196"
        fill="none"
        stroke="var(--paper, #f6f5f1)"
        strokeWidth="40"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M196 136V376" fill="none" stroke="var(--signal, #ff5a1f)" strokeWidth="40" strokeLinecap="round" />
      <circle cx="364" cy="256" r="58" fill="var(--signal, #ff5a1f)" opacity="0.22" />
      <circle cx="364" cy="256" r="34" fill="var(--signal, #ff5a1f)" stroke="var(--ink, #141414)" strokeWidth="14" />
      {[EYES.left, EYES.right].map((x) => (
        <rect
          key={x}
          x={x - EYES.width / 2}
          y={EYES.y - EYES.height / 2}
          width={EYES.width}
          height={EYES.height}
          rx={EYES.width / 2}
          fill="var(--paper, #f6f5f1)"
        />
      ))}
    </svg>
  );
}
