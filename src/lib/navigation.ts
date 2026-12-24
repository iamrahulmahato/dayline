/** Full page load, so no client state from the previous session survives a sign-in or sign-out. */
export function hardNavigate(path: string) {
  window.location.assign(path);
}

/** A plain left click. Ctrl, Cmd, and Shift clicks keep the browser's own link behavior. */
export function isPlainClick(event: Pick<MouseEvent, "metaKey" | "ctrlKey" | "shiftKey" | "button">) {
  return !event.metaKey && !event.ctrlKey && !event.shiftKey && event.button === 0;
}
