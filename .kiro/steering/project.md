---
inclusion: always
---

# Dayline: product and stack

The app was renamed from Super To-Do to **Dayline** (logo: a "D" drawn as the timeline, with two eyes inside the D, `assets/logo.svg`, exported by `npm run icons`; `LiveMark` is the animated version). Keep the database name `super_todo` and the Vercel project `super-todo`. The GitHub repo is `iamrahulmahato/dayline`; the app lives at https://dayline-tasks.vercel.app (the old https://super-todo-ten.vercel.app still works).

The design rules are in design-rules.md. This file records what was built and the decisions that later work should keep. README.md has the full picture and SETUP.md the deploy steps.

## Product

- Tabs, in the floating bottom menu around the + button: Today (the week strip, the Next up card, Top 3 as tickets, then "Also today", overdue first), Timeline, Upcoming (the next five weeks as a calendar, then by day, then "No date"), Done (the report: ring, streak, focus, on time, the week as a line you can tap; that day's done list; "The bigger picture" by category; then older days of the last 14).
- A day tapped in a calendar is `pickedDay` in the store: Done shows it, Upcoming scrolls to its group (`#up-<date>`). `selectTab()` clears it, so the strip sets it right after switching tabs.
- Tasks have a title, notes, a day (`due_on`) and an optional time (`due_at`), priority, estimate, steps (array on the task), and a Top 3 rank.
- Reminders fire at the due time minus the user's lead time (0, 10, or 30 minutes), by web push and Telegram, with Done and Snooze 1h buttons.
- Unanswered reminders repeat every `nag_minutes` (default 15, 0 is off), at most 3 times. The first goes to the phone; repeats also go to Telegram; Telegram gets the first one too when there's no push subscription or repeats are off.
- The evening check-in (`review_minutes`, default 21:00 local, null is off) goes out once per local day, only when tasks are left, and opens `/review`.
- Snooze moves the task's time; `remind_at` is set to exactly the snooze time.
- Sign-in is an ID and a password (no email). IDs are 3 to 30 characters, lowercase letters, digits, `.`, `_`, `-`, case-insensitive. Passwords are 8 to 128 characters. There is no password reset. The test account comes from `DEMO_ID`/`DEMO_PASSWORD` (`demo`/`demo1234`), created on first start when missing.

## Data and accounts (MongoDB)

- The user chose MongoDB over Supabase/Postgres. `src/lib/server/mongo.ts` holds the one cached client, the document types, and the indexes, created at startup (no migrations). The old Supabase version is in `archive/supabase/`; don't build on it.
- No row level security: every data function takes the user's id and filters by `user_id` (or `_id` for users). Never query user data without it. Ids are UUID strings; tasks get theirs from the client.
- Every task write goes through `applyTaskRules()` (`src/lib/server/task-rules.ts`), the port of the old database trigger: done tasks get `completed_at` and lose their Top 3 place and reminder; a new time or a reopen re-arms the reminder and resets `nag_count`; an explicit `remind_at` (snooze) is kept. `patchTask()` re-reads and retries when `updated_at` changed in between.
- Reminders are claimed with a compare-and-set on `remind_at` (`claims.ts`), so overlapping runs send each one once. The job runs every minute: by itself on this computer (`LOCAL_CRON=1`, `src/instrumentation.ts` calls `/api/cron/reminders`), by cron-job.org online (Vercel's free plan can't run per-minute crons).
- Sessions: 32 random bytes in the HttpOnly `st_session` cookie (Secure on https), stored only as a SHA-256 hash with a TTL index; 30 days, extended by route handlers when less than half is left. `proxy.ts` only checks that the cookie exists; the layout and routes check it in the database, and a stale cookie goes to `/login?expired=1`, which clears it.
- Passwords: scrypt (N=2^15, r=8, p=3) from `node:crypto`, stored as `scrypt$N$r$p$salt$hash`. A wrong ID still runs a hash, so timing doesn't reveal which IDs exist. Attempts are counted in `login_attempts` (TTL): 10 wrong tries per ID and 30 per address per 15 minutes, 10 new accounts per address per hour.
- `MONGODB_URI` in `.env.local` is the user's Atlas connection string once they paste it; it contains the database password, so never ask for it in chat or print it. E2E tests refuse to run against anything but a MongoDB on this computer; integration tests use the `super_todo_test` database and drop it.

## Timeline, plan, and capture

- Today opens with the week strip (`week-strip.tsx`), then one big card (`TodayTiles` in `next-up.tsx`): **Next up** (an ink card with the `nextUp()` task, its picture, "in 25 min", a strip of the day from the hour before the first task to the hour after the last, and a round Start button for Focus). With nothing next, it's a bright card: "All done" (the mascot jumps for joy, rings go round once, confetti drifts) or "Nothing scheduled" (the mascot thinks, with a link to plan the day).
- Top 3 (`top-three.tsx`, `ticket.module.css`) is a pile of tilted tickets; the throw gesture is the ticket's own drag (rubber band 0.55, commit at 72px), inside the Reorder item's long-press drag.
- **Add to calendar** (`src/lib/calendar.ts`) is the offline answer: an .ics file with a VALARM at the reminder time (9:00 for untimed tasks) and a stable UID, or a Google Calendar link. Web push can't arrive without internet; the phone calendar can.

- `planDay()` in `src/lib/plan.ts` is the one planner: the Timeline tab, Today's banners, and the landing page all use it. Timed tasks keep their time; untimed ones get first-fit slots after now inside the user's day window (`day_start_minutes`, `day_end_minutes`), Top 3 first, on 5-minute steps, using the estimate or 30 minutes. What doesn't fit is overflow.
- Suggestions change nothing until "Use this plan", which writes `due_on` and `due_at` through `POST /api/tasks/bulk` (which also turns reminders on).
- The timeline scale stretches between anchor points so every card is level with its dot. Keep `LINE_X`, `CARD_LEFT`, and `CARD_H` in `timeline.tsx` in step with `timeline.module.css` and the landing page's reveal head (`left: 69px`).
- `parseTask()` in `src/lib/parse.ts` reads plain words (day, time, estimate, `!high`-style priority) for quick add and Telegram messages. "at 1" to "at 7" mean pm. Quick add hides the When chips when the text names a day or time.
- Focus mode is always dark. The running session lives in localStorage ("st-focus") so a reload keeps it; Done saves at least 1 minute to `focus_sessions`.
- Bulk moves free Top 3 places; their Undo puts the places back unless another task has taken one since.

## Stack and conventions

- Next.js 16 with Cache Components. Read `node_modules/next/dist/docs` before using an API. The `(app)` layout reads the session inside `<Suspense>` after `await connection()`; pages under `(app)` render null and the client shell draws everything from the URL.
- In-app navigation uses `window.history.pushState` (synced with `usePathname`), so tabs and sheets open without a server round trip.
- Data goes through route handlers in `src/app/api` with zod validation, a same-origin check, and `requireUser()`.
- Client state lives in a zustand store created per shell. Every change is optimistic, saves run in order per task, and a failed save rolls back with a Retry toast.
- Motion 15 (`motion/react`): use `m.*` inside `LazyMotion`. Wrap the contents of anything with an `exit` animation in `OwnPresence`, otherwise a nested animated element that unmounts mid-exit can leave it stuck on screen. A second `BottomNavView` on a page needs its own `LayoutGroup id`, or the active pills share the layout id "nav-pill".
- Quick add stays mounted with its field hidden; the menu's + calls `QuickAddHandle.open()`, which focuses the field in the same tap so the iPhone keyboard opens. E2E tests open it with `openQuickAdd()` from `tests/e2e/helpers.ts`. The menu covers the bottom of the screen (`--dock` is 92px), so tests that drag rows scroll them to the middle first.
- Calendar day buttons (week strip, month grid, Done chart) take their accessible name from their content ("Monday 21 December, 2 to do", with the visible number inside it), not from `aria-label`, so the visible label is part of the name. None of these names may contain "Today" or "Tomorrow": tests find the quick-add chips with `getByRole("button", { name: "Today" })`, which matches substrings.
- Motion's `whileInView` and `useInView` must not use `amount: 1`: small SVG paths report an intersection ratio of 0.99998 and never fire. Use 0.8.
- CSS entrance animations use `animation-fill-mode: backwards`, never `both`: a filled transform would override the lift, press, and drag transforms afterwards.
- `.app` in `shell.module.css` has `overflow-x: clip`. Anything wider than the screen (the progress head's track, a tab sliding in) makes a phone zoom out its layout viewport, which lifts the fixed menu and toasts and made the Undo toast unclickable.
- The header logo's mood (`AppHeader` in `app-shell.tsx`): a wink for 1.4 s after each task is done, wide while anything is overdue, happy when today is all done, asleep outside the day window, otherwise idle; `celebrateAt` sends the rings. On the sign-in page the mark follows the ID as it's typed, shuts its eyes for the password, peeks while it's shown, thinks while checking, shakes at an error, and smiles on success.
- Text the tests rely on: the h2 "This week" on Done, "All clear for today." only in `AllClear`, "X of Y done" in Today's meta line, and no link name containing "Timeline" other than the menu's.
- Dates go through `src/lib/time.ts` with an explicit IANA time zone; never use the server's local time.
- Production values live in `.env.deploy`. Never name it `.env.production.local`: `next start` loads that over `.env.local`.
- Client code that needs a random id uses `uuid()` from `src/lib/uuid.ts`; `crypto.randomUUID` is missing on plain http pages (a phone on the same Wi-Fi).
- `FocusScreen` loads with `next/dynamic` (`ssr: false`). Don't put anything that renders inside the streamed app data behind `next/dynamic`: its separate stylesheet makes React wait for the CSS and then hold the reveal until 300 ms after the first paint, which cost /timeline its LCP (3.7 s). Sheet footers with three buttons tighten their padding through `:has()` in `sheet.module.css`.
- Commands containing the text "npm run dev" get blocked as a dev server by the tool; start servers with control_pwsh_process.

## Decisions on rule conflicts

- Text on a signal fill is #141414 in both themes (`--on-signal`).
- Snoozed rows slide out to the left, matching the snooze swipe.
- The medium-priority ring is ink-2, for 3:1 contrast.
- Display moments may run past 400 ms, because the user asked for bolder graphics and a glowing, Marvel-style timeline: the timeline line drawing in (700 ms), the comet down the line when the day is clear (1.2 s), spark bursts (up to 1 s), and soft endless pulses (the "now" dot, the flowing future line, missed-task branches, a full progress head). They use transform, opacity, or SVG stroke only and turn off with Reduce Motion. Everyday feedback keeps the 120/200/320 ms timings.
- The signal glow is allowed on the timeline line, the "now" dot, the next task's card, the progress head, and the Focus ring. No other glows, and still no blobs or gradients behind content.
- The landing page moves with scroll on every device, because the user asked for animation while scrolling on mobile: hero parallax, the steps' fill line, the timeline reveal, and one-time picture moves on the feature, number, and install tiles. Only pictures move; text never fades in.
- The "Dayline Bold" redesign (vivid cards, Bricolage Grotesque titles, ink pill menu, tickets, calendars, the report, the mascot with poses) is described at the end of design-rules.md and wins over the older rules there. A pastel version came before it; the user didn't like it.
- Focus mode is always dark.
