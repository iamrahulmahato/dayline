"use client";

import { AnimatePresence, m } from "motion/react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { Mood } from "@/components/live-mark";
import { OwnPresence } from "@/components/own-presence";
import { EASE_IN, EASE_OUT, SPRING } from "@/lib/motion";
import { initialsFor, isOverdue } from "@/lib/tasks";
import { formatDuration, formatLongDate, weekdayName, zonedParts } from "@/lib/time";
import { useActions } from "./actions";
import { BottomNavView } from "./bottom-nav";
import { Celebration } from "./celebration";
import { HeaderView, RollingNumber } from "./header";
import { useClock, useForegroundRefresh, useKeyboardInset, useServiceWorkerSync, useTimeZoneSync } from "./hooks";
import { goTo, parseRoute, TABS, type Tab } from "./nav";
import { DonePanel, TodayPanel, UpcomingPanel } from "./panels";
import { QuickAdd, type QuickAddHandle } from "./quick-add";
import { ReviewSheet } from "./review-sheet";
import { SettingsSheet } from "./settings-sheet";
import styles from "./shell.module.css";
import { SnoozeSheet } from "./snooze-sheet";
import { TimelinePanel } from "./timeline-panel";
import {
  createAppStore,
  StoreProvider,
  useApp,
  useDayPlan,
  useDoneThisWeek,
  useStoreApi,
  useTaskList,
  useTodayView,
  useUpcomingGroups,
  type InitialData,
} from "./store";
import { TaskSheet } from "./task-sheet";
import { Toaster } from "./toaster";

// Focus loads when first opened. The timeline is imported normally: as a
// dynamic import its stylesheet arrived late, and React then held the whole
// streamed page back until 300 ms after the first paint (direct loads of /timeline).
const FocusScreen = dynamic(() => import("./focus-screen"), { ssr: false });

export function AppShell({ initial, children }: { initial: InitialData; children: ReactNode }) {
  const [store] = useState(() => createAppStore(initial));
  return (
    <StoreProvider store={store}>
      <AppFrame>{children}</AppFrame>
    </StoreProvider>
  );
}

const TITLES: Record<Tab, string> = { today: "Today", timeline: "Timeline", upcoming: "Upcoming", done: "Done" };
const EYEBROWS: Record<Exclude<Tab, "today">, string> = {
  timeline: "Your day, planned",
  upcoming: "Coming up",
  done: "Your week",
};

