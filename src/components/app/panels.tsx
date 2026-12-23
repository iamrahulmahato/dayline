"use client";

import { useEffect } from "react";
import { TOP_LIMIT, type Task } from "@/lib/tasks";
import { dateKey, formatDayHeading } from "@/lib/time";
import { AllClear, EmptyState } from "./empty-state";
import styles from "./lists.module.css";
import type { Tab } from "./nav";
import { TodayTiles } from "./next-up";
import { useApp, useDoneGroups, useStoreApi, useTaskList, useTodayView, useUpcomingGroups, useWeek } from "./store";
import { TaskList, type RowHandlers } from "./task-list";
import { TodayBanners } from "./today-banners";
import { TopThree } from "./top-three";
import { MonthGrid } from "./upcoming-calendar";
import { BiggerPicture, WeekStats, type OnTime } from "./week-stats";
import { WeekStrip } from "./week-strip";

function SectionTitle({ id, children, count }: { id: string; children: string; count?: number }) {
  return (
    <h2 id={id} className={styles.section}>
      {children}
      {count !== undefined && count > 0 ? (
        <span className={styles.sectionCount} aria-hidden="true">
          {count}
        </span>
      ) : null}
    </h2>
  );
}

export function TodayPanel({
  onReview,
  onFocus,
  onShowTab,
  ...handlers
}: RowHandlers & { onReview: () => void; onFocus: (id: string) => void; onShowTab: (tab: Tab) => void }) {
  const view = useTodayView();
  if (view.total === 0) {
    return (
      <div className={styles.panel}>
        <WeekStrip onShowTab={onShowTab} />
        <EmptyState kind="today" />
      </div>
    );
  }
  const hasTop = view.top.length > 0;
  return (
    <div className={styles.panel}>
      <WeekStrip onShowTab={onShowTab} />
      <TodayTiles onOpen={handlers.onOpen} onFocus={onFocus} onShowTab={onShowTab} />
      <TodayBanners onReview={onReview} />
      {hasTop ? (
        <section aria-labelledby="top-heading">
          <SectionTitle id="top-heading">{`Top ${TOP_LIMIT}`}</SectionTitle>
          <TopThree tasks={view.top} {...handlers} />
        </section>
      ) : null}
      {view.rest.length > 0 ? (
        <section aria-labelledby="today-heading">
          <SectionTitle id="today-heading" count={view.rest.length}>
            {hasTop ? "Also today" : "Today"}
          </SectionTitle>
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
  const picked = useApp((s) => s.pickedDay);

  // A day picked on Today's week strip: scroll to its tasks.
  useEffect(() => {
    if (!picked) return;
    const frame = requestAnimationFrame(() =>
      document.getElementById(`up-${picked}`)?.scrollIntoView({ block: "start", behavior: "smooth" }),
    );
    return () => cancelAnimationFrame(frame);
  }, [picked]);

  if (groups.length === 0) return <EmptyState kind="upcoming" />;
  return (
    <div className={styles.panel}>
      <MonthGrid />
      {groups.map((group) => (
        <section key={group.key} aria-labelledby={`up-${group.key}`}>
          <SectionTitle id={`up-${group.key}`} count={group.tasks.length}>
            {group.label}
          </SectionTitle>
          <TaskList tasks={group.tasks} context="upcoming" {...handlers} />
        </section>
      ))}
    </div>
  );
}

/** A task was due on time when it was finished by its time, or by the end of its day. */
function onTimeOf(tasks: Task[], timeZone: string): OnTime {
  let onTime = 0;
  let withDue = 0;
  for (const t of tasks) {
    if (!t.completed_at || (!t.due_at && !t.due_on)) continue;
    withDue++;
    const done = Date.parse(t.completed_at);
    if (t.due_at ? done <= Date.parse(t.due_at) : dateKey(done, timeZone) <= t.due_on!) onTime++;
  }
  return { onTime, withDue };
}

/**
 * The week's report up top (tap a day to see it), what you finished that
 * day, what the week was about, then anything older from the last two weeks.
 */
export function DonePanel(handlers: RowHandlers) {
  const days = useWeek();
  const groups = useDoneGroups();
  const tasks = useTaskList();
  const timeZone = useApp((s) => s.timeZone);
  const picked = useApp((s) => s.pickedDay);
  const store = useStoreApi();
  const view = useTodayView();
  const selected = picked && days.some((d) => d.key === picked) ? picked : view.today;

  const doneByDay: Record<string, Task[]> = {};
  const weekStart = days[0]?.key ?? view.today;
  let openThisWeek = 0;
  for (const t of tasks) {
    if (t.status === "open") {
      if (t.due_on && t.due_on >= weekStart && t.due_on <= view.today) openThisWeek++;
      continue;
    }
    if (!t.completed_at) continue;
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
      <WeekStats
        days={days}
        selected={selected}
        onSelect={(key) => store.setState({ pickedDay: key })}
        openThisWeek={openThisWeek}
        onTime={onTimeOf(weekTasks, timeZone)}
      />
      {weekTasks.length === 0 && earlier.length === 0 ? <EmptyState kind="done" /> : null}
      {weekTasks.length > 0 ? (
        <section aria-labelledby="done-day">
          <SectionTitle id="done-day" count={dayTasks.length}>
            {heading === "Today" || heading === "Yesterday" ? `Done ${heading.toLowerCase()}` : `Done ${heading}`}
          </SectionTitle>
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
          <SectionTitle id={`done-${group.key}`} count={group.tasks.length}>
            {group.label}
          </SectionTitle>
          <TaskList tasks={group.tasks} context="done" {...handlers} />
        </section>
      ))}
    </div>
  );
}
