"use client";

import { useEffect } from "react";
import { deviceTimeZone, isValidTimeZone } from "@/lib/time";
import type { Actions } from "./actions";
import type { AppStore } from "./store";

const STALE_MS = 15_000;

/** Keeps "now" current so due and overdue states change on time. */
export function useClock(actions: Actions) {
  useEffect(() => {
    actions.tick();
    const timer = setInterval(() => actions.tick(), 15_000);
    return () => clearInterval(timer);
  }, [actions]);
}

/** Reloads when the app comes back to the foreground, or the network returns. */
export function useForegroundRefresh(actions: Actions, store: AppStore) {
  useEffect(() => {
    function maybeRefresh() {
      if (document.visibilityState !== "visible") return;
      actions.tick();
      if (Date.now() - store.getState().syncedAt > STALE_MS) void actions.refresh();
    }
    function onPageShow(event: PageTransitionEvent) {
      if (event.persisted) void actions.refresh();
    }
    const onOnline = () => void actions.refresh();
    document.addEventListener("visibilitychange", maybeRefresh);
    window.addEventListener("focus", maybeRefresh);
    window.addEventListener("online", onOnline);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      document.removeEventListener("visibilitychange", maybeRefresh);
      window.removeEventListener("focus", maybeRefresh);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [actions, store]);
}

/** The service worker posts a message after a notification button changes a task. */
export function useServiceWorkerSync(actions: Actions) {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === "tasks-changed") void actions.refresh();
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, [actions]);
}

/** Uses the device's time zone, and saves it so reminders use it too. */
export function useTimeZoneSync(actions: Actions, store: AppStore) {
  useEffect(() => {
    const device = deviceTimeZone();
    if (!isValidTimeZone(device)) return;
    const { profile, timeZone } = store.getState();
    if (device !== timeZone) actions.setTimeZone(device);
    if (device !== profile.timezone) void actions.updateProfile({ timezone: device });
  }, [actions, store]);
}

/**
 * Publishes the on-screen keyboard's height as --kb so the add bar and open
 * sheets sit above it. Uses the visualViewport API.
 */
export function useKeyboardInset() {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const root = document.documentElement;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const zoomed = Math.abs(viewport.scale - 1) > 0.01;
        const inset = zoomed ? 0 : Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop));
        root.style.setProperty("--kb", `${inset}px`);
        root.style.setProperty("--vvh", `${Math.round(viewport.height)}px`);
        if (inset > 80) root.dataset.kb = "open";
        else delete root.dataset.kb;
      });
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      cancelAnimationFrame(frame);
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
      root.style.removeProperty("--kb");
      root.style.removeProperty("--vvh");
      delete root.dataset.kb;
    };
  }, []);
}
