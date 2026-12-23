"use client";

import { m, useMotionValue, useTransform } from "motion/react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { CloseIcon, PauseIcon, PlayIcon } from "@/components/icons";
import { LiveMark } from "@/components/live-mark";
import { Sparks } from "@/components/sparks";
import { Checkbox } from "@/components/tasks/checkbox";
import { Button, IconButton } from "@/components/ui/controls";
import { FADE_IN } from "@/lib/motion";
import { readTheme, syncThemeColor } from "@/lib/theme";
import { useActions } from "./actions";
import { elapsedMs, getFocusSession, setFocusSession, useFocusSession, type FocusSession } from "./focus-session";
import styles from "./focus.module.css";
import { useApp } from "./store";

const DEFAULT_MINUTES = 25;
const R = 120;
const C = 150;
const FIVE_MIN = 5 * 60_000;

function chime(ctx: AudioContext) {
  const t = ctx.currentTime;
  [880, 1318.5].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const at = t + i * 0.18;
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.12, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.6);
    osc.connect(gain).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + 0.65);
  });
}

function clock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/** Full-screen focus timer for one task. Opened at /focus/<id>. */
export default function FocusScreen({ taskId, onClose }: { taskId: string; onClose: () => void }) {
  const task = useApp((s) => s.tasks[taskId]);
  const actions = useActions();
  const stored = useFocusSession();
  const session = stored && stored.taskId === taskId ? stored : null;
  const titleId = useId();
  const progress = useMotionValue(0);
  const headX = useTransform(progress, (p) => C + R * Math.cos(p * Math.PI * 2 - Math.PI / 2));
  const headY = useTransform(progress, (p) => C + R * Math.sin(p * Math.PI * 2 - Math.PI / 2));
  const [remaining, setRemaining] = useState<number | null>(null);
  const [finishedAt, setFinishedAt] = useState<number | null>(null);
  const [burst, setBurst] = useState(0);
  const audio = useRef<AudioContext | null>(null);
  const finishedFor = useRef<string | null>(null);

  const open = task?.status === "open";
  const paused = session?.pausedAt != null;
  const finished = session !== null && finishedAt !== null;

  // Start a session for this task. One running for another task is saved first.
  useEffect(() => {
    if (!open) return;
    const current = getFocusSession();
    if (current && current.taskId === taskId) return;
    if (current) {
      const minutes = Math.round(elapsedMs(current, Date.now()) / 60_000);
      if (minutes >= 1) void actions.recordFocus(current.taskId, current.startedAt, minutes);
    }
    setFocusSession({
      taskId,
      startedAt: Date.now(),
      totalMs: (task?.estimate_minutes ?? DEFAULT_MINUTES) * 60_000,
      pausedAt: null,
      pausedMs: 0,
    });
  }, [open, taskId, task?.estimate_minutes, actions]);

  // The countdown. Runs every frame for a smooth ring; the digits change once a second.
  useEffect(() => {
    if (!session) return;
    let frame = 0;
    let shown = -1;
    const tick = () => {
      const now = Date.now();
      const elapsed = elapsedMs(session, now);
      const left = Math.max(0, session.totalMs - elapsed);
      progress.set(Math.min(1, elapsed / session.totalMs));
      const seconds = Math.ceil(left / 1000);
      if (seconds !== shown) {
        shown = seconds;
        setRemaining(seconds);
      }
      const key = `${session.startedAt}:${session.totalMs}`;
      if (left <= 0) {
        if (finishedFor.current !== key) {
          finishedFor.current = key;
          setFinishedAt(now);
          setBurst((b) => b + 1);
          actions.haptic(60);
          if (audio.current && document.visibilityState === "visible") chime(audio.current);
          if (document.visibilityState !== "visible" && "Notification" in window && Notification.permission === "granted") {
            void navigator.serviceWorker?.ready
              .then((reg) =>
                reg.showNotification("Focus time is up", {
                  body: task?.title ?? "",
                  tag: `focus-${taskId}`,
                  data: { url: `/focus/${taskId}` },
                }),
              )
              .catch(() => undefined);
          }
        }
        return;
      }
      if (session.pausedAt === null) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [session, progress, actions, task?.title, taskId]);

  // Keep the screen on while the timer runs.
  useEffect(() => {
    if (!session || paused || finished) return;
    type Lock = { release(): Promise<void> };
    const wake = (navigator as Navigator & { wakeLock?: { request(type: "screen"): Promise<Lock> } }).wakeLock;
    if (!wake) return;
    let lock: Lock | null = null;
    let stopped = false;
    const request = () => {
      wake
        .request("screen")
        .then((l) => {
          if (stopped) void l.release();
          else lock = l;
        })
        .catch(() => undefined);
    };
    request();
    const onVisible = () => {
      if (document.visibilityState === "visible" && !stopped) request();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", onVisible);
      void lock?.release().catch(() => undefined);
    };
  }, [session, paused, finished]);

  // Dark status bar and no page scroll behind the timer.
  useEffect(() => {
    const metas = document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]');
    for (const meta of metas) {
      if (meta.dataset.media === undefined) meta.dataset.media = meta.media;
      meta.media = "";
      meta.content = "#0e0e0d";
    }
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = overflow;
      syncThemeColor(readTheme());
    };
  }, []);

  const wakeAudio = useCallback(() => {
    if (audio.current) return;
    try {
      audio.current = new AudioContext();
    } catch {
      audio.current = null;
    }
  }, []);

  const save = useCallback(
    (s: FocusSession) => {
      const minutes = Math.round(elapsedMs(s, Date.now()) / 60_000);
      if (minutes >= 1) void actions.recordFocus(s.taskId, s.startedAt, minutes);
    },
    [actions],
  );

  const end = useCallback(() => {
    const s = getFocusSession();
    if (s && s.taskId === taskId) {
      save(s);
      setFocusSession(null);
    }
    onClose();
  }, [taskId, save, onClose]);

  function togglePause() {
    if (!session) return;
    wakeAudio();
    const now = Date.now();
    if (session.pausedAt !== null) {
      setFocusSession({ ...session, pausedMs: session.pausedMs + (now - session.pausedAt), pausedAt: null });
    } else {
      setFocusSession({ ...session, pausedAt: now });
    }
  }

  function addFive() {
    if (!session) return;
    wakeAudio();
    setFinishedAt(null);
    setFocusSession({ ...session, totalMs: session.totalMs + FIVE_MIN });
  }

  function finish() {
    if (session) {
      // At least a minute counts as focus when Done is tapped.
      const minutes = Math.max(1, Math.round(elapsedMs(session, Date.now()) / 60_000));
      void actions.recordFocus(session.taskId, session.startedAt, minutes);
      setFocusSession(null);
    }
    onClose();
    actions.complete(taskId);
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        end();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [end]);

  const state = finished ? "Time's up" : paused ? "Paused" : "Focusing";

  return (
    <m.div
      className={styles.focus}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={FADE_IN}
      onPointerDown={wakeAudio}
    >
      <div className={styles.inner}>
        <div className={styles.top}>
          <IconButton label="End focus" onClick={end}>
            <CloseIcon />
          </IconButton>
          <span className={styles.label}>FOCUS</span>
          <span style={{ width: 44 }} aria-hidden="true" />
        </div>

        {!task || !open ? (
          <div className={styles.missing}>
            <h2 id={titleId} className={styles.title} style={{ textAlign: "left" }}>
              {task ? "This task is done." : "Task not found."}
            </h2>
            <Button variant="primary" full onClick={onClose}>
              Back to the list
            </Button>
          </div>
        ) : (
          <>
            <div className={styles.center}>
              <div className={styles.ringWrap}>
                <svg className={styles.ring} viewBox="0 0 300 300" aria-hidden="true" focusable="false">
                  <defs>
                    <radialGradient id="focus-spot">
                      <stop offset="0%" stopColor="#ff6a33" stopOpacity="0.28" />
                      <stop offset="70%" stopColor="#ff6a33" stopOpacity="0.04" />
                      <stop offset="100%" stopColor="#ff6a33" stopOpacity="0" />
                    </radialGradient>
                  </defs>
                  <circle className={styles.spot} cx={C} cy={C} r={148} fill="url(#focus-spot)" />
                  <circle className={styles.track} cx={C} cy={C} r={R} />
                  {/* The wheel the mascot walks on: its marks turn while the timer runs. */}
                  <circle
                    className={styles.wheel}
                    data-on={!paused && !finished ? "true" : undefined}
                    cx={C}
                    cy={C}
                    r={R - 17}
                  />
                  <g transform={`rotate(-90 ${C} ${C})`}>
                    <m.circle className={styles.ringHalo} cx={C} cy={C} r={R} style={{ pathLength: progress }} />
                    <m.circle className={styles.ringGlow} cx={C} cy={C} r={R} style={{ pathLength: progress }} />
                    <m.circle className={styles.ringCore} cx={C} cy={C} r={R} style={{ pathLength: progress }} />
                  </g>
                  <m.circle className={styles.headGlow} cx={headX} cy={headY} r={14} />
                  <m.circle className={styles.head} cx={headX} cy={headY} r={6} />
                </svg>
                <div className={styles.readout}>
                  <span className={styles.time} role="timer" aria-live="off">
                    {remaining === null ? "--:--" : clock(remaining)}
                  </span>
                  <span className={styles.state} data-tone={finished ? "up" : undefined} aria-live="polite">
                    {state}
                  </span>
                </div>
                <div className={styles.walker} aria-hidden="true">
                  <LiveMark
                    size={62}
                    pose={finished ? "cheer" : paused ? "stand" : "walk"}
                    mood={finished ? "happy" : paused ? "sleep" : "idle"}
                    celebrate={finished ? burst : 0}
                  />
                </div>
                {burst > 0 ? <Sparks key={burst} count={22} distance={160} size={7} duration={1} /> : null}
              </div>
              <h2 id={titleId} className={styles.title}>
                {task.title}
              </h2>
              {task.steps.length > 0 ? (
                <ul className={styles.steps} aria-label="Steps">
                  {task.steps.slice(0, 5).map((step) => (
                    <li key={step.id} className={styles.step}>
                      <Checkbox
                        checked={step.done}
                        label={step.done ? `Mark step "${step.title}" not done` : `Mark step "${step.title}" done`}
                        onToggle={() =>
                          void actions.patchTask(task.id, {
                            steps: task.steps.map((s) => (s.id === step.id ? { ...s, done: !s.done } : s)),
                          })
                        }
                      />
                      <span className={step.done ? styles.stepDone : undefined}>{step.title}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>

            <div className={styles.controls}>
              <div className={styles.row}>
                <Button variant="secondary" onClick={togglePause} disabled={!session || finished}>
                  {paused ? <PlayIcon size={20} /> : <PauseIcon size={20} />}
                  {paused ? "Resume" : "Pause"}
                </Button>
                <Button variant="secondary" onClick={addFive} disabled={!session}>
                  +5 min
                </Button>
              </div>
              <Button variant="signal" full onClick={finish}>
                Done
              </Button>
            </div>
          </>
        )}
      </div>
    </m.div>
  );
}
