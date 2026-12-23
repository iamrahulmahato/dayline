"use client";

import { AnimatePresence, m } from "motion/react";
import { Art } from "@/components/art";
import { ClockIcon, TrashIcon } from "@/components/icons";
import { LiveMark } from "@/components/live-mark";
import { OwnPresence } from "@/components/own-presence";
import { Checkbox } from "@/components/tasks/checkbox";
import { Button, IconButton } from "@/components/ui/controls";
import { Sheet } from "@/components/ui/sheet";
import { EASE_OUT, FADE_OUT } from "@/lib/motion";
import type { Task } from "@/lib/tasks";
import { addDays, dateKey, formatShortDay, formatTime } from "@/lib/time";
import { useActions } from "./actions";
import styles from "./review.module.css";
import { useApp, useTaskList } from "./store";

/** Open tasks from today and earlier, oldest first. */
export function useLeftOver(): Task[] {
  const tasks = useTaskList();
  const now = useApp((s) => s.now);
  const timeZone = useApp((s) => s.timeZone);
  const today = dateKey(now, timeZone);
  return tasks
    .filter((t) => t.status === "open" && t.due_on !== null && t.due_on <= today)
    .sort(
      (a, b) =>
        (a.due_on ?? "").localeCompare(b.due_on ?? "") ||
        (a.due_at ?? "~").localeCompare(b.due_at ?? "~") ||
        a.created_at.localeCompare(b.created_at),
    );
}

function when(task: Task, now: number, timeZone: string): string {
  const today = dateKey(now, timeZone);
  if (task.due_on && task.due_on < today) {
    return `From ${formatShortDay(task.due_on, today)}${task.due_at ? ` ${formatTime(Date.parse(task.due_at), timeZone)}` : ""}`;
  }
  if (task.due_at) {
    const due = Date.parse(task.due_at);
    return due < now ? `Was due ${formatTime(due, timeZone)}` : `Due ${formatTime(due, timeZone)}`;
  }
  return "Today";
}

/** The evening scene: the mascot dozing under the moon, or cheering when nothing is left. */
function Scene({ clear }: { clear: boolean }) {
  return (
    <div className={`${styles.scene} scope-vivid`} data-tone={clear ? "mint" : "lilac"} aria-hidden="true">
      <span className={styles.sceneMoon}>
        <Art kind={clear ? "trophy" : "moon"} size={84} />
      </span>
      <span className={styles.sceneMark}>
        <LiveMark size={54} pose={clear ? "cheer" : "stand"} mood={clear ? "happy" : "sleep"} />
      </span>
      <span className={styles.sceneStar} />
      <span className={styles.sceneStar} />
    </div>
  );
}

export function ReviewSheet({
  open,
  onClose,
  onSnooze,
}: {
  open: boolean;
  onClose: () => void;
  onSnooze: (id: string) => void;
}) {
  const left = useLeftOver();
  const actions = useActions();
  const now = useApp((s) => s.now);
  const timeZone = useApp((s) => s.timeZone);
  const completing = useApp((s) => s.completing);
  const tomorrow = addDays(dateKey(now, timeZone), 1);

  const footer =
    left.length > 0 ? (
      <>
        <Button variant="secondary" onClick={onClose} style={{ flex: "0 0 auto" }}>
          Close
        </Button>
        <Button
          variant="signal"
          style={{ flex: "1 1 auto" }}
          onClick={() => {
            actions.moveToDay(
              left.map((t) => t.id),
              tomorrow,
              "tomorrow",
            );
            onClose();
          }}
        >
          Move all to tomorrow
        </Button>
      </>
    ) : undefined;

  return (
    <Sheet open={open} onClose={onClose} title="Sort out what's left" footer={footer}>
      <Scene clear={left.length === 0} />
      {left.length === 0 ? (
        <div className={styles.clear}>
          <p className={styles.clearTitle}>All clear.</p>
          <p className={styles.lede}>Nothing is left over from today or earlier.</p>
          <div className={styles.clearAction}>
            <Button variant="primary" full onClick={onClose}>
              Back to the list
            </Button>
          </div>
        </div>
      ) : (
        <>
          <p className={styles.lede}>
            {left.length} still open. Move each one, finish it, or drop it, so tomorrow starts clean.
          </p>
          <ul className={styles.list}>
            <AnimatePresence initial={false}>
              {left.map((task) => (
                <m.li
                  key={task.id}
                  className={styles.item}
                  layout="position"
                  initial={false}
                  exit={{ opacity: 0, x: -24, transition: FADE_OUT }}
                  transition={{ layout: { duration: 0.32, ease: EASE_OUT } }}
                >
                  <OwnPresence>
                    <Checkbox
                      checked={completing[task.id] === true}
                      label={`Mark "${task.title}" done`}
                      onToggle={() => actions.toggle(task.id)}
                    />
                    <div className={styles.text}>
                      <span className={styles.title}>{task.title}</span>
                      <span className={styles.when}>{when(task, now, timeZone)}</span>
                    </div>
                    <div className={styles.choices}>
                      <button
                        type="button"
                        className={styles.action}
                        onClick={() => actions.moveToDay([task.id], tomorrow, "tomorrow")}
                        aria-label={`Move "${task.title}" to tomorrow`}
                      >
                        Tomorrow
                      </button>
                      <button
                        type="button"
                        className={styles.action}
                        onClick={() => onSnooze(task.id)}
                        aria-label={`Pick a time for "${task.title}"`}
                      >
                        <ClockIcon size={18} />
                        Later
                      </button>
                      <IconButton label={`Drop "${task.title}"`} onClick={() => actions.remove(task.id)}>
                        <TrashIcon size={20} />
                      </IconButton>
                    </div>
                  </OwnPresence>
                </m.li>
              ))}
            </AnimatePresence>
          </ul>
        </>
      )}
    </Sheet>
  );
}