function AppHeader({
  tab,
  onOpenReview,
  onOpenSettings,
}: {
  tab: Tab;
  onOpenReview: () => void;
  onOpenSettings: () => void;
}) {
  const view = useTodayView();
  const tasks = useTaskList();
  const now = useApp((s) => s.now);
  // The bell is loud only when something is overdue.
  const alerts = tasks.filter((t) => t.status === "open" && isOverdue(t, now, view.today)).length;
  const plan = useDayPlan();
  const profile = useApp((s) => s.profile);
  const timeZone = useApp((s) => s.timeZone);
  const celebrateAt = useApp((s) => s.celebrateAt);
  const upcoming = useUpcomingGroups();
  const doneThisWeek = useDoneThisWeek();
  const planned = upcoming.reduce((n, g) => n + g.tasks.length, 0);
  const winking = useWinkOnDone(view.doneToday);

  // The logo reacts to the day: a wink for each task you finish, wide eyes
  // while something is overdue, happy when it's all done, asleep outside your day.
  const clock = zonedParts(now, timeZone);
  const minute = clock.hour * 60 + clock.minute;
  const night = minute >= profile.day_end_minutes || minute < profile.day_start_minutes;
  const mood: Mood = winking
    ? "wink"
    : alerts > 0
      ? "wide"
      : view.total > 0 && view.open === 0
        ? "happy"
        : night
          ? "sleep"
          : "idle";

  const title = tab === "today" ? weekdayName(view.today) : TITLES[tab];
  const firstName = profile.display_name.trim().split(/\s+/)[0] ?? "";
  const eyebrow = tab === "today" ? (firstName ? `Hi, ${firstName}` : "Today") : EYEBROWS[tab];
  let meta: ReactNode;
  if (tab === "today") {
    meta =
      view.total === 0 ? (
        `${formatLongDate(view.today)} · Nothing planned`
      ) : (
        <>
          {formatLongDate(view.today)} · <RollingNumber value={view.doneToday} /> of {view.total} done
        </>
      );
  } else if (tab === "timeline") {
    const free = plan.freeMinutes > 0 ? `${formatDuration(plan.freeMinutes)} free` : "No time left today";
    meta =
      plan.overMinutes > 0
        ? `${free} · over by ${formatDuration(plan.overMinutes)}`
        : plan.plannedMinutes > 0
          ? `${free} · ${formatDuration(plan.plannedMinutes)} suggested`
          : free;
  } else if (tab === "upcoming") {
    meta = planned === 0 ? "Nothing planned" : `${planned} planned · ${view.open} left today`;
  } else {
    meta = `${view.doneToday} today · ${doneThisWeek} this week`;
  }

  return (
    <HeaderView
      title={title}
      meta={meta}
      eyebrow={eyebrow}
      progress={view.total === 0 ? 0 : view.doneToday / view.total}
      progressLabel={`${view.doneToday} of ${view.total} done today`}
      segments={view.total}
      initials={initialsFor(profile)}
      alerts={alerts}
      onOpenReview={onOpenReview}
      onOpenSettings={onOpenSettings}
      mood={mood}
      celebrate={celebrateAt}
      follow
    />
  );
}

/** True for a moment each time the done count goes up. */
function useWinkOnDone(done: number): boolean {
  const [lastDone, setLastDone] = useState(done);
  const [winkFor, setWinkFor] = useState<number | null>(null);
  if (done !== lastDone) {
    setLastDone(done);
    setWinkFor(done > lastDone ? done : null);
  }
  useEffect(() => {
    if (winkFor === null) return;
    const timer = setTimeout(() => setWinkFor(null), 1400);
    return () => clearTimeout(timer);
  }, [winkFor]);
  return winkFor !== null;
}

function AppFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const route = parseRoute(pathname);
  const [lastTab, setLastTab] = useState<Tab>(route.tab ?? "today");
  // Which way the new tab slides in: from the right when it's further along the menu.
  const [slide, setSlide] = useState(1);
  if (route.tab && route.tab !== lastTab) {
    setSlide(TABS.findIndex((t) => t.id === route.tab) > TABS.findIndex((t) => t.id === lastTab) ? 1 : -1);
    setLastTab(route.tab);
  }
  const tab = route.tab ?? lastTab;
  const quickAdd = useRef<QuickAddHandle>(null);
  const [adding, setAdding] = useState(false);

  // Screens draw themselves in after a tab change, but not on a direct load.
  const [firstPath] = useState(pathname);
  const [navigated, setNavigated] = useState(false);
  if (!navigated && pathname !== firstPath) setNavigated(true);

  const store = useStoreApi();
  const actions = useActions();
  const [snoozeId, setSnoozeId] = useState<string | null>(null);
  const pushedSheet = useRef(false);

  useClock(actions);
  useForegroundRefresh(actions, store);
  useServiceWorkerSync(actions);
  useTimeZoneSync(actions, store);
  useKeyboardInset();

  useEffect(() => {
    const onPop = () => {
      pushedSheet.current = false;
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const screenTitle = route.settings
    ? "Settings"
    : route.review
      ? "Sort out what's left"
      : route.focusId
        ? "Focus"
        : route.taskId
          ? "Task"
          : TITLES[tab];
  useEffect(() => {
    document.title = `${screenTitle} · Dayline`;
  }, [screenTitle]);

  const openTask = useCallback((id: string) => {
    pushedSheet.current = true;
    goTo(`/tasks/${id}`);
  }, []);

  const openSettings = useCallback(() => {
    pushedSheet.current = true;
    goTo("/settings");
  }, []);

  const openReview = useCallback(() => {
    pushedSheet.current = true;
    goTo("/review");
  }, []);

  /** From a list or the timeline: a new history entry. From the task sheet: replaces it. */
  const openFocus = useCallback(
    (id: string) => {
      if (route.taskId) {
        goTo(`/focus/${id}`, { replace: true });
      } else {
        pushedSheet.current = true;
        goTo(`/focus/${id}`);
      }
    },
    [route.taskId],
  );

  const closeSheet = useCallback(() => {
    if (pushedSheet.current) {
      pushedSheet.current = false;
      window.history.back();
    } else {
      goTo(`/${lastTab}`, { replace: true });
    }
  }, [lastTab]);

  const selectTab = useCallback(
    (next: Tab) => {
      // A day picked in a calendar only lasts until the next tab change.
      store.setState({ pickedDay: null });
      if (next !== tab || route.taskId || route.settings || route.review) goTo(`/${next}`);
      // Start the new tab at its top.
      if (window.scrollY > 0) window.scrollTo({ top: 0 });
    },
    [store, tab, route.taskId, route.settings, route.review],
  );

  const overlay = route.focusId !== null;
  const sheetOpen = route.taskId !== null || route.settings || route.review || snoozeId !== null || overlay;
  const handlers = { onOpen: openTask, onSnooze: setSnoozeId };

  return (
    <>
      <a href="#list" className="skip-link">
        Skip to the list
      </a>
      <div className={styles.app} inert={sheetOpen || undefined}>
        <AppHeader tab={tab} onOpenReview={openReview} onOpenSettings={openSettings} />
        <main id="list" className={styles.main} tabIndex={-1}>
          <AnimatePresence mode="popLayout" initial={false} custom={slide}>
            <m.div
              key={tab}
              className={styles.panel}
              custom={slide}
              variants={{
                enter: (d: number) => ({ opacity: 0, x: 28 * d }),
                center: { opacity: 1, x: 0, transition: { ...SPRING, opacity: { duration: 0.2, ease: EASE_OUT } } },
                exit: (d: number) => ({ opacity: 0, x: -20 * d, transition: { duration: 0.14, ease: EASE_IN } }),
              }}
              initial="enter"
              animate="center"
              exit="exit"
            >
              <OwnPresence>
                {tab === "today" ? (
                  <TodayPanel {...handlers} onReview={openReview} onFocus={openFocus} onShowTab={selectTab} />
                ) : tab === "timeline" ? (
                  <TimelinePanel intro={navigated} onOpen={openTask} onSnooze={setSnoozeId} onFocus={openFocus} />
                ) : tab === "upcoming" ? (
                  <UpcomingPanel {...handlers} />
                ) : (
                  <DonePanel {...handlers} />
                )}
              </OwnPresence>
            </m.div>
          </AnimatePresence>
        </main>
      </div>
      <BottomNavView
        tab={tab}
        onSelect={selectTab}
        onAdd={() => quickAdd.current?.open()}
        adding={adding}
        inert={sheetOpen}
      />
      <QuickAdd tab={tab} inert={sheetOpen} onShowTab={selectTab} handle={quickAdd} onOpenChange={setAdding} />
      <TaskSheet taskId={route.taskId} onClose={closeSheet} onSnooze={setSnoozeId} onFocus={openFocus} />
      <SettingsSheet open={route.settings} onClose={closeSheet} />
      <ReviewSheet open={route.review} onClose={closeSheet} onSnooze={setSnoozeId} />
      <SnoozeSheet
        taskId={snoozeId}
        onClose={() => setSnoozeId(null)}
        onSnoozed={() => {
          if (route.taskId) closeSheet();
        }}
      />
      <AnimatePresence>
        {route.focusId ? <FocusScreen key={route.focusId} taskId={route.focusId} onClose={closeSheet} /> : null}
      </AnimatePresence>
      <Celebration />
      <Toaster />
      {children}
    </>
  );
}
