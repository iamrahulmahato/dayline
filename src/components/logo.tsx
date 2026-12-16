/**
 * The Dayline mark: a "D" drawn as the timeline. The orange stem is the day,
 * the curve is a branch off it, and the dot is "now". Same geometry as
 * assets/logo.svg; colors follow the theme, so the tile is light in dark mode.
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
    </svg>
  );
}

/** The mark and the name, as one link-sized lockup. */
export function Wordmark({ size = 28 }: { size?: number }) {
  return (
    <>
      <LogoMark size={size} />
      <span style={{ fontWeight: 650, letterSpacing: "-0.03em" }}>Dayline</span>
    </>
  );
}
