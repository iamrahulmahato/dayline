import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/session-cookie";

const APP_PATHS = ["/today", "/timeline", "/upcoming", "/done", "/tasks", "/settings", "/review", "/focus"];

function isAppPath(path: string): boolean {
  return APP_PATHS.some((p) => path === p || path.startsWith(`${p}/`));
}

/** Only checks that the session cookie exists. The layout and routes check it in the database. */
export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const hasSession = request.cookies.has(SESSION_COOKIE);
  let redirectTo: URL | null = null;
  if (!hasSession && isAppPath(path)) {
    redirectTo = new URL("/login", request.url);
    if (path !== "/today") redirectTo.searchParams.set("next", path);
  } else if (hasSession && path === "/login" && !request.nextUrl.searchParams.has("expired")) {
    // ?expired=1 is let through: its cookie is stale, and the sign-in page clears it.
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
