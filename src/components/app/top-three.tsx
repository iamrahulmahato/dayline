"use client";

import { m, Reorder, useDragControls } from "motion/react";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import rowStyles from "@/components/tasks/rows.module.css";
import { DURATION, EASE_OUT, SPRING } from "@/lib/motion";
import type { Task } from "@/lib/tasks";
import { useActions } from "./actions";
import { useApp } from "./store";
import { ConnectedRow, type RowHandlers } from "./task-list";

const LONG_PRESS_MS = 350;
const MOVE_TOLERANCE = 8;

function TopItem({
  task,
  onLift,
  onDrop,
  ...handlers
}: { task: Task; onLift: () => void; onDrop: () => void } & RowHandlers) {
  const controls = useDragControls();
  const actions = useActions();
  const ref = useRef<HTMLLIElement>(null);
  const [lifted, setLifted] = useState(false);
  const liftedRef = useRef(false);
  const press = useRef<{ x: number; y: number; timer: ReturnType<typeof setTimeout> } | null>(null);

  // While a row is lifted, stop the page from scrolling under the finger.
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
      className={[rowStyles.item, lifted ? rowStyles.lifted : ""].join(" ")}
      style={{ position: "relative", zIndex: lifted ? 5 : 0 }}
      animate={{ scale: lifted ? 1.02 : 1 }}
      transition={{ scale: { duration: DURATION.small, ease: EASE_OUT }, layout: SPRING }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={settle}
      onPointerCancel={settle}
      onDragEnd={settle}
      onContextMenu={(e) => e.preventDefault()}
    >
      <m.span
        className={rowStyles.lift}
        aria-hidden="true"
        initial={false}
        animate={{ opacity: lifted ? 1 : 0 }}
        transition={{ duration: DURATION.small, ease: EASE_OUT }}
      />
      <ConnectedRow task={task} context="today" {...handlers} />
    </Reorder.Item>
  );
}

/** The day's Top 3. Long-press a row, then drag to reorder. */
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

  return (
    <Reorder.Group
      as="ol"
      axis="y"
      values={order}
      onReorder={(next) => {
        orderRef.current = next;
        setOrder(next);
      }}
      className={rowStyles.list}
      aria-label="Top 3. Long-press a task, then drag to reorder."
    >
      {order.map((id) => {
        const task = byId[id];
        if (!task || task.status !== "open") return null;
        return (
          <TopItem
            key={id}
            task={task}
            onLift={() => setDragging(true)}
            onDrop={() => {
              setDragging(false);
              const next = orderRef.current;
              if (next.join(",") !== key) actions.setTopOrder(next);
            }}
            {...handlers}
          />
        );
      })}
    </Reorder.Group>
  );
}
