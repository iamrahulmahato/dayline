import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/session-cookie";

const APP_PATHS = ["/today", "/timeline", "/upcoming", "/done", "/tasks", "/settings", "/review", "/focus"];

function isAppPath(path: string): boolean {
  return APP_PATHS.some((p) => path === p || path.startsWith(`${p}/`));
}

/**
 * The fast path for signed-out visitors: no session cookie on an app page
 * goes to the sign-in page, and a session cookie on the sign-in page goes to
 * Today. Pages and routes still check the session in the database; when a
 * cookie turns out to be stale, the app sends it to /login?expired=1, which
 * this lets through.
 */
export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const hasSession = request.cookies.has(SESSION_COOKIE);
  let redirectTo: URL | null = null;
  if (!hasSession && isAppPath(path)) {
    redirectTo = new URL("/login", request.url);
    if (path !== "/today") redirectTo.searchParams.set("next", path);
  } else if (hasSession && path === "/login" && !request.nextUrl.searchParams.has("expired")) {
    redirectTo = new URL("/today", request.url);
  }
  if (!redirectTo) return NextResponse.next();
  const redirect = NextResponse.redirect(redirectTo);
  redirect.headers.set("Cache-Control", "private, no-store");
  return redirect;
}

export const config = {
  matcher: ["/today", "/timeline", "/upcoming", "/done", "/tasks/:path*", "/settings", "/review", "/focus/:path*", "/login"],
};
