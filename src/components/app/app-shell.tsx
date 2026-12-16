"use client";

import { AnimatePresence, m } from "motion/react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { OwnPresence } from "@/components/own-presence";
import { EASE_OUT } from "@/lib/motion";
import { initialsFor } from "@/lib/tasks";
import { formatDuration, formatLongDate, weekdayName } from "@/lib/time";
import { useActions } from "./actions";
import { Celebration } from "./celebration";
import { HeaderView, RollingNumber } from "./header";
import { useClock, useForegroundRefresh, useKeyboardInset, useServiceWorkerSync, useTimeZoneSync } from "./hooks";
import { goTo, parseRoute, type Tab } from "./nav";
import { DonePanel, TodayPanel, UpcomingPanel } from "./panels";
import { QuickAdd } from "./quick-add";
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

function AppHeader({
  tab,
  onSelectTab,
  onOpenSettings,
}: {
  tab: Tab;
  onSelectTab: (tab: Tab) => void;
  onOpenSettings: () => void;
}) {
  const view = useTodayView();
  const plan = useDayPlan();
  const profile = useApp((s) => s.profile);
  const upcoming = useUpcomingGroups();
  const doneThisWeek = useDoneThisWeek();
  const planned = upcoming.reduce((n, g) => n + g.tasks.length, 0);

  const title = tab === "today" ? weekdayName(view.today) : TITLES[tab];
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
      progress={view.total === 0 ? 0 : view.doneToday / view.total}
      progressLabel={`${view.doneToday} of ${view.total} done today`}
      initials={initialsFor(profile)}
      tab={tab}
      onSelectTab={onSelectTab}
      onOpenSettings={onOpenSettings}
    />
  );
}

function AppFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const route = parseRoute(pathname);
  const [lastTab, setLastTab] = useState<Tab>(route.tab ?? "today");
  if (route.tab && route.tab !== lastTab) setLastTab(route.tab);
  const tab = route.tab ?? lastTab;

  // Screens draw themselves in after a tab change, but not on a direct load.
  const [firstPath] = useState(pathname);
  const [navigated, setNavigated] = useState(false);
  if (!navigated && pathname !== firstPath) setNavigated(true);

  const store = useStoreApi();
  const actions = useActions();
  const [snoozeId, setSnoozeId] = useState<string | null>(null);
  const pushedSheet = useRef(false);
  const headerEnd = useRef<HTMLDivElement>(null);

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
      const stickAt = headerEnd.current?.offsetTop ?? 0;
      if (next !== tab || route.taskId || route.settings || route.review) goTo(`/${next}`);
      // Start the new list at its top, with the tabs still in reach.
      if (window.scrollY > stickAt) window.scrollTo({ top: stickAt });
    },
    [tab, route.taskId, route.settings, route.review],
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
        <AppHeader tab={tab} onSelectTab={selectTab} onOpenSettings={openSettings} />
        <div ref={headerEnd} aria-hidden="true" />
        <main id="list" className={styles.main} tabIndex={-1}>
          <AnimatePresence mode="popLayout" initial={false}>
            <m.div
              key={tab}
              className={styles.panel}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15, ease: EASE_OUT }}
            >
              <OwnPresence>
                {tab === "today" ? (
                  <TodayPanel {...handlers} onReview={openReview} onFocus={openFocus} />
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
      <QuickAdd tab={tab} inert={sheetOpen} onShowTab={selectTab} />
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
