"use client";

import { m, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import { useRef, type ReactNode } from "react";
import { Art } from "@/components/art";
import { LiveMark } from "@/components/live-mark";
import styles from "./landing.module.css";
import { Notification } from "./phone-demo";

type From = { x: number; y: number; rotate: number };

/**
 * One piece of the collage: it flies in from off to the side, lands at its
 * own angle, then bobs. While the page scrolls, it drifts at its own speed.
 */
function Piece({
  className,
  from,
  tilt,
  delay,
  y,
  reduce,
  children,
}: {
  className: string;
  from: From;
  tilt: number;
  delay: number;
  y: MotionValue<number>;
  reduce: boolean;
  children: ReactNode;
}) {
  return (
    <m.div className={className} style={reduce ? undefined : { y }}>
      <m.div
        initial={reduce ? false : { opacity: 0, x: from.x, y: from.y, rotate: from.rotate, scale: 0.7 }}
        animate={{ opacity: 1, x: 0, y: 0, rotate: tilt, scale: 1 }}
        transition={{ type: "spring", visualDuration: 0.75, bounce: 0.35, delay }}
      >
        <div className={styles.bob}>{children}</div>
      </m.div>
    </m.div>
  );
}

function MiniTicket() {
  return (
    <div className={`${styles.miniTicket} scope-vivid`} data-tone="lilac">
      <span className={styles.miniBig}>1</span>
      <div className={styles.miniHead}>
        <span className={styles.miniPlate}>
          <Art kind="work" size={30} />
        </span>
        <span className={styles.miniCheck} />
      </div>
      <p className={styles.miniTitle}>Finish the report</p>
      <p className={styles.miniMeta}>Due 16:00 · 1 h</p>
      <div className={styles.miniSteps}>
        <span data-done="true" />
        <span data-done="true" />
        <span />
        <span />
      </div>
    </div>
  );
}

const WEEK = ["M", "T", "W", "T", "F", "S", "S"];

function MiniWeek() {
  return (
    <div className={styles.miniWeek}>
      {WEEK.map((d, i) => (
        <span key={i} className={styles.miniDay} data-state={i < 3 ? "done" : i === 3 ? "today" : i === 5 ? "busy" : undefined}>
          <span className={styles.miniDayLetter}>{d}</span>
          <span className={styles.miniDayCircle}>{14 + i}</span>
        </span>
      ))}
    </div>
  );
}

function MiniFocus() {
  return (
    <div className={styles.miniFocus}>
      <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <circle className={styles.miniFocusTrack} cx="50" cy="50" r="40" />
        <circle className={styles.miniFocusArc} cx="50" cy="50" r="40" pathLength={100} transform="rotate(-90 50 50)" />
      </svg>
      <span className={styles.miniFocusTime}>14:58</span>
      <span className={styles.miniFocusLabel}>Focus</span>
    </div>
  );
}

/**
 * The hero's picture: the mascot waving in the middle of the app's own
 * pieces, a reminder, a Top 3 ticket, this week, the focus timer, which
 * fly in, settle at an angle, and drift apart as the page scrolls.
 */
export function HeroCollage() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion() ?? false;
  // Everything sits where it was drawn until the hero starts to scroll away,
  // then the pieces drift up at their own speeds.
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.7", "end start"] });
  const slow = useTransform(scrollYProgress, [0, 1], [0, -40]);
  const mid = useTransform(scrollYProgress, [0, 1], [0, -90]);
  const fast = useTransform(scrollYProgress, [0, 1], [0, -150]);

  return (
    <div ref={ref} className={styles.heroVisual} aria-hidden="true">
      <div className={styles.collage}>
        <span className={styles.blobA} />
        <span className={styles.blobB} />
        <span className={styles.blobC} />
        <Piece className={styles.pNote} from={{ x: -120, y: -40, rotate: -24 }} tilt={-6} delay={0.25} y={mid} reduce={reduce}>
          <Notification />
        </Piece>
        <Piece className={styles.pBadge} from={{ x: 60, y: -80, rotate: 40 }} tilt={10} delay={0.4} y={fast} reduce={reduce}>
          <span className={styles.badgeBubble}>
            <span className={styles.badgeBig}>3×</span>
            <span className={styles.badgeSmall}>asks again</span>
          </span>
        </Piece>
        <Piece className={styles.pTicket} from={{ x: 140, y: 0, rotate: 30 }} tilt={6} delay={0.5} y={slow} reduce={reduce}>
          <MiniTicket />
        </Piece>
        <Piece className={styles.pStreak} from={{ x: -100, y: 0, rotate: -20 }} tilt={-5} delay={0.65} y={fast} reduce={reduce}>
          <span className={styles.streakChip}>
            <Art kind="flame" size={26} />
            <span>
              <strong className="tnum">5</strong> days in a row
            </span>
          </span>
        </Piece>
        <Piece className={styles.pWeek} from={{ x: -120, y: 60, rotate: -18 }} tilt={-4} delay={0.8} y={mid} reduce={reduce}>
          <MiniWeek />
        </Piece>
        <Piece className={styles.pFocus} from={{ x: 120, y: 80, rotate: 24 }} tilt={6} delay={0.95} y={slow} reduce={reduce}>
          <MiniFocus />
        </Piece>
        <m.div
          className={styles.pMascot}
          initial={reduce ? false : { y: 80, scale: 0.6, opacity: 0 }}
          animate={{ y: 0, scale: 1, opacity: 1 }}
          transition={{ type: "spring", visualDuration: 0.7, bounce: 0.45, delay: 0.1 }}
        >
          <LiveMark size={116} pose="wave" follow />
        </m.div>
      </div>
    </div>
  );
}
