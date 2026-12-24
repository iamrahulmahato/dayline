import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { AppShell } from "@/components/app/app-shell";
import { AppSkeleton } from "@/components/app/app-skeleton";
import { loadUserData } from "@/lib/server/data";
import { telegram, vapid } from "@/lib/server/env";
import { readSession } from "@/lib/server/session";

// Personal lists behind sign-in: keep them out of search results.
export const metadata: Metadata = { robots: { index: false, follow: false } };

/** The skeleton prerenders as a static shell. AppShell streams in once the session and data are loaded. */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<AppSkeleton />}>
      <AppData>{children}</AppData>
    </Suspense>
  );
}

async function AppData({ children }: { children: ReactNode }) {
  // Everything below depends on the moment of the request: the session
  // check reads the clock for token expiry, and "today" needs the date.
  await connection();
  const { user } = await readSession();
  // A stale cookie: the sign-in page clears it instead of bouncing back here.
  if (!user) redirect("/login?expired=1");
  // eslint-disable-next-line react-hooks/purity
  const now = Date.now();
  const data = await loadUserData(user, now);
  if (!data) redirect("/login?expired=1");
  const { profile, tasks, stats } = data;
  return (
    <AppShell
      initial={{
        profile,
        tasks,
        stats,
        now,
        vapidKey: vapid()?.publicKey ?? null,
        telegramEnabled: telegram() !== null,
      }}
    >
      {children}
    </AppShell>
  );
}
