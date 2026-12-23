import type { ReactNode } from "react";
import type { Category } from "@/lib/category";

/**
 * Dayline's picture set: soft, toy-like objects drawn in SVG on a 64px grid.
 * Each one is a flat base color with a darker side, a white highlight, and a
 * ground shadow, so it reads as 3D without gradients or ids (safe to repeat
 * on a page, and fine in Server Components). Decorative: always aria-hidden.
 */

export type ArtKind = Category | "trophy" | "flame" | "clock" | "moon" | "target";

const SHADE = { fill: "#000", opacity: 0.14 } as const;
const SHINE = { fill: "#fff", opacity: 0.5 } as const;

function Ground({ rx = 18 }: { rx?: number }) {
  return <ellipse cx="32" cy="58" rx={rx} ry="3.2" fill="#000" opacity="0.12" />;
}

const PAINT: Record<ArtKind, () => ReactNode> = {
  food: () => (
    <>
      <Ground rx={20} />
      <ellipse cx="32" cy="55" rx="21" ry="5" fill="#d9ccbd" />
      <ellipse cx="32" cy="53.6" rx="21" ry="4.6" fill="#f6efe6" />
      <path d="M48 27h3.6a7.4 7.4 0 0 1 0 14.8H47" fill="none" stroke="#e0541c" strokeWidth="4.6" strokeLinecap="round" />
      <path d="M15 22h34v15.2C49 46.6 41.4 54 32 54s-17-7.4-17-16.8z" fill="#ff7a3d" />
      <path d="M38 22h11v15.2C49 46.6 41.4 54 32 54c4-2.8 6-9.6 6-16.8z" {...SHADE} />
      <rect x="19" y="27" width="4" height="15" rx="2" {...SHINE} />
      <ellipse cx="32" cy="22" rx="17" ry="4.6" fill="#8a4a2b" />
      <ellipse cx="32" cy="22.6" rx="13.6" ry="3.2" fill="#6b3620" />
      <path
        d="M28.6 36.4c0-1.8 1.6-3.1 3.4-1.2 1.8-1.9 3.4-.6 3.4 1.2 0 2.4-3.4 4.6-3.4 4.6s-3.4-2.2-3.4-4.6z"
        fill="#ffe1d2"
      />
      <path
        d="M26 15.5c-2.2-2.6 2.2-4.2 0-7.2M33 15.5c-2.2-2.6 2.2-4.2 0-7.2M40 15.5c-2.2-2.6 2.2-4.2 0-7.2"
        fill="none"
        stroke="#b07a5c"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.5"
      />
    </>
  ),
  call: () => (
    <>
      <Ground rx={14} />
      <rect x="18" y="7" width="27" height="49" rx="7.5" fill="#3d6fe0" />
      <path d="M37.5 7.2c4.3.6 7.5 3.9 7.5 8.3v32c0 4.4-3.2 7.7-7.5 8.3z" {...SHADE} />
      <rect x="21.5" y="12" width="20" height="37" rx="3.6" fill="#eaf1ff" />
      <rect x="27.5" y="8.8" width="8" height="1.7" rx="0.85" fill="#1d3f94" />
      <rect x="25.5" y="17.5" width="12" height="2.4" rx="1.2" fill="#b7cbf5" />
      <rect x="25.5" y="22.5" width="8" height="2.4" rx="1.2" fill="#b7cbf5" />
      <circle cx="31.5" cy="39.5" r="5.4" fill="#2fb45a" />
      <path
        d="M29.3 37.5c.4-.4 1-.4 1.4 0l.6.6c.3.3.3.8 0 1.1l-.4.4c.4.8 1 1.4 1.8 1.8l.4-.4c.3-.3.8-.3 1.1 0l.6.6c.4.4.4 1 0 1.4l-.5.5c-.6.6-1.6.7-2.4.2a10.6 10.6 0 0 1-3.5-3.5c-.5-.8-.4-1.8.2-2.4z"
        fill="#fff"
      />
      <rect x="20" y="10" width="2" height="20" rx="1" fill="#fff" opacity="0.3" />
      <path d="M45 4.5h12a4 4 0 0 1 4 4v6.5a4 4 0 0 1-4 4h-7l-4.5 3.8v-3.9a4 4 0 0 1-4.5-3.9V8.5a4 4 0 0 1 4-4z" fill="#ffc83d" />
      <circle cx="47.5" cy="11.8" r="1.4" fill="#8a5a00" />
      <circle cx="51" cy="11.8" r="1.4" fill="#8a5a00" />
      <circle cx="54.5" cy="11.8" r="1.4" fill="#8a5a00" />
    </>
  ),
  shop: () => (
    <>
      <Ground rx={18} />
      <path d="M24 25v-5a8 8 0 0 1 16 0v5" fill="none" stroke="#b83b66" strokeWidth="3.6" strokeLinecap="round" />
      <path d="M13.5 24h37l-2.6 26.4a5 5 0 0 1-5 4.6H21.1a5 5 0 0 1-5-4.6z" fill="#ff8fb3" />
      <path d="M41 24h9.5l-2.6 26.4a5 5 0 0 1-5 4.6h-6.6c3.2-1.2 4.7-4.6 4.7-8.2z" {...SHADE} />
      <rect x="13.5" y="22" width="37" height="5" rx="2.5" fill="#ff6f9c" />
      <circle cx="24" cy="27" r="1.6" fill="#b83b66" />
      <circle cx="40" cy="27" r="1.6" fill="#b83b66" />
      <circle cx="26" cy="37.5" r="1.9" fill="#5a1631" />
      <circle cx="38" cy="37.5" r="1.9" fill="#5a1631" />
      <path d="M27 42.6c2.8 3 7.2 3 10 0" fill="none" stroke="#5a1631" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="22.4" cy="41.4" r="2.1" fill="#fff" opacity="0.35" />
      <circle cx="41.6" cy="41.4" r="2.1" fill="#fff" opacity="0.35" />
      <rect x="17.4" y="29.5" width="3" height="14" rx="1.5" {...SHINE} />
    </>
  ),
  money: () => (
    <>
      <Ground rx={21} />
      {[48, 42, 36].map((y) => (
        <g key={y}>
          <path d={`M10 ${y}v5a13 4.4 0 0 0 26 0v-5`} fill="#df9a12" />
          <ellipse cx="23" cy={y} rx="13" ry="4.4" fill="#ffcb45" />
          <ellipse cx="23" cy={y} rx="9" ry="2.8" fill="none" stroke="#e7a61b" strokeWidth="1.4" />
        </g>
      ))}
      <circle cx="44.6" cy="34.6" r="13.4" fill="#d98a0a" />
      <circle cx="43" cy="33" r="13.4" fill="#ffcd45" />
      <circle cx="43" cy="33" r="9.6" fill="none" stroke="#e59d0e" strokeWidth="2.2" />
      <path
        d="M38.6 28.4h8.8M38.6 32h8.8M41.2 28.4c3.6 0 5 1.6 5 3.6 0 2.2-2 3.5-5 3.5h-1.1l5.3 4.8"
        fill="none"
        stroke="#b7740a"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <ellipse cx="36.6" cy="25.6" rx="2" ry="3.4" transform="rotate(35 36.6 25.6)" {...SHINE} />
      <path d="M54 9l1.3 3.2 3.2 1.3-3.2 1.3L54 18l-1.3-3.2-3.2-1.3 3.2-1.3z" fill="#fff" />
    </>
  ),
  travel: () => (
    <>
      <Ground rx={23} />
      <path
        d="M8 40.5c0-3.3 2.7-6 6-6h3.5l5-8.2c1.1-1.8 3-2.8 5-2.8h9.4c2 0 3.8 1 4.9 2.6l6.2 8.4H50c3.3 0 6 2.7 6 6V45a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3z"
        fill="#4c7fea"
      />
      <path d="M23.6 34.5l3.6-6.1c.5-.8 1.3-1.3 2.2-1.3H32v7.4z" fill="#dce8ff" />
      <path d="M35 27.1h3.3c.9 0 1.8.5 2.3 1.3l3.9 6.1H35z" fill="#dce8ff" />
      <rect x="8" y="42" width="48" height="6" rx="3" {...SHADE} />
      <rect x="50.6" y="37.4" width="4" height="3" rx="1.5" fill="#ffd45c" />
      <rect x="9.6" y="37.4" width="3.6" height="3" rx="1.5" fill="#ff8a65" />
      <rect x="15" y="36.4" width="10" height="2" rx="1" {...SHINE} />
      <circle cx="20" cy="48.5" r="6.2" fill="#23314f" />
      <circle cx="20" cy="48.5" r="2.6" fill="#b9c6e4" />
      <circle cx="44" cy="48.5" r="6.2" fill="#23314f" />
      <circle cx="44" cy="48.5" r="2.6" fill="#b9c6e4" />
    </>
  ),
  health: () => (
    <>
      <Ground rx={17} />
      <path
        d="M32 52.5S12 41 12 26.8C12 19.8 17.3 14 23.6 14c3.7 0 6.6 1.9 8.4 4.8 1.8-2.9 4.7-4.8 8.4-4.8C46.7 14 52 19.8 52 26.8 52 41 32 52.5 32 52.5z"
        fill="#ff5d6c"
      />
      <path d="M44 15.6c4.6 1.8 8 6.2 8 11.2 0 14.2-20 25.7-20 25.7s14-11.2 14-25.4c0-4.6-.7-8.6-2-11.5z" {...SHADE} />
      <path
        d="M17 31.5h8l3-6.2 5 12.4 3.6-7.2H47"
        fill="none"
        stroke="#fff"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <ellipse cx="21.6" cy="22" rx="4" ry="2.6" transform="rotate(-35 21.6 22)" {...SHINE} />
    </>
  ),
  work: () => (
    <>
      <Ground rx={21} />
      <path d="M25 20v-3a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v3" fill="none" stroke="#4b3bb0" strokeWidth="3.6" />
      <rect x="10" y="20" width="44" height="32" rx="7" fill="#7c69f0" />
      <path d="M45 20h2a7 7 0 0 1 7 7v18a7 7 0 0 1-7 7h-2z" {...SHADE} />
      <rect x="10" y="31" width="44" height="4" fill="#6552d9" />
      <rect x="28" y="29" width="8" height="8" rx="2" fill="#ffc83d" />
      <rect x="14" y="24" width="12" height="2.4" rx="1.2" {...SHINE} />
    </>
  ),
  mail: () => (
    <>
      <Ground rx={21} />
      <rect x="9" y="18" width="46" height="32" rx="6" fill="#ffffff" />
      <path d="M9 41h46v3a6 6 0 0 1-6 6H15a6 6 0 0 1-6-6z" fill="#000" opacity="0.07" />
      <path d="M12 47l14-11M52 47L38 36" fill="none" stroke="#c9c0f7" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M11.5 21.5L32 36l20.5-14.5" fill="none" stroke="#7c69f0" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="52" cy="18" r="6.6" fill="#ff5a1f" stroke="#fff" strokeWidth="2.6" />
    </>
  ),
  home: () => (
    <>
      <Ground rx={20} />
      <rect x="41" y="14" width="5.4" height="11" rx="1.6" fill="#d9472a" />
      <rect x="16" y="28" width="32" height="25" rx="3" fill="#fff6e8" />
      <rect x="39" y="28" width="9" height="25" fill="#000" opacity="0.07" />
      <path
        d="M8.5 30.4L29.4 12.6a4 4 0 0 1 5.2 0l20.9 17.8a2.2 2.2 0 0 1-1.4 3.9H9.9a2.2 2.2 0 0 1-1.4-3.9z"
        fill="#ff6b3d"
      />
      <path d="M32 11.6c.9 0 1.9.3 2.6 1l20.9 17.8a2.2 2.2 0 0 1-1.4 3.9H32z" {...SHADE} />
      <rect x="27" y="39" width="10" height="14" rx="2.6" fill="#3da35d" />
      <circle cx="34.4" cy="46.4" r="1" fill="#fff" />
      <rect x="18.6" y="37" width="6" height="6" rx="1.6" fill="#9ec5ff" />
      <rect x="39.4" y="37" width="6" height="6" rx="1.6" fill="#9ec5ff" />
    </>
  ),
  study: () => (
    <>
      <Ground rx={21} />
      <rect x="11" y="41" width="42" height="11" rx="3" fill="#3d6fe0" />
      <rect x="15" y="43.6" width="36" height="5.4" rx="1.5" fill="#f4f7ff" />
      <g transform="rotate(-5 32 35)">
        <rect x="13" y="30" width="38" height="10.5" rx="3" fill="#ffc23d" />
        <rect x="17" y="32.6" width="32" height="5.2" rx="1.5" fill="#fffbea" />
      </g>
      <g transform="rotate(4 32 24)">
        <rect x="16" y="19" width="33" height="10.5" rx="3" fill="#ff7a59" />
        <rect x="20" y="21.6" width="27" height="5.2" rx="1.5" fill="#fff3ee" />
        <path d="M40 19h5v13l-2.5-2-2.5 2z" fill="#3da35d" />
      </g>
      <rect x="13" y="43" width="2" height="7" rx="1" fill="#fff" opacity="0.35" />
    </>
  ),
  event: () => (
    <>
      <Ground rx={20} />
      <rect x="13" y="30" width="38" height="23" rx="4" fill="#ff6f9c" />
      <rect x="42" y="30" width="9" height="23" fill="#000" opacity="0.12" />
      <rect x="10" y="23" width="44" height="9" rx="3.5" fill="#ff8fb3" />
      <rect x="29" y="23" width="6" height="30" fill="#ffc83d" />
      <path
        d="M32 23c-3-6.4-11.4-7.4-11.4-2.6 0 3.1 5.7 2.6 11.4 2.6zM32 23c3-6.4 11.4-7.4 11.4-2.6 0 3.1-5.7 2.6-11.4 2.6z"
        fill="#ffc83d"
        stroke="#e8a51e"
        strokeWidth="1.5"
      />
      <rect x="14" y="25" width="11" height="2.4" rx="1.2" {...SHINE} />
      <path d="M54 8l1.1 2.8 2.8 1.1-2.8 1.1L54 15.8l-1.1-2.8-2.8-1.1 2.8-1.1z" fill="#fff" />
    </>
  ),
  task: () => (
    <>
      <Ground rx={19} />
      <rect x="12" y="13" width="40" height="40" rx="9" fill="#ffffff" />
      <path d="M12 44h40a9 9 0 0 1-9 9H21a9 9 0 0 1-9-9z" fill="#000" opacity="0.06" />
      <path d="M12 22a9 9 0 0 1 9-9h22a9 9 0 0 1 9 9v3H12z" fill="#ff6a33" />
      <rect x="21" y="8.5" width="4.4" height="9" rx="2.2" fill="#3b2a22" />
      <rect x="38.6" y="8.5" width="4.4" height="9" rx="2.2" fill="#3b2a22" />
      <path d="M23 37.5l6 6 12-13" fill="none" stroke="#ff6a33" strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  trophy: () => (
    <>
      <Ground rx={15} />
      <rect x="21" y="47" width="22" height="7" rx="2.6" fill="#6b4a2b" />
      <rect x="29" y="38" width="6" height="10" fill="#e5a21a" />
      <path d="M18.5 16H14a4.4 4.4 0 0 0 0 8.8c1.6 0 3.2-.4 4.8-1.1M45.5 16H50a4.4 4.4 0 0 1 0 8.8c-1.6 0-3.2-.4-4.8-1.1" fill="none" stroke="#e5a21a" strokeWidth="3.6" />
      <path d="M18 12h28v10.2C46 31.4 39.7 38.6 32 38.6S18 31.4 18 22.2z" fill="#ffc93c" />
      <path d="M38 12h8v10.2c0 8.6-5.6 15.6-12.6 16.3 3-2.8 4.6-9 4.6-16.3z" {...SHADE} />
      <rect x="16.5" y="9.6" width="31" height="5" rx="2.5" fill="#ffd766" />
      <path d="M32 18.4l1.9 3.9 4.3.6-3.1 3 .7 4.3-3.8-2-3.8 2 .7-4.3-3.1-3 4.3-.6z" fill="#fff" opacity="0.9" />
    </>
  ),
  flame: () => (
    <>
      <Ground rx={15} />
      <path
        d="M32 55c-9.4 0-16-6.4-16-15.2 0-8.2 6-13.2 9.6-19.6.9 4.6 3.1 7.8 6 9.6.6-7 3.6-13.2 9-18.6.5 8.2 7.4 14 7.4 24.4C48 47 41.6 55 32 55z"
        fill="#ff6a33"
      />
      <path d="M41 11.2c.5 8.2 7 14 7 24.4C48 47 41.6 55 32 55c6.5-2.6 10-8.8 10-16.8 0-9.6-4.1-15.6-1-27z" {...SHADE} />
      <path
        d="M32 55c-4.4 0-7.4-2.8-7.4-6.8 0-4.4 3.8-6.6 5.6-9.8 1.2 3.6 3.4 4.6 4.6 6.6 1-1.6 1.8-3 2-5 2.6 2.6 3.2 5.6 3.2 8.6 0 3.8-3.4 6.4-8 6.4z"
        fill="#ffc83d"
      />
      <ellipse cx="23.6" cy="37" rx="2" ry="5" transform="rotate(20 23.6 37)" {...SHINE} />
    </>
  ),
  clock: () => (
    <>
      <Ground rx={16} />
      <path d="M21 54l4-5.5M43 54l-4-5.5" stroke="#3b2a22" strokeWidth="3.6" strokeLinecap="round" />
      <circle cx="17" cy="16.5" r="7" fill="#e2502a" />
      <circle cx="47" cy="16.5" r="7" fill="#e2502a" />
      <circle cx="32" cy="33" r="19.5" fill="#ff6a33" />
      <path d="M44.6 18.2A19.5 19.5 0 0 1 32 52.5a19.5 19.5 0 0 0 12.6-34.3z" {...SHADE} />
      <circle cx="32" cy="33" r="15" fill="#fffaf5" />
      <rect x="31" y="20.4" width="2" height="3.4" rx="1" fill="#e9c8b8" />
      <rect x="31" y="42.2" width="2" height="3.4" rx="1" fill="#e9c8b8" />
      <rect x="19.4" y="32" width="3.4" height="2" rx="1" fill="#e9c8b8" />
      <rect x="41.2" y="32" width="3.4" height="2" rx="1" fill="#e9c8b8" />
      <path d="M32 33v-9.6" stroke="#141414" strokeWidth="3" strokeLinecap="round" />
      <path d="M32 33l7 4" stroke="#ff6a33" strokeWidth="3" strokeLinecap="round" />
      <circle cx="32" cy="33" r="2.2" fill="#141414" />
      <ellipse cx="19.6" cy="26" rx="2" ry="4.2" transform="rotate(30 19.6 26)" {...SHINE} />
    </>
  ),
  moon: () => (
    <>
      <Ground rx={15} />
      <path
        d="M39 52c-11.6 0-21-9.4-21-21 0-9.2 6-17 14.2-19.8-2.6 3.4-4.2 8.6-4.2 14.4 0 11.6 9.4 21 21 21 2.4 0 4.6-.4 6.8-1.2C52.2 49.6 46.2 52 39 52z"
        fill="#ffc83d"
      />
      <path d="M49.6 45.6C46.2 49.6 41 52 35 51.6c8.4-2 13.8-6.6 14.6-6z" {...SHADE} />
      <circle cx="28.4" cy="38" r="2.6" fill="#e8a51e" opacity="0.55" />
      <circle cx="35" cy="45" r="1.8" fill="#e8a51e" opacity="0.55" />
      <path d="M47 10l1.3 3.2 3.2 1.3-3.2 1.3L47 19l-1.3-3.2-3.2-1.3 3.2-1.3z" fill="#fff" />
      <path d="M55 24l.9 2.2 2.2.9-2.2.9-.9 2.2-.9-2.2-2.2-.9 2.2-.9z" fill="#fff" />
    </>
  ),
  target: () => (
    <>
      <Ground rx={18} />
      <circle cx="30" cy="34" r="20" fill="#ff5a5a" />
      <path d="M42 18a20 20 0 0 1-12 36 20 20 0 0 0 12-36z" {...SHADE} />
      <circle cx="30" cy="34" r="14" fill="#fff8f6" />
      <circle cx="30" cy="34" r="8" fill="#ff5a5a" />
      <circle cx="30" cy="34" r="3" fill="#fff8f6" />
      <path d="M31 33L52 12" stroke="#3b2a22" strokeWidth="3" strokeLinecap="round" />
      <path d="M48.5 9.5l7-1.2-1.2 7z" fill="#3d6fe0" />
      <ellipse cx="18.6" cy="25" rx="2" ry="4.2" transform="rotate(35 18.6 25)" {...SHINE} />
    </>
  ),
};

export function Art({ kind, size = 48, className }: { kind: ArtKind; size?: number; className?: string }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      focusable="false"
      style={{ overflow: "visible" }}
    >
      {PAINT[kind]()}
    </svg>
  );
}
