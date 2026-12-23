"use client";

import { AnimatePresence, animate, m, useInView, useMotionValue, useReducedMotion, useSpring } from "motion/react";
import { useEffect, useId, useRef } from "react";
import { EASE_OUT } from "@/lib/motion";
import { EYES } from "./logo";
import { OwnPresence } from "./own-presence";
import styles from "./live-mark.module.css";

/**
 * The Dayline mark, alive. The same D and "now" dot as LogoMark, but the eyes
 * blink, glance around, follow your pointer or your last tap, and change with
 * the day: wide when something is overdue, happy when it's all done, asleep at
 * night, thinking while it works. A change of mood gives the tile a small
 * jelly squash; a celebration sends rings around it once. Everything here is
 * transform, opacity, or SVG stroke, and it all stops with Reduce Motion.
 */

export type Mood = "idle" | "happy" | "wink" | "wide" | "sleep" | "think" | "shy" | "oops";

const { left: L, right: R, y: Y } = EYES;
/** How far the eyes travel when they look somewhere, in grid units. */
const REACH = 22;
// The tile and the face follow the theme; --mark-tile and --mark-face override them.
const PAPER = "var(--mark-face, var(--paper, #f6f5f1))";
const SIGNAL = "var(--signal, #ff5a1f)";
const INK = "var(--mark-tile, var(--ink, #141414))";
// The art set's strong colors, so the rings match the pictures.
const RINGS = [SIGNAL, "#3d6fe0", "#2fb45a", "#ffc83d"];
const BLINKS: ReadonlySet<Mood> = new Set(["idle", "wide", "wink", "oops"]);

const STROKE = {
  fill: "none",
  stroke: PAPER,
  strokeWidth: 18,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

function Capsule({ cx, h = EYES.height, cy = Y }: { cx: number; h?: number; cy?: number }) {
  return <rect x={cx - EYES.width / 2} y={cy - h / 2} width={EYES.width} height={h} rx={EYES.width / 2} fill={PAPER} />;
}

/** A closed eye: curved up (smiling) or down (asleep). */
const arc = (cx: number, up: boolean) =>
  up ? `M${cx - 19} ${Y + 14}Q${cx} ${Y - 24} ${cx + 19} ${Y + 14}` : `M${cx - 19} ${Y + 2}Q${cx} ${Y + 36} ${cx + 19} ${Y + 2}`;

function Eyes({ mood, reduce }: { mood: Mood; reduce: boolean }) {
  switch (mood) {
    case "happy":
      return (
        <>
          <path d={arc(L, true)} {...STROKE} />
          <path d={arc(R, true)} {...STROKE} />
        </>
      );
    case "wink":
      return (
        <>
          <Capsule cx={L} />
          <path d={arc(R, true)} {...STROKE} />
        </>
      );
    case "wide":
      return (
        <>
          <circle cx={L} cy={Y - 4} r={26} fill={PAPER} />
          <circle cx={R} cy={Y - 4} r={26} fill={PAPER} />
        </>
      );
    case "sleep":
      return (
        <>
          <path d={arc(L, false)} {...STROKE} />
          <path d={arc(R, false)} {...STROKE} />
        </>
      );
    case "shy":
      return (
        <>
          <path d={`M${L - 17} ${Y + 10}H${L + 17}`} {...STROKE} />
          <path d={`M${R - 17} ${Y + 10}H${R + 17}`} {...STROKE} />
        </>
      );
    case "oops":
      return (
        <>
          <Capsule cx={L} h={46} cy={Y + 14} />
          <Capsule cx={R} h={46} cy={Y + 14} />
        </>
      );
    case "think":
      // The eyes become three dots that take turns, like someone typing.
      return (
        <>
          {[0, 1, 2].map((i) => (
            <m.circle
              key={i}
              cx={239 + i * 36}
              cy={Y + 4}
              r={13}
              fill={PAPER}
              animate={reduce ? undefined : { opacity: [0.35, 1, 0.35], scale: [0.7, 1.15, 0.7] }}
              transition={{ duration: 1, repeat: Infinity, delay: i * 0.16, ease: "easeInOut" }}
            />
          ))}
        </>
      );
    default:
      return (
        <>
          <Capsule cx={L} />
          <Capsule cx={R} />
        </>
      );
  }
}

/** Little z's drifting up from the corner while it sleeps. */
function Sleepy() {
  return (
    <g aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <m.path
          key={i}
          d="M0 0h44l-44 48h44"
          fill="none"
          stroke="var(--ink-2, #5e5e5b)"
          strokeWidth={13}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ opacity: 0, x: 420, y: 70, scale: 0.5 }}
          animate={{ opacity: [0, 1, 0], x: [420, 480, 520], y: [70, -40, -140], scale: [0.5, 0.9, 1.1] }}
          transition={{ duration: 2.6, repeat: Infinity, delay: i * 0.85, ease: "easeOut" }}
        />
      ))}
    </g>
  );
}

