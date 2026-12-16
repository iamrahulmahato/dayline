"use client";

import { TOP_LIMIT } from "@/lib/tasks";
import { AllClear, EmptyState } from "./empty-state";
import { NextUp } from "./next-up";
import styles from "./lists.module.css";
import { useDoneGroups, useTodayView, useUpcomingGroups } from "./store";
import { TaskList, type RowHandlers } from "./task-list";
import { TodayBanners } from "./today-banners";
import { WeekStats } from "./week-stats";
import { TopThree } from "./top-three";

export function TodayPanel({
  onReview,
  onFocus,
  ...handlers
}: RowHandlers & { onReview: () => void; onFocus: (id: string) => void }) {
  const view = useTodayView();
  if (view.total === 0) return <EmptyState kind="today" />;
  const hasTop = view.top.length > 0;
  return (
    <div className={styles.panel}>
      <NextUp onOpen={handlers.onOpen} onFocus={onFocus} />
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
          <h2 id="today-heading" className={hasTop ? styles.section : "visually-hidden"}>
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

export function DonePanel(handlers: RowHandlers) {
  const groups = useDoneGroups();
  return (
    <div className={styles.panel}>
      <WeekStats />
      {groups.length === 0 ? <EmptyState kind="done" /> : null}
      {groups.map((group) => (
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
