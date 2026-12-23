"use client";

import { LayoutGroup, m, useInView, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { BottomNavView } from "@/components/app/bottom-nav";
import { HeaderView, RollingNumber } from "@/components/app/header";
import { Art } from "@/components/art";
import { SAMPLE_ZONE } from "@/components/sample-rows";
import { Timeline } from "@/components/timeline/timeline";
import { EASE_OUT } from "@/lib/motion";
import type { DayPlan } from "@/lib/plan";
import styles from "./landing.module.css";
import { Notification } from "./phone-demo";

/**
 * The hero's picture: the real Timeline tab in a drawn phone, with a
 * reminder, a focus timer, and a streak floating around it. The line draws
 * itself when the phone comes into view, a task gets checked off, and the
 * pieces drift apart at different speeds as the page scrolls.
 */
export function HeroVisual({ plan }: { plan: DayPlan }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion() ?? false;
  const shown = useInView(ref, { once: true, amount: 0.25 });
  const [checked, setChecked] = useState<string | null>(null);

  const doneBefore = plan.items.filter((i) => i.kind === "done").length;
  const total = doneBefore + plan.openCount;
  const done = doneBefore + (checked ? 1 : 0);
  const next = plan.items.find(
    (i) => (i.kind === "timed" || i.kind === "planned") && i.end > plan.now && i.task.id !== checked,
  );
  const first = plan.items.find((i) => (i.kind === "timed" || i.kind === "planned") && i.end > plan.now);

  // A moment after the line is drawn, the task to do next gets done.
  useEffect(() => {
    if (!shown || reduce || !first) return;
    const timer = setTimeout(() => setChecked(first.task.id), 2400);
    return () => clearTimeout(timer);
  }, [shown, reduce, first]);

  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const phoneY = useTransform(scrollYProgress, [0, 1], [40, -40]);
  const noteY = useTransform(scrollYProgress, [0, 1], [110, -110]);
  const focusY = useTransform(scrollYProgress, [0, 1], [150, -150]);
  const streakY = useTransform(scrollYProgress, [0, 1], [80, -80]);

  return (
    <div ref={ref} className={styles.heroVisual} aria-hidden="true">
      <m.div className={styles.heroPhone} style={reduce ? undefined : { y: phoneY }}>
        <m.div
          initial={reduce ? false : { opacity: 0, y: 28 }}
          animate={shown || reduce ? { opacity: 1, y: 0 } : undefined}
          transition={{ duration: 0.7, ease: EASE_OUT }}
        >
          <div className={styles.phone} inert>
            <div className={[styles.phoneInner, styles.heroScreenInner].join(" ")}>
              <div className={styles.screen}>
                <LayoutGroup id="hero-phone">
                  <HeaderView
                    title="Saturday"
                    meta={
                      <>
                        12 December · <RollingNumber value={done} /> of {total} done
                      </>
                    }
                    progress={total > 0 ? done / total : 0}
                    progressLabel={`${done} of ${total} done today`}
                    initials="AM"
                    alerts={1}
                  />
                </LayoutGroup>
                <div className={styles.heroTimeline}>
                  {shown || reduce ? (
                    <Timeline
                      plan={plan}
                      timeZone={SAMPLE_ZONE}
                      completing={checked ? { [checked]: true } : undefined}
                      nextId={next?.task.id ?? null}
                      intro={!reduce}
                      interactive={false}
                      animateChecks={!reduce}
                    />
                  ) : null}
                </div>
                <LayoutGroup id="hero-nav">
                  <BottomNavView tab="timeline" inline />
                </LayoutGroup>
              </div>
            </div>
          </div>
        </m.div>
      </m.div>

      <Float className={styles.floatNote} y={noteY} delay={1.2} shown={shown} reduce={reduce}>
        <Notification />
      </Float>
      <Float className={styles.floatFocus} y={focusY} delay={1.6} shown={shown} reduce={reduce}>
        <FocusChip />
      </Float>
      <Float className={styles.floatStreak} y={streakY} delay={2} shown={shown} reduce={reduce}>
        <span className={styles.streakChip}>
          <Art kind="flame" size={28} />
          <span>
            <strong className="tnum">5</strong> days in a row
          </span>
        </span>
      </Float>
    </div>
  );
}

/** A card that pops in, then follows the scroll at its own speed and bobs gently. */
function Float({
  className,
  y,
  delay,
  shown,
  reduce,
  children,
}: {
  className: string;
  y: MotionValue<number>;
  delay: number;
  shown: boolean;
  reduce: boolean;
  children: ReactNode;
}) {
  return (
    <m.div className={className} style={reduce ? undefined : { y }}>
      <m.div
        initial={reduce ? false : { opacity: 0, scale: 0.9, y: 12 }}
        animate={shown || reduce ? { opacity: 1, scale: 1, y: 0 } : undefined}
        transition={{ duration: 0.45, ease: EASE_OUT, delay }}
      >
        <div className={styles.bob}>{children}</div>
      </m.div>
    </m.div>
  );
}

/** The focus timer, small: a ring that keeps filling, always dark like Focus mode. */
function FocusChip() {
  return (
    <div className={styles.focusChip}>
      <svg className={styles.focusRing} viewBox="0 0 44 44" aria-hidden="true" focusable="false">
        <circle className={styles.focusTrack} cx="22" cy="22" r="18" />
        <circle className={styles.focusArc} cx="22" cy="22" r="18" pathLength={100} />
      </svg>
      <span className={styles.focusText}>
        <span className={styles.focusTime}>14:58</span>
        <span className={styles.focusLabel}>Focusing</span>
      </span>
    </div>
  );
}
