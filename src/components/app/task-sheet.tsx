"use client";

import { m } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Art } from "@/components/art";
import {
  CalendarIcon,
  ClockIcon,
  CloseIcon,
  FlagIcon,
  NoteIcon,
  PinIcon,
  PlayIcon,
  PlusIcon,
  StepsIcon,
  TimerIcon,
  TrashIcon,
} from "@/components/icons";
import { Checkbox } from "@/components/tasks/checkbox";
import { Button, Chip, Chips, IconButton, Segmented } from "@/components/ui/controls";
import { Sheet } from "@/components/ui/sheet";
import { canAddToCalendar, googleCalendarUrl, icsFileName, icsFor } from "@/lib/calendar";
import { CATEGORY_TONE, categoryFor } from "@/lib/category";
import { isOverdue, type Priority, type Step, type Task } from "@/lib/tasks";
import {
  addDays,
  dateKey,
  formatDayHeading,
  formatDuration,
  formatTime,
  isDateKey,
  zonedParts,
  zonedTimeToUtc,
} from "@/lib/time";
import { uuid } from "@/lib/uuid";
import { useActions } from "./actions";
import styles from "./sheets.module.css";
import { useApp } from "./store";

const ESTIMATES = [15, 30, 60, 120];
const PRIORITIES: { value: Priority; label: string }[] = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
];

export function TaskSheet({
  taskId,
  onClose,
  onSnooze,
  onFocus,
}: {
  taskId: string | null;
  onClose: () => void;
  onSnooze: (id: string) => void;
  onFocus: (id: string) => void;
}) {
  const task = useApp((s) => (taskId ? s.tasks[taskId] : undefined));
  const actions = useActions();
  const footer =
    task && task.status === "open" ? (
      <>
        <Button variant="secondary" onClick={() => onSnooze(task.id)}>
          Snooze
        </Button>
        <Button variant="secondary" onClick={() => onFocus(task.id)}>
          <PlayIcon size={18} />
          Focus
        </Button>
        <Button
          variant="signal"
          onClick={() => {
            onClose();
            actions.complete(task.id);
          }}
        >
          Done
        </Button>
      </>
    ) : task ? (
      <Button
        variant="primary"
        onClick={() => {
          actions.toggle(task.id);
          onClose();
        }}
      >
        Mark not done
      </Button>
    ) : undefined;

  return (
    <Sheet open={taskId !== null} onClose={onClose} title={task ? "Task" : "Task not found"} showTitle={!task} footer={footer}>
      {task ? (
        <TaskEditor key={task.id} task={task} onDeleted={onClose} />
      ) : (
        <div className={styles.missing}>
          <p>This task was deleted, or the link is from another account.</p>
          <div className={styles.group}>
            <Button variant="primary" full onClick={onClose}>
              Back to the list
            </Button>
          </div>
        </div>
      )}
    </Sheet>
  );
}

/** "today", "tomorrow", "yesterday", or "Monday 15 December". */
function dayLabel(key: string, today: string): string {
  const heading = formatDayHeading(key, today);
  return heading === "Today" || heading === "Tomorrow" || heading === "Yesterday" ? heading.toLowerCase() : heading;
}

function dueStatus(task: Task, now: number, timeZone: string): { text: string; overdue: boolean } {
  const today = dateKey(now, timeZone);
  if (task.status === "done" && task.completed_at) {
    const at = Date.parse(task.completed_at);
    return { text: `Done ${dayLabel(dateKey(at, timeZone), today)} at ${formatTime(at, timeZone)}`, overdue: false };
  }
  if (!task.due_on) return { text: "No date", overdue: false };
  const overdue = isOverdue(task, now, today);
  const time = task.due_at ? ` at ${formatTime(Date.parse(task.due_at), timeZone)}` : "";
  return { text: `${overdue ? "Was due" : "Due"} ${dayLabel(task.due_on, today)}${time}`, overdue };
}

