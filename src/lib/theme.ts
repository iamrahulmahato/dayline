/** Theme preference per device: follow the system, or force light or dark. */

export type ThemePreference = "system" | "light" | "dark";

const KEY = "st-theme";
const LIGHT = "#f6f5f1";
const DARK = "#0e0e0d";

/** Runs in <head> before first paint so a forced theme never flashes. */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("${KEY}");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;

export function readTheme(): ThemePreference {
  try {
    const value = localStorage.getItem(KEY);
    return value === "light" || value === "dark" ? value : "system";
  } catch {
    return "system";
  }
}

/** Keeps the status bar color in step with a forced theme. */
export function syncThemeColor(preference: ThemePreference) {
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    if (meta.dataset.media === undefined) meta.dataset.media = meta.media;
    const media = meta.dataset.media;
    if (preference === "system") {
      meta.media = media;
      meta.content = media.includes("dark") ? DARK : LIGHT;
    } else {
      meta.media = "";
      meta.content = preference === "dark" ? DARK : LIGHT;
    }
  }
}

export function applyTheme(preference: ThemePreference) {
  const root = document.documentElement;
  try {
    if (preference === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, preference);
  } catch {
    // Private mode: the choice lasts for this visit.
  }
  if (preference === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", preference);
  syncThemeColor(preference);
}
