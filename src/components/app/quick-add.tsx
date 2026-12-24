"use client";

import { AnimatePresence, m } from "motion/react";
import { useEffect, useImperativeHandle, useMemo, useRef, useState, type FormEvent, type PointerEvent, type Ref } from "react";
import { ClockIcon, CloseIcon, MicIcon, PlusIcon, SunIcon } from "@/components/icons";
import { LiveMark } from "@/components/live-mark";
import { OwnPresence } from "@/components/own-presence";
import { Button, Chip, Chips } from "@/components/ui/controls";
import { FADE_IN, FADE_OUT, SPRING } from "@/lib/motion";
import { describeParsed, parsedDueAt, parseTask, type ParseKind } from "@/lib/parse";
import { addDays, dateKey, formatMomentCapitalized, isDateKey, zonedParts, zonedTimeToUtc } from "@/lib/time";
import { useActions } from "./actions";
import type { Tab } from "./nav";
import styles from "./quick-add.module.css";
import { listen, useSpeechSupported } from "./speech";
import { useApp } from "./store";

type When = "today" | "tomorrow" | "pick" | "none";

// Keeps the field focused, and the keyboard up, when a chip is tapped.
const keepFocus = (e: PointerEvent) => e.preventDefault();

const NO_SKIP: ReadonlySet<ParseKind> = new Set();

/** What the + in the bottom menu calls. */
export type QuickAddHandle = { open: () => void };