/** Colored rings that swing around the tile once, drawing in, then fading. */
function Orbit() {
  return (
    <m.g
      aria-hidden="true"
      initial={{ rotate: -40, opacity: 1 }}
      animate={{ rotate: 140, opacity: [1, 1, 0] }}
      transition={{ duration: 1.5, ease: EASE_OUT, opacity: { duration: 1.5, times: [0, 0.65, 1] } }}
    >
      {RINGS.map((color, i) => (
        <g key={color} transform={`rotate(${i * 45 - 30} 256 256)`}>
          {/* An ellipse as a path, so the stroke can draw in on every browser. */}
          <m.path
            d="M-74 256a330 110 0 1 0 660 0a330 110 0 1 0 -660 0"
            fill="none"
            stroke={color}
            strokeWidth={14}
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.75, delay: i * 0.07, ease: EASE_OUT }}
          />
        </g>
      ))}
    </m.g>
  );
}

/**
 * Arms and legs, for the big pictures: standing, walking (the Focus wheel),
 * waving hello, or jumping with both arms up. "none" is the plain logo tile.
 */
export type Pose = "none" | "stand" | "walk" | "wave" | "cheer";

// With limbs, the picture is wider and taller than the tile; `size` stays the tile's size.
const BODY_BOX = { x: -96, y: -64, width: 704, height: 680 } as const;

function Limbs({ pose }: { pose: Exclude<Pose, "none"> }) {
  const up = pose === "cheer";
  const waving = pose === "wave" || pose === "cheer";
  return (
    <>
      <g className={[styles.limb, styles.legL].join(" ")}>
        <rect x={152} y={410} width={56} height={160} rx={28} fill={INK} />
        <ellipse cx={168} cy={570} rx={46} ry={26} fill={INK} />
      </g>
      <g className={[styles.limb, styles.legR].join(" ")}>
        <rect x={304} y={410} width={56} height={160} rx={28} fill={INK} />
        <ellipse cx={344} cy={570} rx={46} ry={26} fill={INK} />
      </g>
      <g className={[styles.limb, styles.armL].join(" ")}>
        <path
          d={up ? "M60 292C4 262-34 214-46 150" : "M60 300C16 330-20 372-30 432"}
          fill="none"
          stroke={INK}
          strokeWidth={46}
          strokeLinecap="round"
        />
        <circle cx={up ? -46 : -30} cy={up ? 150 : 432} r={30} fill={INK} />
      </g>
      <g className={[styles.limb, styles.armR].join(" ")}>
        <path
          d={waving ? "M452 292C508 262 546 214 558 150" : "M452 300C496 330 532 372 542 432"}
          fill="none"
          stroke={INK}
          strokeWidth={46}
          strokeLinecap="round"
        />
        <circle cx={waving ? 558 : 542} cy={waving ? 150 : 432} r={30} fill={INK} />
      </g>
    </>
  );
}

export type LiveMarkProps = {
  size?: number;
  mood?: Mood;
  /** Arms and legs for big pictures. Leave out for the plain logo. */
  pose?: Pose;
  /** The eyes follow the pointer, or the last tap on a touch screen. */
  follow?: boolean;
  /** Where to look, from -1 to 1 on each axis. Wins over follow. */
  look?: { x: number; y: number } | null;
  /** Glance around now and then, when it has nothing else to look at. */
  glance?: boolean;
  /** A slow float, for big marks. */
  float?: boolean;
  /** Change the number to send the rings around once; "view" plays when it scrolls into view. */
  celebrate?: number | "view";
  title?: string;
  className?: string;
};

