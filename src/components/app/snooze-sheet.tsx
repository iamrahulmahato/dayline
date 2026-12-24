"use client";

import { useState } from "react";
import { Button } from "@/components/ui/controls";
import { Sheet } from "@/components/ui/sheet";
import { dateKey, formatChoiceTime, isDateKey, snoozeChoices, zonedParts, zonedTimeToUtc } from "@/lib/time";
import { useActions } from "./actions";
import styles from "./sheets.module.css";
import { useApp } from "./store";

// Recomputed at the tap, so "In 1 hour" counts from now, not from the last render.
function freshChoice(id: string, timeZone: string) {
  return snoozeChoices(Date.now(), timeZone).find((c) => c.id === id);
}

export function SnoozeSheet({
  taskId,
  onClose,
  onSnoozed,
}: {
  taskId: string | null;
  onClose: () => void;
  onSnoozed?: () => void;
}) {
  return (
    <Sheet open={taskId !== null} onClose={onClose} title="Snooze until" zIndex={50}>
      {taskId ? <SnoozeOptions taskId={taskId} onClose={onClose} onSnoozed={onSnoozed} /> : null}
    </Sheet>
  );
}

function SnoozeOptions({ taskId, onClose, onSnoozed }: { taskId: string; onClose: () => void; onSnoozed?: () => void }) {
  const actions = useActions();
  const now = useApp((s) => s.now);
  const timeZone = useApp((s) => s.timeZone);
  const [custom, setCustom] = useState(false);
  const today = dateKey(now, timeZone);
  const [day, setDay] = useState(today);
  const [time, setTime] = useState(() => `${String(Math.min(23, zonedParts(now, timeZone).hour + 2)).padStart(2, "0")}:00`);
  const choices = snoozeChoices(now, timeZone);

  function pick(until: number) {
    onClose();
    onSnoozed?.();
    actions.snooze(taskId, until);
  }

  function pickChoice(id: string) {
    const fresh = freshChoice(id, timeZone);
    if (fresh) pick(fresh.until);
  }

  const match = /^(\d{2}):(\d{2})$/.exec(time);
  const customUntil = isDateKey(day) && match ? zonedTimeToUtc(day, Number(match[1]), Number(match[2]), timeZone) : null;

  return (
    <>
      <ul className={styles.options}>
        {choices.map((choice) => (
          <li key={choice.id}>
            <button type="button" className={styles.option} onClick={() => pickChoice(choice.id)}>
              <span>{choice.label}</span>
              <span className={styles.optionTime}>{formatChoiceTime(choice.until, now, timeZone)}</span>
            </button>
          </li>
        ))}
        <li>
          <button type="button" className={styles.option} aria-expanded={custom} onClick={() => setCustom((v) => !v)}>
            <span>Pick a time</span>
          </button>
        </li>
      </ul>
      {custom ? (
        <div className={styles.group}>
          <div className={styles.pickers}>
            <input type="date" aria-label="Day" value={day} min={today} onChange={(e) => setDay(e.target.value)} />
            <input type="time" aria-label="Time" value={time} step={300} onChange={(e) => setTime(e.target.value)} />
          </div>
          <div className={styles.group}>
            <Button
              variant="signal"
              full
              disabled={customUntil === null || customUntil <= now}
              onClick={() => customUntil && pick(customUntil)}
            >
              Snooze
            </Button>
          </div>
        </div>
      ) : null}
    </>
  );
}
