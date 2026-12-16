/**
 * Full page load. Used after signing in or out, so no client state from the
 * previous session survives.
 */
export function hardNavigate(path: string) {
  window.location.assign(new URL(path, window.location.href).toString());
}
