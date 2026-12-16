"use client";

import { useEffect } from "react";
import { readTheme, syncThemeColor } from "@/lib/theme";

/** Registers the service worker after load, and matches the status bar to a forced theme. */
export function ServiceWorkerRegistration() {
  useEffect(() => {
    syncThemeColor(readTheme());
    if (!("serviceWorker" in navigator)) return;
    const register = () => {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => undefined);
    };
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
  }, []);
  return null;
}
