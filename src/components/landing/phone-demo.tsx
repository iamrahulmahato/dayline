"use client";

import {
  AnimatePresence,
  LayoutGroup,
  m,
  useInView,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
  type MotionValue,
} from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { BottomNavView } from "@/components/app/bottom-nav";
import { HeaderView } from "@/components/app/header";
import { LogoMark } from "@/components/logo";
import { SAMPLE_NOW, SAMPLE_ZONE, sampleTask } from "@/components/sample-rows";
import { CheckIcon } from "@/components/icons";
import { TaskRow } from "@/components/tasks/task-row";
import rowStyles from "@/components/tasks/rows.module.css";
import { EASE_IN, EASE_OUT, SPRING } from "@/lib/motion";
import styles from "./landing.module.css";

const REMINDER = sampleTask(11, {
  title: "Call the dentist",
  due_at: "2026-12-12T11:00:00.000Z",
  estimate_minutes: 15,
  priority: "high",
});

/** 0 still, 1 reminder in, 2 swiped, 3 checked, 4 all clear. */
type Stage = 0 | 1 | 2 | 3 | 4;

/** The reminder as a phone shows it. Shared with the hero. */
export function Notification() {
  return (
    <div className={styles.notification} aria-hidden="true">
      <div className={styles.notificationHead}>
        <LogoMark size={16} />
        <span>Dayline</span>
        <span className={styles.notificationTime}>now</span>
      </div>
      <p className={styles.notificationTitle}>Call the dentist</p>
      <p className={styles.notificationBody}>Due 11:00</p>
      <div className={styles.notificationActions}>
        <span>Done</span>
        <span>Snooze 1h</span>
      </div>
    </div>
  );
}

function Screen({
  stage,
  bannerY,
  rowX,
}: {
  stage: Stage;
  bannerY?: MotionValue<string>;
  rowX?: MotionValue<number>;
}) {
  const done = stage >= 4 ? 3 : 2;
  return (
    <div className={styles.screen}>
      <HeaderView
        title="Saturday"
        eyebrow="Hi, Ana"
        segments={3}
        meta={
          <>
            12 December · <span className="tnum">{done}</span> of 3 done
          </>
        }
        progress={done / 3}
        progressLabel={`${done} of 3 done today`}
        initials="AM"
        alerts={0}
        // The logo looks up when the reminder lands, and cheers when the day is clear.
        mood={stage >= 4 ? "happy" : stage >= 1 && stage < 3 ? "wide" : "idle"}
        celebrate={stage >= 4 ? 1 : 0}
      />
      <div className={styles.screenList}>
        <AnimatePresence initial={false}>
          {stage < 4 ? (
            <m.ul
              key="list"
              className={rowStyles.list}
              exit={{ opacity: 0, y: -8, transition: { duration: 0.2, ease: EASE_IN } }}
            >
              <li className={rowStyles.item}>
                <div className={rowStyles.swipe}>
                  <m.div className={[rowStyles.reveal, rowStyles.revealDone].join(" ")} style={{ opacity: stage >= 2 ? 1 : 0 }}>
                    <CheckIcon size={20} />
                    Done
                  </m.div>
                  <m.div
                    className={rowStyles.swipeContent}
                    style={rowX ? { x: rowX } : undefined}
                    animate={rowX ? undefined : { x: stage === 2 ? 96 : 0 }}
                    transition={SPRING}
                  >
                    <TaskRow
                      task={REMINDER}
                      context="today"
                      now={SAMPLE_NOW}
                      timeZone={SAMPLE_ZONE}
                      completing={stage >= 3}
                    />
                  </m.div>
                </div>
              </li>
            </m.ul>
          ) : (
            <m.p
              key="clear"
              className={styles.screenClear}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0, transition: { duration: 0.32, ease: EASE_OUT, delay: 0.1 } }}
            >
              All clear for today.
            </m.p>
          )}
        </AnimatePresence>
      </div>
      <LayoutGroup id="story-nav">
        <BottomNavView tab="today" inline />
      </LayoutGroup>
      <m.div
        className={styles.notificationSlot}
        style={bannerY ? { y: bannerY } : undefined}
        initial={false}
        animate={bannerY ? undefined : { y: stage >= 1 && stage < 3 ? "0%" : "-130%" }}
        transition={SPRING}
      >
        <Notification />
      </m.div>
    </div>
  );
}

