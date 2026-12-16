"use client";

import { AnimatePresence, m } from "motion/react";
import type { Ref } from "react";
import { OwnPresence } from "@/components/own-presence";
import { SwipeRow } from "@/components/tasks/swipe-row";
import { TaskRow } from "@/components/tasks/task-row";
import rowStyles from "@/components/tasks/rows.module.css";
import { EASE_IN, EASE_OUT, FADE_OUT } from "@/lib/motion";
import type { ListContext, Task } from "@/lib/tasks";
import { useActions } from "./actions";
import { useApp } from "./store";

export type RowHandlers = {
  onOpen: (id: string) => void;
  onSnooze: (id: string) => void;
};

const LAYOUT = { duration: 0.32, ease: EASE_OUT } as const;

/** A row wired to the store: tap to open, check to complete, swipe for shortcuts. */
export function ConnectedRow({ task, context, onOpen, onSnooze }: { task: Task; context: ListContext } & RowHandlers) {
  const completing = useApp((s) => s.completing[task.id] === true);
  const now = useApp((s) => s.now);
  const timeZone = useApp((s) => s.timeZone);
  const actions = useActions();
  const open = task.status === "open";

  return (
    <SwipeRow
      disabled={!open || completing}
      onSwipeRight={open ? () => actions.complete(task.id) : undefined}
      onSwipeLeft={open ? () => onSnooze(task.id) : undefined}
      onHaptic={() => actions.haptic(8)}
    >
      <TaskRow
        task={task}
        context={context}
        now={now}
        timeZone={timeZone}
        completing={completing}
        onToggle={() => actions.toggle(task.id)}
        onOpen={() => onOpen(task.id)}
      />
    </SwipeRow>
  );
}

/**
 * AnimatePresence in popLayout mode measures its direct children through a
 * ref, so this component passes the ref on to the list item.
 */
function ListItem({
  task,
  context,
  ref,
  ...handlers
}: { task: Task; context: ListContext; ref?: Ref<HTMLLIElement> } & RowHandlers) {
  const leaving = useApp((s) => s.leaving[task.id] === true);
  return (
    <m.li
      ref={ref}
      layout="position"
      className={rowStyles.item}
      initial={false}
      animate={leaving ? { x: "-100%", opacity: 0 } : { x: 0, opacity: 1 }}
      exit={{ opacity: 0, transition: FADE_OUT }}
      transition={{
        layout: LAYOUT,
        default: leaving ? { duration: 0.26, ease: EASE_IN } : { duration: 0.2, ease: EASE_OUT },
      }}
    >
      <OwnPresence>
        <ConnectedRow task={task} context={context} {...handlers} />
      </OwnPresence>
    </m.li>
  );
}

export function TaskList({
  tasks,
  context,
  label,
  ...handlers
}: { tasks: Task[]; context: ListContext; label?: string } & RowHandlers) {
  return (
    <ul className={rowStyles.list} aria-label={label}>
      <AnimatePresence initial={false} mode="popLayout">
        {tasks.map((task) => (
          <ListItem key={task.id} task={task} context={context} {...handlers} />
        ))}
      </AnimatePresence>
    </ul>
  );
}