function TaskEditor({ task, onDeleted }: { task: Task; onDeleted: () => void }) {
  const actions = useActions();
  const now = useApp((s) => s.now);
  const timeZone = useApp((s) => s.timeZone);
  const today = dateKey(now, timeZone);
  const [title, setTitle] = useState(task.title);
  const [notes, setNotes] = useState(task.notes);
  const [newStep, setNewStep] = useState("");
  const [showPickers, setShowPickers] = useState(
    task.due_on !== null && task.due_on !== today && task.due_on !== addDays(today, 1),
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  const latest = useRef({ title, notes, task });

  useEffect(() => {
    latest.current = { title, notes, task };
  });

  // Save unsaved text when the sheet closes.
  useEffect(
    () => () => {
      const { title: t, notes: n, task: current } = latest.current;
      const patch: Partial<Task> = {};
      if (t.trim() && t.trim() !== current.title) patch.title = t.trim();
      if (n !== current.notes) patch.notes = n;
      if (Object.keys(patch).length > 0) void actions.patchTask(current.id, patch);
    },
    [actions],
  );

  function commitTitle() {
    const next = title.trim().slice(0, 300);
    if (!next) setTitle(task.title);
    else if (next !== task.title) void actions.patchTask(task.id, { title: next });
  }

  function commitNotes() {
    if (notes !== task.notes) void actions.patchTask(task.id, { notes: notes.slice(0, 5000) });
  }

  function setDay(day: string | null) {
    if (day === null) {
      setShowPickers(false);
      void actions.patchTask(task.id, { due_on: null, due_at: null });
      return;
    }
    let dueAt: string | null = null;
    if (task.due_at) {
      const p = zonedParts(Date.parse(task.due_at), timeZone);
      dueAt = new Date(zonedTimeToUtc(day, p.hour, p.minute, timeZone)).toISOString();
    }
    void actions.patchTask(task.id, { due_on: day, due_at: dueAt });
  }

  function setTime(value: string) {
    const day = task.due_on ?? today;
    const match = /^(\d{2}):(\d{2})$/.exec(value);
    const dueAt = match ? new Date(zonedTimeToUtc(day, Number(match[1]), Number(match[2]), timeZone)).toISOString() : null;
    void actions.patchTask(task.id, { due_on: day, due_at: dueAt });
  }

  function setSteps(steps: Step[]) {
    void actions.patchTask(task.id, { steps });
  }

  function addStep() {
    const text = newStep.trim().slice(0, 200);
    if (!text || task.steps.length >= 50) return;
    setSteps([...task.steps, { id: uuid(), title: text, done: false }]);
    setNewStep("");
  }

  const status = dueStatus(task, now, timeZone);
  const whenValue = task.due_on === today ? "today" : task.due_on === addDays(today, 1) ? "tomorrow" : task.due_on ? "pick" : "none";
  const isOpen = task.status === "open";

  const kind = categoryFor(title);
  return (
    <>
      <div className={[styles.group, styles.hero, "scope-vivid"].join(" ")} data-tone={CATEGORY_TONE[kind]}>
        <span className={styles.heroShapes} aria-hidden="true">
          <span />
          <span />
        </span>
        <m.div
          key={kind}
          className={styles.heroArt}
          aria-hidden="true"
          initial={{ scale: 0.4, rotate: -18, y: 16, opacity: 0 }}
          animate={{ scale: 1, rotate: 0, y: 0, opacity: 1 }}
          transition={{ type: "spring", visualDuration: 0.55, bounce: 0.45, delay: 0.06 }}
        >
          <span className={styles.heroBob}>
            <Art kind={kind} size={96} />
          </span>
        </m.div>
        <textarea
          className={styles.titleInput}
          aria-label="Title"
          value={title}
          rows={1}
          maxLength={300}
          enterKeyHint="done"
          autoCapitalize="sentences"
          onChange={(e) => setTitle(e.target.value.replace(/\n/g, " "))}
          onBlur={commitTitle}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              e.currentTarget.blur();
            }
          }}
        />
        <p className={[styles.status, status.overdue ? styles.statusOverdue : ""].join(" ")}>{status.text}</p>
      </div>

      {isOpen ? (
        <div className={styles.group}>
          <p className={styles.label}>
            <CalendarIcon size={16} />
            When
          </p>
          <Chips label="When">
            <Chip pressed={whenValue === "today"} onClick={() => setDay(whenValue === "today" ? null : today)}>
              Today
            </Chip>
            <Chip
              pressed={whenValue === "tomorrow"}
              onClick={() => setDay(whenValue === "tomorrow" ? null : addDays(today, 1))}
            >
              Tomorrow
            </Chip>
            <Chip
              pressed={showPickers || whenValue === "pick"}
              aria-expanded={showPickers}
              onClick={() => setShowPickers((v) => !v)}
            >
              <ClockIcon size={18} />
              <span className="tnum">{task.due_at ? formatTime(Date.parse(task.due_at), timeZone) : "Pick time"}</span>
            </Chip>
            {task.due_on ? (
              <Chip onClick={() => setDay(null)} aria-label="Clear the date" title="Clear the date">
                <CloseIcon size={18} />
              </Chip>
            ) : null}
          </Chips>
          {showPickers ? (
            <div className={styles.pickers}>
              <input
                type="date"
                aria-label="Day"
                value={task.due_on ?? ""}
                onChange={(e) => (isDateKey(e.target.value) ? setDay(e.target.value) : undefined)}
              />
              <input
                type="time"
                aria-label="Time"
                step={300}
                value={task.due_at ? formatTime(Date.parse(task.due_at), timeZone) : ""}
                onChange={(e) => setTime(e.target.value)}
              />
            </div>
          ) : null}
        </div>
      ) : null}
      {canAddToCalendar(task) ? <AddToCalendar task={task} /> : null}

      <div className={styles.group}>
        <p className={styles.label}>
          <FlagIcon size={16} />
          Priority
        </p>
        <Segmented
          label="Priority"
          value={task.priority}
          options={PRIORITIES}
          onChange={(priority) => void actions.patchTask(task.id, { priority })}
        />
      </div>

      <div className={styles.group}>
        <p className={styles.label}>
          <TimerIcon size={16} />
          Estimate
        </p>
        <Chips label="Estimate">
          {ESTIMATES.map((minutes) => (
            <Chip
              key={minutes}
              pressed={task.estimate_minutes === minutes}
              onClick={() =>
                void actions.patchTask(task.id, {
                  estimate_minutes: task.estimate_minutes === minutes ? null : minutes,
                })
              }
            >
              <span className="tnum">{formatDuration(minutes)}</span>
            </Chip>
          ))}
        </Chips>
      </div>

      {isOpen ? (
        <div className={styles.group}>
          <Button variant="secondary" full onClick={() => actions.toggleTop(task.id)} aria-pressed={task.top_rank !== null}>
            <PinIcon size={20} />
            {task.top_rank !== null ? "Remove from Top 3" : "Add to Top 3"}
          </Button>
        </div>
      ) : null}

      <div className={styles.group}>
        <p className={styles.label}>
          <StepsIcon size={16} />
          Steps
          {task.steps.length > 0 ? (
            <span className="tnum">
              · {task.steps.filter((s) => s.done).length}/{task.steps.length}
            </span>
          ) : null}
        </p>
        <ul className={styles.steps}>
          {task.steps.map((step) => (
            <StepRow
              key={step.id}
              step={step}
              onChange={(next) => setSteps(task.steps.map((s) => (s.id === step.id ? next : s)))}
              onRemove={() => setSteps(task.steps.filter((s) => s.id !== step.id))}
            />
          ))}
          <li className={styles.addStep}>
            <PlusIcon size={20} />
            <input
              className={styles.stepInput}
              placeholder="Add a step"
              aria-label="Add a step"
              value={newStep}
              maxLength={200}
              enterKeyHint="done"
              autoCapitalize="sentences"
              onChange={(e) => setNewStep(e.target.value)}
              onBlur={addStep}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addStep();
                }
              }}
            />
          </li>
        </ul>
      </div>

      <div className={styles.group}>
        <label className={styles.label} htmlFor={`notes-${task.id}`}>
          <NoteIcon size={16} />
          Notes
        </label>
        <textarea
          id={`notes-${task.id}`}
          className={styles.notes}
          value={notes}
          placeholder="Anything that helps"
          maxLength={5000}
          onChange={(e) => setNotes(e.target.value)}
          onBlur={commitNotes}
        />
      </div>

      <div className={styles.group}>
        {confirmDelete ? (
          <>
            <p className={styles.confirmText}>Delete this task? You can undo for a few seconds.</p>
            <div className={styles.confirm}>
              <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
                Keep it
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  onDeleted();
                  actions.remove(task.id);
                }}
              >
                Delete
              </Button>
            </div>
          </>
        ) : (
          <Button variant="quiet" className={styles.quietAction} onClick={() => setConfirmDelete(true)}>
            <TrashIcon size={20} />
            Delete task
          </Button>
        )}
      </div>
    </>
  );
}