/** A drawing of the app with sample data. Hidden from assistive tech; the captions tell the story. */
function Frame({ children }: { children: ReactNode }) {
  return (
    <div className={styles.phone} aria-hidden="true" inert>
      <div className={styles.phoneInner}>{children}</div>
    </div>
  );
}

/**
 * Desktop: the phone stays pinned while the story scrolls past, and scroll
 * position drives the reminder, the swipe, and the progress line.
 */
export function ScrollStory({ captions }: { captions: { title: string; body: string }[] }) {
  const section = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: section, offset: ["start center", "end center"] });
  const bannerY = useTransform(scrollYProgress, [0.08, 0.26, 0.5, 0.6], ["-130%", "0%", "0%", "-130%"]);
  const rowX = useTransform(scrollYProgress, [0.36, 0.5, 0.58], [0, 104, 0]);
  const [stage, setStage] = useState<Stage>(0);

  useMotionValueEvent(scrollYProgress, "change", (v) => {
    const next: Stage = v < 0.1 ? 0 : v < 0.36 ? 1 : v < 0.52 ? 2 : v < 0.72 ? 3 : 4;
    if (next !== stage) setStage(next);
  });

  return (
    <div ref={section} className={styles.story}>
      <ol className={styles.captions}>
        {captions.map((c, i) => (
          <li key={c.title} className={styles.caption}>
            <span className={styles.captionStep}>{i + 1}</span>
            <h3 className={styles.captionTitle}>{c.title}</h3>
            <p className={styles.captionBody}>{c.body}</p>
          </li>
        ))}
      </ol>
      <div className={styles.pin}>
        <Frame>
          {reduce ? <Screen stage={stage} /> : <Screen stage={stage} bannerY={bannerY} rowX={rowX} />}
        </Frame>
      </div>
    </div>
  );
}

/** Phones and tablets: the same story plays once when the phone scrolls into view. */
export function PlayOnView() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const [stage, setStage] = useState<Stage>(0);

  useEffect(() => {
    if (!inView || reduce) return;
    const steps: [Stage, number][] = [
      [1, 300],
      [2, 1700],
      [3, 2150],
      [4, 3000],
    ];
    const timers = steps.map(([s, at]) => setTimeout(() => setStage(s), at));
    return () => timers.forEach(clearTimeout);
  }, [inView, reduce]);

  return (
    <div ref={ref} className={styles.playOnView}>
      <Frame>
        <Screen stage={stage} />
      </Frame>
    </div>
  );
}

/** Picks the scroll-driven story on large screens with a mouse, the timed one elsewhere. */
export function StoryMoment({ captions }: { captions: { title: string; body: string }[] }) {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(min-width: 960px) and (hover: hover) and (pointer: fine)");
    const update = () => setWide(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  if (wide) return <ScrollStory captions={captions} />;
  return (
    <div className={styles.storyNarrow}>
      <PlayOnView />
      <StepRail captions={captions} />
    </div>
  );
}

/**
 * Phones and tablets: the three steps hang on a line that fills as you
 * scroll, and each number lights up when the line reaches it.
 */
function StepRail({ captions }: { captions: { title: string; body: string }[] }) {
  const ref = useRef<HTMLOListElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.8", "end 0.55"] });
  const [reached, setReached] = useState(-1);
  useMotionValueEvent(scrollYProgress, "change", (v) => {
    const next = v <= 0.01 ? -1 : Math.min(captions.length - 1, Math.floor(v * (captions.length - 1) + 0.15));
    if (next !== reached) setReached(next);
  });
  const lit = (i: number) => reduce || i <= reached;

  return (
    <ol ref={ref} className={[styles.captionsNarrow, styles.rail].join(" ")}>
      <span className={styles.railTrack} aria-hidden="true">
        <m.span className={styles.railFill} style={{ scaleY: reduce ? 1 : scrollYProgress }} />
      </span>
      {captions.map((c, i) => (
        <li key={c.title} className={styles.captionNarrow}>
          <span className={styles.captionStep} data-on={lit(i) ? "true" : undefined}>
            <m.span
              className={styles.captionStepOn}
              initial={false}
              animate={{ opacity: lit(i) ? 1 : 0, scale: lit(i) ? 1 : 0.5 }}
              transition={{ duration: 0.2, ease: EASE_OUT }}
              aria-hidden="true"
            />
            <span className={styles.captionStepNumber}>{i + 1}</span>
          </span>
          <h3 className={styles.captionTitle}>{c.title}</h3>
          <p className={styles.captionBody}>{c.body}</p>
        </li>
      ))}
    </ol>
  );
}
