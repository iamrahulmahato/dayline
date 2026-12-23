"use client";

import {
  animate,
  m,
  Reorder,
  useDragControls,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "motion/react";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { Art } from "@/components/art";
import { Checkbox } from "@/components/tasks/checkbox";
import { StrikeTitle } from "@/components/tasks/task-row";
import { CATEGORY_TONE, categoryFor, type Tone } from "@/lib/category";
import { EASE_IN, SPRING } from "@/lib/motion";
import { isDueSoon, isOverdue, taskMeta, type Task } from "@/lib/tasks";
import { dateKey } from "@/lib/time";
import { useActions } from "./actions";
import { useApp } from "./store";
import type { RowHandlers } from "./task-list";
import styles from "./ticket.module.css";

const LONG_PRESS_MS = 350;
const MOVE_TOLERANCE = 8;
/** How far a ticket travels (after the rubber band) before letting go throws it. */
const COMMIT = 72;
/** Each ticket in the pile sits a little crooked. Its color comes from what the task is about. */
const TILTS = [-2.4, 1.8, -1.4];
const SPARE_TONES: Tone[] = ["lilac", "butter", "peach", "mint", "rose", "sky"];

/** A color per ticket: the task's own, unless a ticket above already has it. */
function pileTones(tasks: Task[]): Tone[] {
  const used = new Set<Tone>();
  return tasks.map((t) => {
    const own = CATEGORY_TONE[categoryFor(t.title)];
    const tone = used.has(own) ? (SPARE_TONES.find((s) => !used.has(s)) ?? own) : own;
    used.add(tone);
    return tone;
  });
}
const PRIORITY_LABEL = { high: "High priority", medium: "Medium priority", low: "" } as const;

/**
 * One of the day's Top 3 as a bold ticket: its picture, title, time, and
 * steps as a dashed bar. Throw it right to finish it, left to snooze it.
 * Checking it stamps it Done and throws it off the pile.
 */
function Ticket({
  task,
  index,
  tone: color,
  lifted,
  onOpen,
  onSnooze,
}: { task: Task; index: number; tone: Tone; lifted: boolean } & RowHandlers) {
  const completing = useApp((s) => s.completing[task.id] === true);
  const now = useApp((s) => s.now);
  const timeZone = useApp((s) => s.timeZone);
  const actions = useActions();
  const reduce = useReducedMotion() ?? false;
  const x = useMotionValue(0);
  const scale = useMotionValue(1);
  const opacity = useMotionValue(1);
  const rotate = useTransform(x, [-260, 0, 260], [-14, 0, 14]);
  const kind = categoryFor(task.title);
  const doneStamp = useTransform(x, [0, 28, COMMIT], [0, 0.3, 1]);
  const laterStamp = useTransform(x, [-COMMIT, -28, 0], [1, 0.3, 0]);
  const dragged = useRef(false);
  const armed = useRef(false);

  // Checked: a small jump, the Done stamp, then off the pile to the right.
  useEffect(() => {
    if (!completing) {
      void animate(x, 0, SPRING);
      void animate(opacity, 1, { duration: 0.2 });
      return;
    }
    if (reduce) {
      const fade = animate(opacity, 0, { duration: 0.2, delay: 0.3 });
      return () => fade.stop();
    }
    const jump = animate(scale, [1, 1.05, 0.98, 1], { duration: 0.3, ease: "easeOut" });
    const fly = animate(x, 560, { delay: 0.24, duration: 0.42, ease: EASE_IN });
    const fade = animate(opacity, 0, { delay: 0.42, duration: 0.22 });
    return () => {
      jump.stop();
      fly.stop();
      fade.stop();
    };
  }, [completing, reduce, x, scale, opacity]);

  const today = dateKey(now, timeZone);
  const tone = isOverdue(task, now, today) ? "overdue" : isDueSoon(task, now) ? "due" : "plain";
  const meta = taskMeta(task, "today", now, timeZone).filter((p) => !p.text.endsWith(" steps"));
  const stepsDone = task.steps.filter((s) => s.done).length;

  function open(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    onOpen(task.id);
  }

  return (
    <div
      className={styles.tilt}
      data-lifted={lifted ? "true" : undefined}
      style={{ "--tilt": `${TILTS[index % TILTS.length]}deg` } as CSSProperties}
    >
      <m.div
        className={`${styles.ticket} scope-vivid`}
        data-tone={color}
        style={{ x, rotate, scale, opacity }}
        drag={completing ? false : "x"}
        dragDirectionLock
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.55}
        onPointerDownCapture={() => {
          dragged.current = false;
        }}
        onClickCapture={(e) => {
          // A throw that ends over the ticket shouldn't also open it.
          if (dragged.current) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
        onDragStart={() => {
          dragged.current = true;
          armed.current = false;
        }}
        onDrag={() => {
          const past = Math.abs(x.get()) >= COMMIT;
          if (past !== armed.current) {
            armed.current = past;
            if (past) actions.haptic(8);
          }
        }}
        onDragEnd={(_, info) => {
          const dx = x.get();
          const fast = Math.abs(info.velocity.x) > 700 && Math.abs(info.offset.x) > 50;
          if (dx > 0 && (dx >= COMMIT || fast) && info.velocity.x >= -200) actions.complete(task.id);
          else if (dx < 0 && (dx <= -COMMIT || fast) && info.velocity.x <= 200) onSnooze(task.id);
        }}
      >
        <span className={styles.big} aria-hidden="true">
          {index + 1}
        </span>
        <m.span className={styles.stamp} data-kind="done" style={{ opacity: doneStamp }} aria-hidden="true">
          Done
        </m.span>
        <m.span className={styles.stamp} data-kind="later" style={{ opacity: laterStamp }} aria-hidden="true">
          Later
        </m.span>
        <div className={styles.head}>
          <span className={styles.plate} aria-hidden="true">
            <m.span
              className={styles.plateArt}
              initial={false}
              animate={completing && !reduce ? { scale: [1, 1.28, 1], rotate: [0, -14, 0] } : { scale: 1, rotate: 0 }}
              transition={{ duration: 0.42, ease: "easeOut" }}
            >
              <Art kind={kind} size={42} />
            </m.span>
          </span>
          {task.priority === "high" ? (
            <span className={styles.flag} aria-hidden="true">
              High
            </span>
          ) : null}
          <Checkbox
            size="lg"
            checked={completing}
            onToggle={() => actions.toggle(task.id)}
            tone={tone}
            label={`Mark "${task.title}" done`}
          />
        </div>
        <a className={styles.body} href={`/tasks/${task.id}`} onClick={open} draggable={false}>
          <StrikeTitle text={task.title} striking={completing} className={styles.title} />
          {task.priority !== "low" ? <span className="visually-hidden">{PRIORITY_LABEL[task.priority]}</span> : null}
          {meta.length > 0 ? (
            <span className={styles.meta}>
              {meta.map((part) => (
                <span key={part.text} className={styles.metaPart} data-tone={part.tone}>
                  {part.text}
                </span>
              ))}
            </span>
          ) : null}
        </a>
        {task.steps.length > 0 ? (
          <div className={styles.steps} aria-hidden="true">
            <span className={styles.stepBar}>
              {task.steps.slice(0, 12).map((step, i) => (
                <span
                  key={step.id}
                  className={styles.stepSeg}
                  data-done={step.done ? "true" : undefined}
                  style={{ "--i": i } as CSSProperties}
                />
              ))}
            </span>
            <span className={styles.stepLabel}>
              {stepsDone} of {task.steps.length} steps
            </span>
          </div>
        ) : null}
      </m.div>
    </div>
  );
}

function TopItem({
  task,
  index,
  tone,
  onLift,
  onDrop,
  ...handlers
}: { task: Task; index: number; tone: Tone; onLift: () => void; onDrop: () => void } & RowHandlers) {
  const controls = useDragControls();
  const actions = useActions();
  const ref = useRef<HTMLLIElement>(null);
  const [lifted, setLifted] = useState(false);
  const liftedRef = useRef(false);
  const press = useRef<{ x: number; y: number; timer: ReturnType<typeof setTimeout> } | null>(null);

  // While a ticket is lifted, stop the page from scrolling under the finger.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const block = (e: TouchEvent) => {
      if (liftedRef.current && e.cancelable) e.preventDefault();
    };
    el.addEventListener("touchmove", block, { passive: false });
    return () => el.removeEventListener("touchmove", block);
  }, []);

  function cancelPress() {
    if (press.current) clearTimeout(press.current.timer);
    press.current = null;
  }

  function onPointerDown(event: ReactPointerEvent<HTMLLIElement>) {
    if (event.button !== 0 || (event.target as HTMLElement).closest('[role="checkbox"]')) return;
    const start = event;
    cancelPress();
    press.current = {
      x: event.clientX,
      y: event.clientY,
      timer: setTimeout(() => {
        press.current = null;
        liftedRef.current = true;
        setLifted(true);
        actions.haptic(12);
        onLift();
        controls.start(start);
      }, LONG_PRESS_MS),
    };
  }

  function onPointerMove(event: ReactPointerEvent<HTMLLIElement>) {
    const p = press.current;
    if (p && Math.hypot(event.clientX - p.x, event.clientY - p.y) > MOVE_TOLERANCE) cancelPress();
  }

  function settle() {
    cancelPress();
    if (!liftedRef.current) return;
    liftedRef.current = false;
    setLifted(false);
    onDrop();
  }

  return (
    <Reorder.Item
      ref={ref}
      as="li"
      value={task.id}
      dragListener={false}
      dragControls={controls}
      className={styles.item}
      style={{ position: "relative", zIndex: lifted ? 5 : index }}
      transition={{ layout: SPRING }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={settle}
      onPointerCancel={settle}
      onDragEnd={settle}
      onContextMenu={(e) => e.preventDefault()}
    >
      <Ticket task={task} index={index} tone={tone} lifted={lifted} {...handlers} />
    </Reorder.Item>
  );
}

