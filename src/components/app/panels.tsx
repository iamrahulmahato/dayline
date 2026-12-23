"use client";

import { useState } from "react";
import { TOP_LIMIT, type Task } from "@/lib/tasks";
import { dateKey, formatDayHeading } from "@/lib/time";
import { AllClear, EmptyState } from "./empty-state";
import styles from "./lists.module.css";
import type { Tab } from "./nav";
import { TodayTiles } from "./next-up";
import { useApp, useDoneGroups, useTaskList, useTodayView, useUpcomingGroups, useWeek } from "./store";
import { TaskList, type RowHandlers } from "./task-list";
import { TodayBanners } from "./today-banners";
import { TopThree } from "./top-three";
import { BiggerPicture, WeekStats } from "./week-stats";

export function TodayPanel({
  onReview,
  onFocus,
  onShowTab,
  ...handlers
}: RowHandlers & { onReview: () => void; onFocus: (id: string) => void; onShowTab: (tab: Tab) => void }) {
  const view = useTodayView();
  if (view.total === 0) return <EmptyState kind="today" />;
  const hasTop = view.top.length > 0;
  return (
    <div className={styles.panel}>
      <TodayTiles onOpen={handlers.onOpen} onFocus={onFocus} onShowTab={onShowTab} />
      <TodayBanners onReview={onReview} />
      {hasTop ? (
        <section aria-labelledby="top-heading">
          <h2 id="top-heading" className={styles.section}>
            Top {TOP_LIMIT}
          </h2>
          <TopThree tasks={view.top} {...handlers} />
        </section>
      ) : null}
      {view.rest.length > 0 ? (
        <section aria-labelledby="today-heading">
          <h2 id="today-heading" className={styles.section}>
            {hasTop ? "Also today" : "Today"}
          </h2>
          <TaskList tasks={view.rest} context="today" {...handlers} />
        </section>
      ) : null}
      {!hasTop && view.rest.length >= 4 ? (
        <p className={styles.subtle}>Open a task to add it to Top {TOP_LIMIT}. They stay at the top of the list.</p>
      ) : null}
      {view.open === 0 ? <AllClear /> : null}
    </div>
  );
}

export function UpcomingPanel(handlers: RowHandlers) {
  const groups = useUpcomingGroups();
  if (groups.length === 0) return <EmptyState kind="upcoming" />;
  return (
    <div className={styles.panel}>
      {groups.map((group) => (
        <section key={group.key} aria-labelledby={`up-${group.key}`}>
          <h2 id={`up-${group.key}`} className={styles.section}>
            {group.label}
          </h2>
          <TaskList tasks={group.tasks} context="upcoming" {...handlers} />
        </section>
      ))}
    </div>
  );
}

/**
 * The week up top (tap a day to see it), what you finished that day, what
 * the week was about, then anything older from the last two weeks.
 */
export function DonePanel(handlers: RowHandlers) {
  const days = useWeek();
  const groups = useDoneGroups();
  const tasks = useTaskList();
  const timeZone = useApp((s) => s.timeZone);
  const view = useTodayView();
  const [picked, setPicked] = useState<string | null>(null);
  const selected = picked && days.some((d) => d.key === picked) ? picked : view.today;

  const doneByDay: Record<string, Task[]> = {};
  const weekStart = days[0]?.key ?? view.today;
  for (const t of tasks) {
    if (t.status !== "done" || !t.completed_at) continue;
    const key = dateKey(Date.parse(t.completed_at), timeZone);
    if (key < weekStart) continue;
    (doneByDay[key] ??= []).push(t);
  }
  const dayTasks = (doneByDay[selected] ?? []).sort((a, b) => (b.completed_at ?? "").localeCompare(a.completed_at ?? ""));
  const weekTasks = Object.values(doneByDay).flat();
  const earlier = groups.filter((g) => g.key < weekStart);
  const heading = formatDayHeading(selected, view.today);

  return (
    <div className={styles.panel}>
      <WeekStats days={days} doneByDay={doneByDay} selected={selected} onSelect={setPicked} />
      {weekTasks.length === 0 && earlier.length === 0 ? <EmptyState kind="done" /> : null}
      {weekTasks.length > 0 ? (
        <section aria-labelledby="done-day">
          <h2 id="done-day" className={styles.section}>
            {heading === "Today" || heading === "Yesterday" ? `Done ${heading.toLowerCase()}` : `Done ${heading}`}
          </h2>
          {dayTasks.length > 0 ? (
            <TaskList tasks={dayTasks} context="done" {...handlers} />
          ) : (
            <p className={styles.subtle}>Nothing finished that day.</p>
          )}
        </section>
      ) : null}
      <BiggerPicture tasks={weekTasks} />
      {earlier.map((group) => (
        <section key={group.key} aria-labelledby={`done-${group.key}`}>
          <h2 id={`done-${group.key}`} className={styles.section}>
            {group.label}
          </h2>
          <TaskList tasks={group.tasks} context="done" {...handlers} />
        </section>
      ))}
    </div>
  );
}
