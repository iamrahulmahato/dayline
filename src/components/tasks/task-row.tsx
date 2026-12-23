"use client";

import { m } from "motion/react";
import { useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { Art } from "@/components/art";
import { CATEGORY_TONE, categoryFor } from "@/lib/category";
import { EASE_OUT } from "@/lib/motion";
import { isDueSoon, isOverdue, taskMeta, type ListContext, type Task } from "@/lib/tasks";
import { dateKey } from "@/lib/time";
import { Checkbox } from "./checkbox";
import styles from "./rows.module.css";

type Line = { top: number; left: number; width: number };

/** The title, with a strike line drawn across each wrapped line when `striking`. */
export function StrikeTitle({
  text,
  striking,
  className = styles.title,
}: {
  text: string;
  striking: boolean;
  className?: string;
}) {
  const outer = useRef<HTMLSpanElement>(null);
  const inner = useRef<HTMLSpanElement>(null);
  const [lines, setLines] = useState<Line[]>([]);

  useLayoutEffect(() => {
    if (!striking || !outer.current || !inner.current) return;
    const box = outer.current.getBoundingClientRect();
    const rects = Array.from(inner.current.getClientRects()).filter((r) => r.top - box.top < box.height - 4);
    // Measuring after layout is the point of this effect.
    setLines(
      rects.map((r) => ({
        top: r.top - box.top + r.height / 2,
        left: r.left - box.left,
        width: r.width,
      })),
    );
  }, [striking]);

  return (
    <span ref={outer} className={className}>
      <span ref={inner}>{text}</span>
      {striking
        ? lines.map((l, i) => (
            <m.span
              key={i}
              aria-hidden="true"
              className={styles.strike}
              style={{ top: l.top, left: l.left, width: l.width }}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.25, ease: EASE_OUT, delay: 0.08 + i * 0.05 }}
            />
          ))
        : null}
    </span>
  );
}

export type TaskRowProps = {
  task: Task;
  context: ListContext;
  now: number;
  timeZone: string;
  /** Checked but not yet moved to Done. */
  completing?: boolean;
  onToggle?: () => void;
  onOpen?: () => void;
  animateCheck?: boolean;
};

const PRIORITY_LABEL = { high: "High priority", medium: "Medium priority", low: "" } as const;

export function TaskRow({
  task,
  context,
  now,
  timeZone,
  completing = false,
  onToggle,
  onOpen,
  animateCheck = true,
}: TaskRowProps) {
  const done = task.status === "done";
  const checked = done || completing;
  const meta = taskMeta(task, context, now, timeZone);
  const today = dateKey(now, timeZone);
  const tone = !checked && isOverdue(task, now, today) ? "overdue" : !checked && isDueSoon(task, now) ? "due" : "plain";

  function open(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    onOpen?.();
  }

  const kind = categoryFor(task.title);

  return (
    <div className={[styles.row, done ? styles.done : ""].join(" ")}>
      <span className={styles.tile} data-tone={CATEGORY_TONE[kind]} aria-hidden="true">
        <m.span
          className={styles.tileArt}
          initial={false}
          animate={checked && animateCheck ? { scale: [1, 1.22, 1], rotate: [0, -10, 0] } : { scale: 1, rotate: 0 }}
          transition={{ duration: 0.42, ease: EASE_OUT }}
        >
          <Art kind={kind} size={36} />
        </m.span>
      </span>
      <a className={styles.body} href={`/tasks/${task.id}`} onClick={open} draggable={false}>
        <span className={styles.titleLine}>
          <StrikeTitle text={task.title} striking={completing} />
          {!done && task.priority !== "low" ? (
            <span className={[styles.mark, styles[`mark-${task.priority}`]].join(" ")}>
              <span className="visually-hidden">{PRIORITY_LABEL[task.priority]}</span>
            </span>
          ) : null}
        </span>
        {meta.length > 0 ? (
          <span className={styles.meta}>
            {meta.map((part) => (
              <span key={part.text} className={[styles.metaPart, styles[`tone-${part.tone}`] ?? ""].join(" ")}>
                {part.text}
              </span>
            ))}
          </span>
        ) : null}
      </a>
      <Checkbox
        checked={checked}
        onToggle={onToggle}
        tone={tone}
        animate={animateCheck}
        label={done ? `Mark "${task.title}" not done` : `Mark "${task.title}" done`}
      />
    </div>
  );
}