export function LiveMark({
  size = 32,
  mood = "idle",
  pose = "none",
  follow = false,
  look = null,
  glance = false,
  float = false,
  celebrate = 0,
  title,
  className,
}: LiveMarkProps) {
  const reduce = useReducedMotion() ?? false;
  const ref = useRef<SVGSVGElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.8 });
  const lookX = useSpring(0, { stiffness: 220, damping: 22, mass: 0.7 });
  const lookY = useSpring(0, { stiffness: 220, damping: 22, mass: 0.7 });
  const blink = useMotionValue(1);
  const squashX = useMotionValue(1);
  const squashY = useMotionValue(1);
  const shake = useMotionValue(0);
  const lastMood = useRef(mood);
  const lookAtX = look?.x ?? null;
  const lookAtY = look?.y ?? null;

  // A new mood: a quick jelly squash (and a shake for "oops") while the eyes change.
  useEffect(() => {
    if (lastMood.current === mood) return;
    lastMood.current = mood;
    if (reduce) return;
    void animate(squashX, [1, 1.08, 0.97, 1], { duration: 0.42, ease: "easeOut" });
    void animate(squashY, [1, 0.9, 1.04, 1], { duration: 0.42, ease: "easeOut" });
    if (mood === "oops") void animate(shake, [0, -18, 18, -12, 12, -5, 0], { duration: 0.5, ease: "easeInOut" });
  }, [mood, reduce, squashX, squashY, shake]);

  // Blinks: every few seconds, sometimes twice.
  useEffect(() => {
    if (reduce || !BLINKS.has(mood)) return;
    let timer: ReturnType<typeof setTimeout>;
    const next = () => {
      timer = setTimeout(() => {
        const twice = Math.random() < 0.18;
        void animate(blink, twice ? [1, 0.1, 1, 0.1, 1] : [1, 0.1, 1], {
          duration: twice ? 0.38 : 0.17,
          ease: "easeInOut",
        });
        next();
      }, 2200 + Math.random() * 3800);
    };
    next();
    return () => clearTimeout(timer);
  }, [mood, reduce, blink]);

  // Where the eyes point: a fixed spot, the pointer, a glance now and then, or straight ahead.
  useEffect(() => {
    const aim = (x: number, y: number) => {
      lookX.set(x * REACH);
      lookY.set(y * REACH);
    };
    if (reduce || mood === "sleep" || mood === "think") {
      aim(0, 0);
      return;
    }
    if (lookAtX !== null && lookAtY !== null) {
      aim(Math.max(-1, Math.min(1, lookAtX)), Math.max(-1, Math.min(1, lookAtY)));
      return;
    }
    if (follow) {
      let frame = 0;
      let rest: ReturnType<typeof setTimeout> | undefined;
      const onPointer = (event: PointerEvent) => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          const box = ref.current?.getBoundingClientRect();
          if (!box) return;
          const dx = event.clientX - (box.left + box.width / 2);
          const dy = event.clientY - (box.top + box.height / 2);
          const distance = Math.hypot(dx, dy) || 1;
          const pull = Math.min(1, distance / 220);
          aim((dx / distance) * pull, (dy / distance) * pull * 0.8);
        });
        // A finger lifts, so after a tap the eyes drift back.
        if (event.pointerType !== "mouse") {
          clearTimeout(rest);
          rest = setTimeout(() => aim(0, 0), 1600);
        }
      };
      window.addEventListener("pointermove", onPointer, { passive: true });
      window.addEventListener("pointerdown", onPointer, { passive: true });
      return () => {
        cancelAnimationFrame(frame);
        clearTimeout(rest);
        window.removeEventListener("pointermove", onPointer);
        window.removeEventListener("pointerdown", onPointer);
      };
    }
    aim(0, 0);
    if (!glance) return;
    let timer: ReturnType<typeof setTimeout>;
    const spots: [number, number][] = [
      [0.9, -0.2],
      [-0.9, 0.1],
      [0.6, 0.7],
      [-0.5, -0.6],
      [1, 0.3],
    ];
    const next = (away: boolean) => {
      timer = setTimeout(
        () => {
          if (away) {
            const [x, y] = spots[Math.floor(Math.random() * spots.length)];
            aim(x, y);
          } else {
            aim(0, 0);
          }
          next(!away);
        },
        away ? 2600 + Math.random() * 3200 : 900 + Math.random() * 600,
      );
    };
    next(true);
    return () => clearTimeout(timer);
  }, [follow, glance, lookAtX, lookAtY, mood, reduce, lookX, lookY]);

  const play = celebrate === "view" ? (inView ? 1 : 0) : celebrate;
  const orbiting = play > 0 && !reduce;
  // The front half of the rings passes over the tile, the back half behind it.
  const frontId = `mark-front-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const body = pose !== "none";
  const scale = size / 512;
  const svg = (
    <svg
      ref={ref}
      className={[className, body ? styles[pose] : ""].filter(Boolean).join(" ") || undefined}
      width={body ? Math.round(BODY_BOX.width * scale) : size}
      height={body ? Math.round(BODY_BOX.height * scale) : size}
      viewBox={body ? `${BODY_BOX.x} ${BODY_BOX.y} ${BODY_BOX.width} ${BODY_BOX.height}` : "0 0 512 512"}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      style={{ overflow: "visible" }}
    >
      {body ? <ellipse className={styles.ground} cx={256} cy={600} rx={200} ry={20} /> : null}
      {orbiting ? <Orbit key={`back-${play}`} /> : null}
      <g className={body ? styles.body : undefined}>
      {body ? <Limbs pose={pose} /> : null}
      <m.g style={{ scaleX: squashX, scaleY: squashY, x: shake, originY: 1 }}>
        <rect width="512" height="512" rx="116" fill={INK} />
        <path
          d="M196 136H244A120 120 0 0 1 244 376H196"
          fill="none"
          stroke={PAPER}
          strokeWidth="40"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M196 136V376" fill="none" stroke={SIGNAL} strokeWidth="40" strokeLinecap="round" />
        {/* "Now" calls for attention while something is overdue. */}
        <m.circle
          cx="364"
          cy="256"
          r="58"
          fill={SIGNAL}
          initial={false}
          animate={
            mood === "wide" && !reduce
              ? { scale: [1, 1.7], opacity: [0.4, 0] }
              : { scale: 1, opacity: 0.22 }
          }
          transition={mood === "wide" && !reduce ? { duration: 1.4, repeat: Infinity, ease: "easeOut" } : { duration: 0.2 }}
        />
        <circle cx="364" cy="256" r="34" fill={SIGNAL} stroke={INK} strokeWidth="14" />
        <m.g style={{ x: lookX, y: lookY }}>
          <m.g style={{ scaleY: blink }}>
            <AnimatePresence mode="wait" initial={false}>
              <m.g
                key={mood}
                initial={{ scaleY: 0.1, opacity: 0 }}
                animate={{ scaleY: 1, opacity: 1 }}
                exit={{ scaleY: 0.1, opacity: 0, transition: { duration: 0.08 } }}
                transition={{ type: "spring", visualDuration: 0.22, bounce: 0.3 }}
              >
                <OwnPresence>
                  <Eyes mood={mood} reduce={reduce} />
                </OwnPresence>
              </m.g>
            </AnimatePresence>
          </m.g>
        </m.g>
      </m.g>
      </g>
      {orbiting ? (
        <>
          <defs>
            <clipPath id={frontId}>
              <rect x="-200" y="256" width="912" height="520" />
            </clipPath>
          </defs>
          <g clipPath={`url(#${frontId})`}>
            <Orbit key={`front-${play}`} />
          </g>
        </>
      ) : null}
      {mood === "sleep" && !reduce ? <Sleepy /> : null}
    </svg>
  );

  return float ? <span className={styles.float}>{svg}</span> : svg;
}
