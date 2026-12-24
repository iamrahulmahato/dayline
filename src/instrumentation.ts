/** With LOCAL_CRON=1, calls the reminder job every minute, so local runs need no outside scheduler. */
export function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.LOCAL_CRON !== "1") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  const secret = process.env.CRON_SECRET;
  if (!secret) return;
  const url = `http://127.0.0.1:${process.env.PORT ?? "3000"}/api/cron/reminders`;

  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { Authorization: `Bearer ${secret}` },
        signal: AbortSignal.timeout(55_000),
      });
      if (!res.ok) console.error(`reminders: local run failed with ${res.status}`);
    } catch {
      // The server is still starting, or stopping.
    } finally {
      running = false;
    }
  };

  // Line up with the start of each minute, like a cron job would.
  const first = setTimeout(
    () => {
      void tick();
      setInterval(() => void tick(), 60_000).unref();
    },
    Math.max(5_000, 60_000 - (Date.now() % 60_000)),
  );
  first.unref();
}