/** The day's Top 3, as a pile of tickets. Long-press one, then drag to reorder. */
export function TopThree({ tasks, ...handlers }: { tasks: Task[] } & RowHandlers) {
  const actions = useActions();
  const ids = tasks.map((t) => t.id);
  const key = ids.join(",");
  const [order, setOrder] = useState(ids);
  const [syncedKey, setSyncedKey] = useState(key);
  const [dragging, setDragging] = useState(false);
  const orderRef = useRef(order);
  const byId = useApp((s) => s.tasks);

  // Follow the store, except mid-drag.
  if (!dragging && key !== syncedKey) {
    setSyncedKey(key);
    setOrder(ids);
  }

  useEffect(() => {
    orderRef.current = order;
  }, [order]);

  const shown = order.filter((id) => byId[id]?.status === "open");
  // Colors follow the tasks in the store's order, so they don't swap mid-drag.
  const tones = pileTones(tasks);
  const toneById = new Map(ids.map((id, i) => [id, tones[i]]));

  return (
    <Reorder.Group
      as="ol"
      axis="y"
      values={order}
      onReorder={(next) => {
        orderRef.current = next;
        setOrder(next);
      }}
      className={styles.stack}
      aria-label="Top 3. Long-press a task, then drag to reorder."
    >
      {shown.map((id, index) => (
        <TopItem
          key={id}
          task={byId[id]}
          index={index}
          tone={toneById.get(id) ?? "peach"}
          onLift={() => setDragging(true)}
          onDrop={() => {
            setDragging(false);
            const next = orderRef.current;
            if (next.join(",") !== key) actions.setTopOrder(next);
          }}
          {...handlers}
        />
      ))}
    </Reorder.Group>
  );
}