function StepRow({ step, onChange, onRemove }: { step: Step; onChange: (s: Step) => void; onRemove: () => void }) {
  const [text, setText] = useState(step.title);
  return (
    <li className={styles.step}>
      <Checkbox
        checked={step.done}
        label={step.done ? `Mark step "${step.title}" not done` : `Mark step "${step.title}" done`}
        onToggle={() => onChange({ ...step, done: !step.done })}
      />
      <input
        className={[styles.stepInput, step.done ? styles.stepDone : ""].join(" ")}
        aria-label="Step"
        value={text}
        maxLength={200}
        enterKeyHint="done"
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          const next = text.trim();
          if (!next) setText(step.title);
          else if (next !== step.title) onChange({ ...step, title: next });
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            e.currentTarget.blur();
          }
        }}
      />
      <IconButton label={`Remove step "${step.title}"`} onClick={onRemove}>
        <CloseIcon size={20} />
      </IconButton>
    </li>
  );
}

/**
 * The phone's own calendar rings the alarm, so the reminder works even with
 * the internet off. The file works with Apple, Samsung, and Outlook
 * calendars; Google Calendar gets a link instead.
 */
function AddToCalendar({ task }: { task: Task }) {
  const lead = useApp((s) => s.profile.remind_lead_minutes);
  const now = useApp((s) => s.now);
  const [saved, setSaved] = useState(false);

  function download() {
    const ics = icsFor(task, { leadMinutes: lead, appUrl: window.location.origin, now });
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = icsFileName(task);
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setSaved(true);
  }

  return (
    <div className={styles.group}>
      <p className={styles.label}>
        <CalendarIcon size={16} />
        Ring even when offline
      </p>
      <div className={styles.calendarRow}>
        <Button variant="secondary" onClick={download}>
          <CalendarIcon size={18} />
          Calendar app
        </Button>
        <Button
          variant="secondary"
          onClick={() => window.open(googleCalendarUrl(task, window.location.origin), "_blank", "noopener,noreferrer")}
        >
          Google Calendar
        </Button>
      </div>
      <p className={styles.calendarNote} aria-live="polite">
        {saved
          ? "Open the downloaded file to add it. Your calendar keeps the alarm, so it rings without internet."
          : "Your phone's calendar keeps the alarm, so this task rings on time even without internet."}
      </p>
    </div>
  );
}