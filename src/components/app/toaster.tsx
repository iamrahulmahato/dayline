"use client";

import { AnimatePresence, m } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { AnimatedClockIcon } from "@/components/animated-icons";
import { OwnPresence } from "@/components/own-presence";
import { EASE_OUT, FADE_OUT } from "@/lib/motion";
import { useActions } from "./actions";
import { useApp } from "./store";
import styles from "./toaster.module.css";

function DrawnCheck() {
  return (
    <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <m.path
        d="M5.5 12.5l4 4 9-9.5"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.2, ease: EASE_OUT, delay: 0.05 }}
      />
    </svg>
  );
}

function iconFor(message: string) {
  if (message.startsWith("Marked done")) return <DrawnCheck />;
  if (message.startsWith("Snoozed")) return <AnimatedClockIcon size={20} turn={1} />;
  return null;
}

export function Toaster() {
  const toasts = useApp((s) => s.toasts);
  const { dismissToast } = useActions();
  const toast = toasts[toasts.length - 1];
  const [paused, setPaused] = useState(false);
  const remaining = useRef(0);
  const started = useRef(0);

  useEffect(() => {
    if (toast) remaining.current = toast.duration;
  }, [toast]);

  useEffect(() => {
    if (!toast || paused) return;
    started.current = Date.now();
    const timer = setTimeout(() => dismissToast(toast.id), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current -= Date.now() - started.current;
    };
  }, [toast, paused, dismissToast]);

  return (
    <div className={styles.region} role="status" aria-live="polite">
      <AnimatePresence initial={false}>
        {toast ? (
          <m.div
            key={toast.id}
            className={styles.toast}
            initial={{ y: 16, opacity: 0 }}
            animate={{ y: 0, opacity: 1, transition: { duration: 0.2, ease: EASE_OUT } }}
            exit={{ y: 8, opacity: 0, transition: FADE_OUT }}
            onPointerEnter={() => setPaused(true)}
            onPointerLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={() => setPaused(false)}
          >
            <OwnPresence>
            {iconFor(toast.message) ? <span className={styles.icon}>{iconFor(toast.message)}</span> : null}
            </OwnPresence>
            <span className={styles.message}>{toast.message}</span>
            {toast.action ? (
              <button
                type="button"
                className={styles.action}
                onClick={() => {
                  toast.action?.run();
                  dismissToast(toast.id);
                }}
              >
                {toast.action.label}
              </button>
            ) : null}
          </m.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
