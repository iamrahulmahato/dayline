"use client";

export type Tab = "today" | "timeline" | "upcoming" | "done";

export const TABS: { id: Tab; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "timeline", label: "Timeline" },
  { id: "upcoming", label: "Upcoming" },
  { id: "done", label: "Done" },
];

export type Route = {
  tab: Tab | null;
  taskId: string | null;
  settings: boolean;
  review: boolean;
  focusId: string | null;
};

const UUID = "([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})";
const TASK_PATH = new RegExp(`^/tasks/${UUID}/?$`, "i");
const FOCUS_PATH = new RegExp(`^/focus/${UUID}/?$`, "i");

const NONE = { taskId: null, settings: false, review: false, focusId: null };

export function parseRoute(pathname: string): Route {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/timeline") return { tab: "timeline", ...NONE };
  if (path === "/upcoming") return { tab: "upcoming", ...NONE };
  if (path === "/done") return { tab: "done", ...NONE };
  if (path === "/settings") return { tab: null, ...NONE, settings: true };
  if (path === "/review") return { tab: null, ...NONE, review: true };
  const task = TASK_PATH.exec(path);
  if (task) return { tab: null, ...NONE, taskId: task[1].toLowerCase() };
  if (path.startsWith("/tasks/")) return { tab: null, ...NONE, taskId: "missing" };
  const focus = FOCUS_PATH.exec(path);
  if (focus) return { tab: null, ...NONE, focusId: focus[1].toLowerCase() };
  return { tab: "today", ...NONE };
}

/**
 * Changes the URL without a server round trip. Next.js syncs usePathname
 * with the native history API, so the shell re-renders for the new path.
 */
export function goTo(path: string, { replace = false }: { replace?: boolean } = {}) {
  if (window.location.pathname === path) return;
  if (replace) window.history.replaceState(null, "", path);
  else window.history.pushState(null, "", path);
}