export function QuickAdd({
  tab,
  inert,
  onShowTab,
  handle,
  onOpenChange,
}: {
  tab: Tab;
  inert?: boolean;
  onShowTab: (tab: Tab) => void;
  handle?: Ref<QuickAddHandle>;
  onOpenChange?: (open: boolean) => void;
}) {
  const actions = useActions();
  const timeZone = useApp((s) => s.timeZone);
  const now = useApp((s) => s.now);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [when, setWhen] = useState<When>("today");
  const [pickDate, setPickDate] = useState("");
  const [pickTime, setPickTime] = useState("");
  const [ignored, setIgnored] = useState<ReadonlySet<ParseKind>>(NO_SKIP);
  const [listening, setListening] = useState(false);
  const stopListening = useRef<(() => void) | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const canListen = useSpeechSupported();
  const today = dateKey(now, timeZone);

  const parsed = useMemo(() => parseTask(title, now, timeZone, ignored), [title, now, timeZone, ignored]);
  const found = describeParsed(parsed, now, timeZone);
  const parsedDay = parsed.found.includes("day") || parsed.found.includes("time");

  useEffect(() => () => stopListening.current?.(), []);

  // Focus in the same tap as the + press, or iPhone won't open the keyboard.
  useImperativeHandle(handle, () => ({ open: () => inputRef.current?.focus() }), []);
  useEffect(() => {
    onOpenChange?.(open);
  }, [open, onOpenChange]);

  function expand() {
    if (open) return;
    setWhen(tab === "upcoming" ? "tomorrow" : "today");
    setOpen(true);
  }

  function collapse() {
    stopListening.current?.();
    setOpen(false);
    inputRef.current?.blur();
  }

  function choose(next: When) {
    if (next === "pick") {
      if (!isDateKey(pickDate)) {
        const nextHour = Math.min(23, zonedParts(now, timeZone).hour + 1);
        setPickDate(today);
        setPickTime(`${String(nextHour).padStart(2, "0")}:00`);
      }
      setWhen((w) => (w === "pick" ? "none" : "pick"));
      return;
    }
    setWhen((w) => (w === next ? "none" : next));
  }

  // Undo one thing the parser found. Its words stay in the title.
  function ignore(kind: ParseKind) {
    setIgnored((prev) => {
      const next = new Set(prev);
      next.add(kind);
      if (kind === "day" || kind === "time") {
        next.add("day");
        next.add("time");
      }
      return next;
    });
  }

  function resolve(): { due_on: string | null; due_at: string | null } {
    if (parsedDay && parsed.dueOn) {
      const at = parsedDueAt(parsed, timeZone);
      return { due_on: parsed.dueOn, due_at: at === null ? null : new Date(at).toISOString() };
    }
    if (when === "today") return { due_on: today, due_at: null };
    if (when === "tomorrow") return { due_on: addDays(today, 1), due_at: null };
    if (when === "pick" && isDateKey(pickDate)) {
      const time = /^(\d{2}):(\d{2})$/.exec(pickTime);
      if (!time) return { due_on: pickDate, due_at: null };
      const at = zonedTimeToUtc(pickDate, Number(time[1]), Number(time[2]), timeZone);
      return { due_on: pickDate, due_at: new Date(at).toISOString() };
    }
    return { due_on: null, due_at: null };
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    stopListening.current?.();
    const raw = title.trim().slice(0, 300);
    if (!raw) return;
    const text = (parsed.title || raw).slice(0, 300);
    const due = resolve();
    void actions.add({ title: text, ...due, estimate_minutes: parsed.estimate, priority: parsed.priority ?? undefined });
    const lands: Tab = due.due_on !== null && due.due_on <= today ? "today" : "upcoming";
    if (lands !== tab && !(tab === "timeline" && lands === "today")) {
      const where = due.due_on === null ? "Upcoming, under No date" : lands === "today" ? "Today" : "Upcoming";
      actions.toast(`Added to ${where}`, { label: "Show", run: () => onShowTab(lands) });
    }
    setTitle("");
    setPickDate("");
    setPickTime("");
    setIgnored(NO_SKIP);
    collapse();
  }

  function toggleListening() {
    if (listening) {
      stopListening.current?.();
      return;
    }
    expand();
    const before = title.trim();
    const stop = listen({
      onText: (heard) => setTitle(before ? `${before} ${heard}` : heard),
      onEnd: () => {
        setListening(false);
        stopListening.current = null;
      },
      onError: (reason) => {
        setListening(false);
        stopListening.current = null;
        actions.toast(
          reason === "denied"
            ? "Allow the microphone to add tasks by voice."
            : reason === "no-speech"
              ? "Didn't catch that. Try again."
              : "Voice input isn't working right now.",
        );
      },
    });
    if (stop) {
      stopListening.current = stop;
      setListening(true);
    }
  }

  const picked =
    when === "pick" && isDateKey(pickDate)
      ? /^\d{2}:\d{2}$/.test(pickTime)
        ? formatMomentCapitalized(
            zonedTimeToUtc(pickDate, Number(pickTime.slice(0, 2)), Number(pickTime.slice(3)), timeZone),
            now,
            timeZone,
          )
        : pickDate === today
          ? "Today"
          : null
      : null;

  return (
    <>
      <AnimatePresence>
        {open ? (
          <m.div
            key="scrim"
            className={styles.scrim}
            aria-hidden="true"
            onPointerDown={(e) => {
              e.preventDefault();
              collapse();
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: FADE_IN }}
            exit={{ opacity: 0, transition: FADE_OUT }}
          />
        ) : null}
      </AnimatePresence>
      <form
        className={styles.dock}
        data-open={open}
        onSubmit={submit}
        aria-label="Add a task"
        inert={inert || undefined}
        onKeyDown={(e) => {
          if (e.key === "Escape" && open) {
            e.preventDefault();
            collapse();
          }
        }}
      >
        <AnimatePresence initial={false}>
          {open ? (
            <m.div
              key="panel"
              className={styles.panel}
              initial={{ y: 48, opacity: 0 }}
              animate={{ y: 0, opacity: 1, transition: SPRING }}
              exit={{ y: 32, opacity: 0, transition: FADE_OUT }}
            >
              <OwnPresence>
                <div className={styles.sheetHead} aria-hidden="true">
                  <span className={styles.grabber} />
                  <span className={styles.sheetTitle}>New task</span>
                  {/* The mascot looks down at the field and smiles once the parser reads something. */}
                  <LiveMark
                    size={34}
                    mood={found.length > 0 ? "happy" : listening ? "wide" : "idle"}
                    look={{ x: 0.2, y: 1 }}
                  />
                </div>
                {found.length > 0 ? (
                  <div className={styles.found} role="group" aria-label="Read from what you typed">
                    {found.map((f) => (
                      <m.button
                        key={f.kind}
                        type="button"
                        className={styles.foundChip}
                        onPointerDown={keepFocus}
                        onClick={() => ignore(f.kind)}
                        aria-label={`${f.label}. Remove`}
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={SPRING}
                      >
                        <span className={styles.foundDot} aria-hidden="true" />
                        <span className="tnum">{f.label}</span>
                        <CloseIcon size={16} />
                      </m.button>
                    ))}
                  </div>
                ) : null}
                {!parsedDay ? (
                  <Chips label="When">
                    <Chip pressed={when === "today"} onPointerDown={keepFocus} onClick={() => choose("today")}>
                      <SunIcon size={18} />
                      Today
                    </Chip>
                    <Chip pressed={when === "tomorrow"} onPointerDown={keepFocus} onClick={() => choose("tomorrow")}>
                      Tomorrow
                    </Chip>
                    <Chip pressed={when === "pick"} onPointerDown={keepFocus} onClick={() => choose("pick")}>
                      <ClockIcon size={18} />
                      <span className="tnum">{picked ?? "Pick time"}</span>
                    </Chip>
                  </Chips>
                ) : null}
                {!parsedDay && when === "pick" ? (
                  <div className={styles.pickers}>
                    <input
                      type="date"
                      aria-label="Day"
                      value={pickDate}
                      min={today}
                      onChange={(e) => setPickDate(e.target.value)}
                    />
                    <input
                      type="time"
                      aria-label="Time"
                      value={pickTime}
                      step={300}
                      onChange={(e) => setPickTime(e.target.value)}
                    />
                  </div>
                ) : null}
                {listening ? (
                  <p className={styles.hint} aria-live="polite">
                    Listening. Say the task, like &ldquo;call mom tomorrow at 6&rdquo;.
                  </p>
                ) : title.trim() === "" ? (
                  <p className={styles.hint}>Type it the way you&apos;d say it: Call mom tomorrow 6pm 15 min !high</p>
                ) : !parsedDay && when === "none" ? (
                  <p className={styles.hint}>No date. Find it in Upcoming, under No date.</p>
                ) : null}
              </OwnPresence>
            </m.div>
          ) : null}
        </AnimatePresence>
        <div className={styles.bar}>
          <div className={styles.field} data-mic={canListen ? "true" : undefined}>
            <PlusIcon />
            <input
              ref={inputRef}
              className={styles.input}
              type="text"
              placeholder="Add a task"
              aria-label="Add a task"
              value={title}
              maxLength={300}
              autoComplete="off"
              autoCorrect="on"
              autoCapitalize="sentences"
              spellCheck
              enterKeyHint="done"
              onFocus={expand}
              onChange={(e) => {
                setTitle(e.target.value);
                if (e.target.value === "") setIgnored(NO_SKIP);
              }}
            />
            {canListen ? (
              <button
                type="button"
                className={styles.mic}
                data-on={listening ? "true" : undefined}
                aria-label={listening ? "Stop listening" : "Add by voice"}
                aria-pressed={listening}
                onPointerDown={keepFocus}
                onClick={toggleListening}
              >
                {listening ? <span className={styles.micPulse} aria-hidden="true" /> : null}
                <MicIcon size={22} />
              </button>
            ) : null}
          </div>
          {open ? (
            <Button type="submit" variant="signal" className={styles.add} disabled={!title.trim()} onPointerDown={keepFocus}>
              Add
            </Button>
          ) : null}
        </div>
      </form>
    </>
  );
}
