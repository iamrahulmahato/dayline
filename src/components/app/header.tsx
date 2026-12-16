"use client";

import { AnimatePresence, m } from "motion/react";
import { useState, type MouseEvent, type ReactNode } from "react";
import { DURATION, EASE_OUT, SPRING } from "@/lib/motion";
import { TABS, type Tab } from "./nav";
import styles from "./header.module.css";

/** A count that rolls to its new value: up when it grows, down when it shrinks. */
export function RollingNumber({ value }: { value: number }) {
  const [last, setLast] = useState({ value, direction: 1 });
  if (last.value !== value) setLast({ value, direction: value > last.value ? 1 : -1 });
  const direction = last.value === value ? last.direction : value > last.value ? 1 : -1;
  return (
    <span className={styles.roll}>
      <AnimatePresence initial={false} mode="popLayout" custom={direction}>
        <m.span
          key={value}
          custom={direction}
          variants={{
            enter: (d: number) => ({ y: d > 0 ? "100%" : "-100%", opacity: 0 }),
            center: { y: 0, opacity: 1 },
            exit: (d: number) => ({ y: d > 0 ? "-100%" : "100%", opacity: 0 }),
          }}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ duration: DURATION.small, ease: EASE_OUT }}
        >
          {value}
        </m.span>
      </AnimatePresence>
    </span>
  );
}

export function ProgressLine({ value, label }: { value: number; label: string }) {
  const ratio = Math.max(0, Math.min(1, value));
  return (
    <div
      className={styles.track}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(ratio * 100)}
    >
      <m.div
        className={styles.fill}
        initial={false}
        animate={{ scaleX: ratio }}
        transition={{ duration: DURATION.sheet, ease: EASE_OUT }}
        style={{ originX: 0 }}
      />
      {/* A glowing head rides the end of the fill. */}
      <m.div
        className={styles.orbTrack}
        initial={false}
        animate={{ x: `${ratio * 100}%`, opacity: ratio > 0 ? 1 : 0 }}
        transition={{ duration: DURATION.sheet, ease: EASE_OUT }}
        aria-hidden="true"
      >
        <span className={styles.orb} data-progress-orb="" data-full={ratio >= 1 ? "true" : undefined} />
      </m.div>
    </div>
  );
}

export function Tabs({ active, onSelect }: { active: Tab | null; onSelect?: (tab: Tab) => void }) {
  function select(event: MouseEvent<HTMLAnchorElement>, tab: Tab) {
    if (!onSelect || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    onSelect(tab);
  }
  return (
    <nav className={styles.tabs} aria-label="Lists">
      {TABS.map((tab) => (
        <a
          key={tab.id}
          href={`/${tab.id}`}
          className={styles.tab}
          aria-current={active === tab.id ? "page" : undefined}
          onClick={(e) => select(e, tab.id)}
        >
          {tab.label}
          {active === tab.id ? <m.span layoutId="tab-underline" className={styles.underline} transition={SPRING} /> : null}
        </a>
      ))}
    </nav>
  );
}

export type HeaderViewProps = {
  title: string;
  meta: ReactNode;
  progress: number;
  progressLabel: string;
  initials: string;
  tab: Tab | null;
  onSelectTab?: (tab: Tab) => void;
  onOpenSettings?: () => void;
};

export function HeaderView({
  title,
  meta,
  progress,
  progressLabel,
  initials,
  tab,
  onSelectTab,
  onOpenSettings,
}: HeaderViewProps) {
  return (
    <>
      <header className={styles.header}>
        <div className={styles.top}>
          <div className={styles.heading}>
            <h1 className={styles.title}>{title}</h1>
            <p className={styles.meta}>{meta}</p>
          </div>
          <a
            href="/settings"
            className={styles.initials}
            aria-label={`Settings, ${initials}`}
            onClick={(e) => {
              if (!onOpenSettings || e.metaKey || e.ctrlKey || e.button !== 0) return;
              e.preventDefault();
              onOpenSettings();
            }}
          >
            <span aria-hidden="true">{initials}</span>
          </a>
        </div>
      </header>
      <div className={styles.bar}>
        <div className={styles.barInner}>
          <ProgressLine value={progress} label={progressLabel} />
          <Tabs active={tab} onSelect={onSelectTab} />
        </div>
      </div>
    </>
  );
}
