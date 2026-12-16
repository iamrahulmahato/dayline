/**
 * The Super To-Do mark: a filled ink circle with a check, and a signal dot
 * for "something is due". The same geometry as assets/logo.svg.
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
      <circle cx="236" cy="276" r="148" fill="var(--ink, #141414)" />
      <path
        d="M170 280l46 46 92-100"
        fill="none"
        stroke="var(--paper, #f6f5f1)"
        strokeWidth="34"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="372" cy="146" r="60" fill="var(--signal, #ff5a1f)" stroke="var(--paper, #f6f5f1)" strokeWidth="24" />
    </svg>
  );
}
