"use client";

import { m } from "motion/react";
import { useId, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { PlayIcon } from "@/components/icons";
import { Checkbox } from "@/components/tasks/checkbox";
import { EASE_OUT } from "@/lib/motion";
import { durationOf, type DayPlan, type PlanItem } from "@/lib/plan";
import { NOW_AT } from "@/lib/timeline-scroll";
import type { Task } from "@/lib/tasks";
import { dateKey, formatDuration, formatShortDay, formatTime } from "@/lib/time";
import styles from "./timeline.module.css";

const PX_PER_MIN = 1.1;
const CARD_H = 64;
const GAP = 8;
const LINE_X = 76;
const CARD_LEFT = 100;
const TOP_PAD = 28;
const ZONE_H = 44;
const HOUR = 3_600_000;
const MIN = 60_000;

type CardKind = PlanItem["kind"] | "earlier" | "overflow";

type CardLayout = {
  key: string;
  task: Task;
  kind: CardKind;
  /** Where the task sits on the line. */
  nodeY: number;
  /** Top of the card; cards are pushed down so they never overlap. */
  cardY: number;
  start?: number;
  end?: number;
  carried?: boolean;
};

function layout(plan: DayPlan, timeZone: string) {
  const earlierLabelY = 0;
  const earlier: CardLayout[] = plan.earlier.map((task, i) => ({
    key: task.id,
    task,
    kind: "earlier",
    nodeY: 0,
    cardY: ZONE_H + i * (CARD_H + GAP),
  }));
  const lineTop = earlier.length > 0 ? ZONE_H + earlier.length * (CARD_H + GAP) + TOP_PAD : TOP_PAD;
  for (const c of earlier) c.nodeY = lineTop;

  // Time runs at a steady scale, but stretches wherever cards need room, so
  // every card sits level with its dot on the line.
  const anchors: { t: number; y: number }[] = [{ t: plan.rangeStart, y: lineTop }];
  const itemY: number[] = [];
  for (const item of plan.items) {
    const prev = anchors[anchors.length - 1];
    const steady = prev.y + ((item.start - prev.t) / MIN) * PX_PER_MIN;
    const room = itemY.length === 0 ? lineTop + CARD_H / 2 : itemY[itemY.length - 1] + CARD_H + GAP;
    const at = Math.max(steady, room);
    itemY.push(at);
    if (item.start > prev.t) anchors.push({ t: item.start, y: at });
    else prev.y = Math.max(prev.y, at);
  }
  const y = (t: number) => {
    let i = 0;
    while (i + 1 < anchors.length && anchors[i + 1].t <= t) i++;
    const a = anchors[i];
    const b = anchors[i + 1];
    if (!b || t <= a.t) return a.y + (Math.max(0, t - a.t) / MIN) * PX_PER_MIN;
    return a.y + ((t - a.t) / (b.t - a.t)) * (b.y - a.y);
  };
  const lineEnd = y(plan.rangeEnd);

  let prevBottom = lineTop - CARD_H / 2 - GAP;
  const items: CardLayout[] = plan.items.map((item, i) => {
    const nodeY = itemY[i];
    const cardY = nodeY - CARD_H / 2;
    prevBottom = cardY + CARD_H;
    return {
      key: item.task.id,
      task: item.task,
      kind: item.kind,
      nodeY,
      cardY,
      start: item.start,
      end: item.end,
      carried: item.carried,
    };
  });

  const overflowLabelY = Math.max(prevBottom + GAP, lineEnd) + 20;
  const overflow: CardLayout[] = plan.overflow.map((task, i) => {
    const cardY = overflowLabelY + ZONE_H + i * (CARD_H + GAP);
    return { key: task.id, task, kind: "overflow", nodeY: cardY + CARD_H / 2, cardY };
  });

  const bottom = Math.max(
    lineEnd,
    prevBottom,
    overflow.length > 0 ? overflow[overflow.length - 1].cardY + CARD_H : 0,
  );

  const hours: { t: number; y: number; label: string }[] = [];
  for (let t = plan.rangeStart; t <= plan.rangeEnd; t += HOUR) hours.push({ t, y: y(t), label: formatTime(t, timeZone) });

  const nowT = Math.min(Math.max(plan.now, plan.rangeStart), plan.rangeEnd);
  return {
    earlier,
    earlierLabelY,
    items,
    overflow,
    overflowLabelY,
    lineTop,
    lineEnd,
    nowY: y(nowT),
    dayEndY: y(plan.dayEnd),
    hours,
    height: bottom + 56,
    y,
  };
}

function curve(fromX: number, fromY: number, toX: number, toY: number): string {
  if (Math.abs(toY - fromY) < 1) return `M${fromX} ${fromY} H${toX}`;
  return `M${fromX} ${fromY} C${fromX + 14} ${fromY}, ${toX - 14} ${toY}, ${toX} ${toY}`;
}

/** A strand that peels off the line and bends toward its card. */
function branch(fromY: number, toY: number): string {
  const endX = CARD_LEFT - 12;
  // Level with the card: split off a little earlier so it still reads as a branch.
  const startY = Math.abs(toY - fromY) < 1 ? fromY - 22 : fromY;
  const dir = toY >= startY ? 1 : -1;
  return `M${LINE_X} ${startY} C${LINE_X} ${startY + 16 * dir}, ${LINE_X + 8} ${toY}, ${endX} ${toY}`;
}

function cardTime(c: CardLayout, plan: DayPlan, timeZone: string): string {
  const range = c.start !== undefined && c.end !== undefined ? `${formatTime(c.start, timeZone)}–${formatTime(c.end, timeZone)}` : "";
  switch (c.kind) {
    case "done":
      return `Done ${formatTime(c.start!, timeZone)}`;
    case "timed":
      return range;
    case "planned":
      // The dashed outline already says "suggested"; keep the text short.
      return c.carried && c.task.due_on ? `${range} · from ${formatShortDay(c.task.due_on, plan.today)}` : range;
    case "overdue":
      return `Overdue · ${formatTime(c.start!, timeZone)}`;
    case "earlier": {
      const due = c.task.due_at ? Date.parse(c.task.due_at) : null;
      return due ? `Overdue · ${formatShortDay(dateKey(due, timeZone), plan.today)} ${formatTime(due, timeZone)}` : "Overdue";
    }
    case "overflow":
      return `${formatDuration(durationOf(c.task))} · doesn't fit today`;
  }
}

export type TimelineProps = {
  plan: DayPlan;
  timeZone: string;
  /** Rows mid-complete, shown checked. */
  completing?: Record<string, true>;
  /** The task to do next gets a glow and a Start button. */
  nextId?: string | null;
  /** Draw the line in when the tab opens. Off on direct loads. */
  intro?: boolean;
  /** Changes when the last task of the day is done; sends a light down the line. */
  celebrateAt?: number;
  /** Scroll so "now" sits in the top third. */
  scrollToNow?: boolean;
  /** Sample timelines on the landing page are pictures, not controls. */
  interactive?: boolean;
  /** Play the check and its sparks when a row becomes checked. Defaults to `interactive`. */
  animateChecks?: boolean;
  onOpen?: (id: string) => void;
  onToggle?: (id: string) => void;
  onReschedule?: (id: string) => void;
  onFocus?: (id: string) => void;
  onMoveOverflow?: () => void;
};

export function Timeline({
  plan,
  timeZone,
  completing = {},
  nextId = null,
  intro = false,
  celebrateAt = 0,
  scrollToNow = false,
  interactive = true,
  animateChecks,
  onOpen,
  onToggle,
  onReschedule,
  onFocus,
  onMoveOverflow,
}: TimelineProps) {
  const l = useMemo(() => layout(plan, timeZone), [plan, timeZone]);
  const nowRef = useRef<HTMLDivElement>(null);
  // Two timelines can share a page (the landing page), so the glow needs its own id.
  const glowId = `timeline-glow${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [seenCelebrate, setSeenCelebrate] = useState(celebrateAt);
  const [comet, setComet] = useState(0);
  if (celebrateAt !== seenCelebrate) {
    setSeenCelebrate(celebrateAt);
    if (celebrateAt > 0) setComet(celebrateAt);
  }

  useLayoutEffect(() => {
    if (!scrollToNow || !nowRef.current) return;
    const rect = nowRef.current.getBoundingClientRect();
    const target = window.scrollY + rect.top - window.innerHeight * NOW_AT;
    if (target > 0) window.scrollTo({ top: target });
    // Only when the timeline opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const allClear = plan.openCount === 0 && plan.items.length > 0;
  const showNow = plan.now >= plan.rangeStart && plan.now <= plan.rangeEnd;
  const pastEnd = allClear ? l.lineEnd : l.nowY;
  const draw = intro ? { pathLength: 0 } : false;
  const lineIn = { duration: 0.7, ease: EASE_OUT } as const;
  const cards = [...l.earlier, ...l.items, ...l.overflow];

  function open(event: MouseEvent<HTMLAnchorElement>, id: string) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    onOpen?.(id);
  }

  return (
    <div className={styles.timeline} style={{ height: l.height }} aria-hidden={interactive ? undefined : true}>
      <svg className={styles.svg} width={CARD_LEFT} height={l.height} aria-hidden="true" focusable="false">
        <defs>
          <radialGradient id={glowId}>
            <stop offset="0%" stopColor="var(--signal)" stopOpacity="var(--glow-spot)" />
            <stop offset="100%" stopColor="var(--signal)" stopOpacity="0" />
          </radialGradient>
        </defs>

        {l.hours.map((h) => (
          <line key={h.t} className={styles.tick} x1={LINE_X - 10} x2={LINE_X - 5} y1={h.y} y2={h.y} />
        ))}

        {/* The lived part of the day glows; the rest waits. The group fades in so
            each layer keeps its own faint opacity from the stylesheet. */}
        <m.g initial={intro ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ duration: 0.5, delay: 0.15 }}>
          <path className={styles.halo} d={`M${LINE_X} ${l.lineTop} V${pastEnd}`} />
          <path className={styles.glow} d={`M${LINE_X} ${l.lineTop} V${pastEnd}`} />
        </m.g>
        <m.path className={styles.core} d={`M${LINE_X} ${l.lineTop} V${pastEnd}`} initial={draw} animate={{ pathLength: 1 }} transition={lineIn} />
        {!allClear ? (
          <>
            <m.path
              className={styles.coreFuture}
              d={`M${LINE_X} ${l.nowY} V${l.lineEnd}`}
              initial={draw}
              animate={{ pathLength: 1 }}
              transition={{ ...lineIn, delay: 0.25 }}
            />
            <path className={styles.flow} d={`M${LINE_X} ${l.nowY} V${l.lineEnd}`} />
          </>
        ) : null}

        {l.items.map((c) =>
          c.kind === "timed" || c.kind === "planned" ? (
            <line
              key={`seg-${c.key}`}
              className={c.kind === "timed" ? styles.segment : styles.planSegment}
              x1={LINE_X}
              x2={LINE_X}
              y1={l.y(c.start!)}
              y2={Math.max(l.y(c.start!) + 1, l.y(c.end!))}
            />
          ) : null,
        )}

        {/* Connectors and branches from the line to each card. */}
        {l.earlier.map((c) => (
          <path key={`br-${c.key}`} className={styles.branch} d={branch(l.lineTop, c.cardY + CARD_H / 2)} />
        ))}
        {l.items.map((c) =>
          c.kind === "overdue" ? (
            <path key={`br-${c.key}`} className={styles.branch} d={branch(c.nodeY, c.cardY + CARD_H / 2)} />
          ) : (
            <path key={`cn-${c.key}`} className={styles.connector} d={curve(LINE_X + 8, c.nodeY, CARD_LEFT - 2, c.cardY + CARD_H / 2)} />
          ),
        )}
        {l.overflow.length > 0 ? (
          <path className={styles.overflowLine} d={`M${LINE_X} ${l.lineEnd + 6} V${l.overflow[l.overflow.length - 1].nodeY}`} />
        ) : null}
        {l.overflow.map((c) => (
          <path key={`cn-${c.key}`} className={styles.connector} d={`M${LINE_X + 7} ${c.nodeY} H${CARD_LEFT - 2}`} />
        ))}

        {/* Nodes */}
        {l.items.map((c, i) => {
          const pop = intro ? { scale: 0 } : false;
          const popIn = { duration: 0.25, ease: EASE_OUT, delay: intro ? Math.min(0.5, 0.2 + i * 0.03) : 0 };
          if (c.kind === "done") {
            return (
              <g key={`n-${c.key}`}>
                <m.circle className={styles.nodeDone} cx={LINE_X} cy={c.nodeY} r={8} initial={pop} animate={{ scale: 1 }} transition={popIn} />
                <path className={styles.nodeCheck} d={`M${LINE_X - 3.5} ${c.nodeY + 0.5}l2.4 2.4 4.6-5`} />
              </g>
            );
          }
          if (c.kind === "overdue") {
            return (
              <m.circle
                key={`n-${c.key}`}
                className={styles.nodeOverdue}
                cx={CARD_LEFT - 12}
                cy={c.cardY + CARD_H / 2}
                r={5}
                initial={pop}
                animate={{ scale: 1 }}
                transition={popIn}
              />
            );
          }
          return (
            <m.circle
              key={`n-${c.key}`}
              className={c.kind === "planned" ? styles.nodePlanned : styles.node}
              cx={LINE_X}
              cy={c.nodeY}
              r={c.kind === "planned" ? 6 : 7}
              initial={pop}
              animate={{ scale: 1 }}
              transition={popIn}
            />
          );
        })}
        {l.earlier.map((c) => (
          <circle key={`n-${c.key}`} className={styles.nodeOverdue} cx={CARD_LEFT - 12} cy={c.cardY + CARD_H / 2} r={5} />
        ))}
        {l.overflow.map((c) => (
          <circle key={`n-${c.key}`} className={styles.nodeOverflow} cx={LINE_X} cy={c.nodeY} r={5} />
        ))}

        {showNow && !allClear ? (
          <g>
            <circle cx={LINE_X} cy={l.nowY} r={34} fill={`url(#${glowId})`} />
            <circle className={styles.nowRing} cx={LINE_X} cy={l.nowY} r={6} />
            <circle className={styles.nowCore} cx={LINE_X} cy={l.nowY} r={5.5} />
          </g>
        ) : null}

        {comet > 0 ? (
          <m.g
            key={comet}
            initial={{ y: l.lineTop, opacity: 1 }}
            animate={{ y: l.lineEnd, opacity: [1, 1, 0] }}
            transition={{ duration: 1.2, ease: [0.4, 0, 0.2, 1] }}
          >
            <circle cx={LINE_X} cy={0} r={30} fill={`url(#${glowId})`} />
            <circle className={styles.comet} cx={LINE_X} cy={0} r={6} />
          </m.g>
        ) : null}
      </svg>

      {l.hours.map((h) =>
        showNow && !allClear && Math.abs(h.y - l.nowY) < 22 ? null : (
          <span key={h.t} className={styles.hour} style={{ top: h.y }} aria-hidden="true">
            {h.label}
          </span>
        ),
      )}

      {showNow && !allClear ? (
        <>
          <div className={styles.nowRule} style={{ top: l.nowY }} aria-hidden="true" />
          <div
            ref={nowRef}
            className={styles.nowLabel}
            style={{ top: l.nowY }}
            data-timeline-now={scrollToNow ? "" : undefined}
          >
            <span className="visually-hidden">Now, </span>
            {formatTime(plan.now, timeZone)}
          </div>
        </>
      ) : null}

      {l.earlier.length > 0 ? (
        <div className={[styles.zone, styles.zoneOver].join(" ")} style={{ top: l.earlierLabelY }}>
          From earlier days
        </div>
      ) : null}

      {l.overflow.length > 0 ? (
        <div className={[styles.zone, styles.zoneOver].join(" ")} style={{ top: l.overflowLabelY }}>
          <span>Over by {formatDuration(plan.overMinutes)}</span>
          {interactive && onMoveOverflow ? (
            <button type="button" className={styles.zoneButton} onClick={onMoveOverflow}>
              Move to tomorrow
            </button>
          ) : null}
        </div>
      ) : null}

      {plan.items.length === 0 && plan.earlier.length === 0 && plan.overflow.length === 0 ? (
        <div className={styles.empty} style={{ top: l.nowY + 28 }}>
          <p className={styles.emptyTitle}>Nothing on the line yet.</p>
          <p className={styles.emptyBody}>Add a task below. It gets a slot here, around the things you&apos;ve already planned.</p>
        </div>
      ) : null}

      {allClear ? (
        <m.p
          className={styles.clear}
          style={{ top: l.lineEnd - 17 }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.4, delay: comet > 0 ? 1 : 0 }}
        >
          All clear for today.
        </m.p>
      ) : null}

      <ol className={styles.cards} aria-label="Today's timeline">
        {cards.map((c, i) => {
          const done = c.kind === "done";
          const checked = done || completing[c.task.id] === true;
          const isNext = c.task.id === nextId && !checked;
          return (
            <m.li
              key={c.key}
              className={styles.card}
              data-kind={c.kind}
              data-next={isNext ? "true" : undefined}
              style={{ top: c.cardY }}
              initial={intro ? { opacity: 0, x: 12 } : false}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.25, ease: EASE_OUT, delay: intro ? Math.min(0.45, 0.12 + i * 0.035) : 0 }}
            >
              <Checkbox
                checked={checked}
                label={done ? `Mark "${c.task.title}" not done` : `Mark "${c.task.title}" done`}
                tone={c.kind === "overdue" || c.kind === "earlier" ? "overdue" : isNext ? "due" : "plain"}
                onToggle={interactive ? () => onToggle?.(c.task.id) : undefined}
                animate={animateChecks ?? interactive}
              />
              {interactive ? (
                <a className={styles.cardBody} href={`/tasks/${c.task.id}`} onClick={(e) => open(e, c.task.id)} draggable={false}>
                  <span className={styles.cardTime}>
                    {c.kind === "planned" ? <span className="visually-hidden">Suggested time </span> : null}
                    {cardTime(c, plan, timeZone)}
                  </span>
                  <span className={styles.cardTitle}>{c.task.title}</span>
                </a>
              ) : (
                <span className={styles.cardBody}>
                  <span className={styles.cardTime}>{cardTime(c, plan, timeZone)}</span>
                  <span className={styles.cardTitle}>{c.task.title}</span>
                </span>
              )}
              {interactive && (c.kind === "overdue" || c.kind === "earlier") ? (
                <button
                  type="button"
                  className={styles.cardAction}
                  onClick={() => onReschedule?.(c.task.id)}
                  aria-label={`Reschedule "${c.task.title}"`}
                >
                  Move
                </button>
              ) : null}
              {interactive && isNext ? (
                <button
                  type="button"
                  className={styles.cardAction}
                  data-tone="start"
                  onClick={() => onFocus?.(c.task.id)}
                  aria-label={`Start focus on "${c.task.title}"`}
                  title="Start focus"
                >
                  <PlayIcon size={20} />
                </button>
              ) : null}
            </m.li>
          );
        })}
      </ol>
    </div>
  );
}
