"use client";

import { AnimatePresence, m } from "motion/react";
import type { MouseEvent } from "react";
import { Art } from "@/components/art";
import { ArrowUpRightIcon, PlayIcon } from "@/components/icons";
import { LiveMark } from "@/components/live-mark";
import { OwnPresence } from "@/components/own-presence";
import { categoryFor } from "@/lib/category";
import { EASE_OUT } from "@/lib/motion";
import { nextUp, type DayPlan } from "@/lib/plan";
import { formatTime, zonedParts } from "@/lib/time";
import type { Tab } from "./nav";
import styles from "./next-up.module.css";
import { useApp, useDayPlan, useTodayView } from "./store";

const HOUR = 3_600_000;

/** "in 25 min", "in 1 h 5 min", "now". */
function until(ms: number): string {
  const minutes = Math.max(0, Math.round(ms / 60_000));
  if (minutes === 0) return "now";
  if (minutes < 60) return `in ${minutes} min`;
  const h = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `in ${h} h` : `in ${h} h ${rest} min`;
}

/** Today as a strip, from the hour before the first task to the hour after the last. */
function DayStrip({ plan, timeZone }: { plan: DayPlan; timeZone: string }) {
  const floorHour = (t: number) => {
    const p = zonedParts(t, timeZone);
    return t - (p.minute * 60 + p.second) * 1000 - (t % 1000);
  };
  const times = [plan.now, ...plan.items.flatMap((i) => [i.start, i.end])];
  const from = floorHour(Math.min(...times));
  const to = floorHour(Math.max(...times)) + HOUR;
  const span = Math.max(HOUR, to - from);
  const at = (t: number) => `${Math.min(100, Math.max(0, ((t - from) / span) * 100))}%`;
  return (
    <div className={styles.strip} aria-hidden="true">
      <div className={styles.stripTrack}>
        <m.div
          className={styles.stripPast}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.7, ease: EASE_OUT, delay: 0.1 }}
          style={{ width: at(plan.now) }}
        />
        {plan.items.map((item, i) => (
          <m.span
            key={item.task.id}
            className={styles.stripDot}
            data-kind={item.kind}
            style={{ left: at(item.start) }}
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", visualDuration: 0.35, bounce: 0.45, delay: 0.2 + Math.min(i, 10) * 0.05 }}
          />
        ))}
        <span className={styles.stripNow} style={{ left: at(plan.now) }} />
      </div>
      <div className={styles.stripLabels}>
        <span>{formatTime(from, timeZone)}</span>
        <span>{formatTime(to, timeZone)}</span>
      </div>
    </div>
  );
}

function goHandler(run: () => void) {
  return (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    run();
  };
}

/** Big flat circles behind the picture, turning slowly. */
function Shapes() {
  return (
    <span className={styles.shapes} aria-hidden="true">
      <span className={styles.shapeA} />
      <span className={styles.shapeB} />
      <span className={styles.shapeC} />
    </span>
  );
}

/** The big card: the one task to do next, how soon, and a Start button for Focus. */
function NextTile({
  plan,
  timeZone,
  onOpen,
  onFocus,
}: {
  plan: DayPlan;
  timeZone: string;
  onOpen: (id: string) => void;
  onFocus: (id: string) => void;
}) {
  const next = nextUp(plan)!;
  const running = next.start <= plan.now;
  const kind = categoryFor(next.task.title);
  return (
    <section className={`${styles.hero} scope-dark`} aria-label="Next up">
      <Shapes />
      <div className={styles.heroText}>
        <span className={styles.eyebrow}>
          Next up · {formatTime(next.start, timeZone)}–{formatTime(next.end, timeZone)}
          {next.kind === "planned" ? " · free slot" : ""}
        </span>
        <span className={styles.when}>{running ? "Now" : until(next.start - plan.now)}</span>
        <a className={styles.heroTitle} href={`/tasks/${next.task.id}`} onClick={goHandler(() => onOpen(next.task.id))}>
          {next.task.title}
        </a>
      </div>
      <div className={styles.heroArt} aria-hidden="true">
        <AnimatePresence mode="popLayout" initial={false}>
          <m.div
            key={next.task.id}
            initial={{ scale: 0.3, rotate: -20, y: 20, opacity: 0 }}
            animate={{ scale: 1, rotate: 0, y: 0, opacity: 1, transition: { type: "spring", visualDuration: 0.5, bounce: 0.45 } }}
            exit={{ scale: 0.5, rotate: 16, opacity: 0, transition: { duration: 0.16 } }}
          >
            <OwnPresence>
              <div className={styles.bob}>
                <Art kind={kind} size={100} />
              </div>
            </OwnPresence>
          </m.div>
        </AnimatePresence>
        <span className={styles.glint} />
        <span className={styles.glint} />
      </div>
      <div className={styles.heroBottom}>
        <DayStrip plan={plan} timeZone={timeZone} />
        <button
          type="button"
          className={styles.start}
          onClick={() => onFocus(next.task.id)}
          aria-label={`Start focus on "${next.task.title}"`}
          title="Start focus"
        >
          <PlayIcon size={22} />
        </button>
      </div>
    </section>
  );
}

/**
 * When nothing is scheduled next: either the day is done (the mascot jumps
 * for joy and rings go round it), or the rest of the day needs a plan.
 */
function RestTile({ allDone, onShowTab }: { allDone: boolean; onShowTab: (tab: Tab) => void }) {
  return (
    <section className={`${styles.rest} scope-vivid`} data-tone={allDone ? "mint" : "lilac"} aria-label="Next up">
      <span className={styles.confetti} aria-hidden="true">
        {allDone ? Array.from({ length: 9 }, (_, i) => <span key={i} />) : null}
      </span>
      <div className={styles.restText}>
        <span className={styles.restEyebrow}>{allDone ? "Today" : "Next up"}</span>
        <span className={[styles.restWhen, allDone ? "" : styles.restLong].join(" ")}>
          {allDone ? "All done" : "Nothing scheduled"}
        </span>
        {allDone ? (
          <span className={styles.restMeta}>Enjoy the rest of the day.</span>
        ) : (
          <a className={styles.restLink} href="/timeline" onClick={goHandler(() => onShowTab("timeline"))}>
            Plan the rest of the day
            <ArrowUpRightIcon size={18} />
          </a>
        )}
      </div>
      <div className={styles.restArt} aria-hidden="true">
        <LiveMark
          size={78}
          pose={allDone ? "cheer" : "stand"}
          mood={allDone ? "happy" : "think"}
          celebrate={allDone ? 1 : 0}
        />
      </div>
    </section>
  );
}

/** The top of Today: what's next, or the end of the day. Tap through to the task, Focus, or the timeline. */
export function TodayTiles({
  onOpen,
  onFocus,
  onShowTab,
}: {
  onOpen: (id: string) => void;
  onFocus: (id: string) => void;
  onShowTab: (tab: Tab) => void;
}) {
  const plan = useDayPlan();
  const view = useTodayView();
  const timeZone = useApp((s) => s.timeZone);
  const hasNext = nextUp(plan) !== null;

  return (
    <div className={styles.bento}>
      {hasNext ? (
        <NextTile plan={plan} timeZone={timeZone} onOpen={onOpen} onFocus={onFocus} />
      ) : (
        <RestTile allDone={view.total > 0 && view.open === 0} onShowTab={onShowTab} />
      )}
    </div>
  );
}
