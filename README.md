# Super To-Do

A calm, mobile-first to-do list that lays your day out on a timeline and reminds you on time, by phone notification or Telegram, until each task is done. It installs from the browser as an app on Android and iPhone.

**Live app:** https://super-todo-ten.vercel.app. Sign in with ID `demo` and password `demo1234`, or tap **Create an account**.

To put your own copy online, follow [SETUP.md](SETUP.md).

## What it does

- **Today**: Top 3 (long-press and drag to reorder), then the rest of today. Overdue tasks sort first. The header shows the weekday, "3 of 7 done", and a progress line with a glowing head. Banners offer to sort out tasks left from earlier days, and to move tasks to tomorrow when the day is overbooked.
- **Timeline** (`/timeline`): today as one glowing line between the start and end of your day. Tasks with a time sit at their time; tasks without one get suggested slots in the free time (Top 3 first, dashed outline). Missed tasks branch off the line with a Move button, the next task glows with a Start button for Focus, and anything that doesn't fit is listed as "Over by". **Use this plan** gives the suggested tasks their times, which turns their reminders on.
- **Upcoming**: later tasks grouped by day, with undated tasks under "No date".
- **Done**: this week's chart, days in a row, and focus minutes, then the last two weeks grouped by the day you finished them. Tap the circle to reopen a task.
- **Quick add**: the bar at the bottom springs up into a sheet with Today, Tomorrow, and Pick time. Plain words work too: "Call mom tomorrow 6pm 15 min !high" becomes a high-priority task for tomorrow at 18:00 that takes 15 minutes. Tap a recognised part to keep it in the title instead. The mic button fills the text by voice where the browser supports it.
- **Focus** (`/focus/<id>`): a dark screen with a ring that counts down the task's estimate, Pause, +5 min, and Done. It keeps the screen awake, chimes at the end, and saves the minutes.
- **Check-in** (`/review`): every open task from today and earlier, each with a checkbox, Tomorrow, Later, and delete, or Move all to tomorrow at once. The evening check-in notification opens it.
- **Task sheet** (also a direct URL, `/tasks/<id>`, which notifications open): title, day and time, priority, estimate, steps, notes, Top 3, snooze, Focus, delete.
- **Gestures**: swipe right to complete, left to snooze. The checkbox and the task sheet do the same.
- **Reminders** at the due time, or 10 or 30 minutes early: push notifications with Done and Snooze 1h buttons, and Telegram messages with the same buttons. An unanswered reminder repeats every 10, 15, or 30 minutes, up to 3 times. An evening check-in (20:00, 21:00, or 22:00) lists what's left.
- **Telegram capture**: a message to the bot, like "pay rent friday 9am", becomes a task, with an Undo button.
- **Optimistic saves**: every change shows at once. If a save fails, the change is undone on screen and a toast offers Retry.
- **Sign-in with an ID and a password.** No email needed. Passwords are stored as scrypt hashes. Sessions are random tokens in an HttpOnly cookie, kept in the database only as hashes, and last 30 days. Wrong tries are limited to 10 per ID and 30 per address every 15 minutes; new accounts to 10 per address an hour.
- **Landing page** (`/`): a live picture of the Timeline tab in a drawn phone, with a reminder, a focus timer, and a streak floating around it; the reminder story; a timeline that a light uncovers as you scroll; animated feature icons; install steps; FAQ.

## Stack

- Next.js 16 (App Router, Cache Components, Partial Prerendering), React 19, TypeScript, CSS Modules
- MongoDB through the official `mongodb` driver: MongoDB Atlas online, or the MongoDB server on this computer. There is no row level security, so every query on user data filters by `user_id`.
- Motion for React 15 (`motion/react`, loaded through `LazyMotion`), zustand, zod, web-push
- Vitest (unit tests, plus integration tests against a local MongoDB), Playwright, Lighthouse

## Run it locally

Needs Node 24 and MongoDB: the free MongoDB Community Server on this computer (it listens on `mongodb://127.0.0.1:27017`), or a free MongoDB Atlas cluster (SETUP.md, step 1).

```powershell
npm install
npm run setup:local     # writes .env.local: database address, secrets, and the test account
npx next dev            # http://localhost:3000
```

To use Atlas, paste its connection string into `MONGODB_URI` in `.env.local` and restart. On first start the app creates its indexes and the test account (`DEMO_ID` and `DEMO_PASSWORD`; `demo` and `demo1234` by default). While it runs here, the app sends reminders itself every minute (`LOCAL_CRON=1`).

A phone on the same Wi-Fi can open the app at this computer's address, for example `http://192.168.1.2:3000`.

## Checks

| Command | What it covers |
| --- | --- |
| `npm run lint`, `npm run typecheck` | ESLint (with React hooks rules) and TypeScript |
| `npm test` | Date and time-zone logic, list sorting, the day planner, plain-words parsing, stats, task rules, IDs and passwords, action tokens, reminder text and repeats, Telegram updates. With a local MongoDB running, also the data layer: accounts, keeping users apart, Top 3 ranks, claiming each reminder once, repeats, snooze, the evening check-in, streaks, the day window, account deletion, rate limits (in a `super_todo_test` database that is dropped afterwards) |
| `npm run test:e2e` | Quick add, complete and undo, swipes, snooze, failed saves and Retry, the task sheet and its URL, Top 3 drag, the cron endpoint and repeats, creating an account and signing in with an ID and password, Use this plan, plain-words quick add, the check-in and its Undo, Focus, the day window. Runs only against a MongoDB on this computer |
| `npm run screens` | Screenshots of every screen and the landing page at 360, 390, 430, 768, and 1280 px, light and dark, in `screenshots/` |
| `npm run lighthouse` | Mobile Lighthouse for `/`, `/login`, and a signed-in `/today` and `/timeline`, against `npm run build` and `npm start`. Each page runs 3 times (`LH_RUNS`) and the median run is reported |

`npm run icons` exports the favicon, app icons, maskable icon, Apple touch icon, notification badge, and social image from `assets/logo.svg`.

## How reminders work

1. Saving a task with a time sets `remind_at`: the due time minus your lead time. The rules live in one pure function, `applyTaskRules()` in `src/lib/server/task-rules.ts`, which every write goes through.
2. Every minute something calls `POST /api/cron/reminders` with the cron secret: the app itself when it runs on this computer (`src/instrumentation.ts`), or cron-job.org online.
3. The endpoint claims due reminders (`claimDueReminders()` in `src/lib/server/claims.ts`). A task is claimed only if its `remind_at` is still the value this run read, so two overlapping runs can't send it twice. Then it sends web push and Telegram messages.
4. Claiming also books the next repeat: `remind_at` moves `nag_minutes` ahead and `nag_count` goes up, until 3 repeats have gone out. The first reminder goes to the phone; repeats also go to Telegram. Without a push subscription, or with repeats off, Telegram gets the first one too. Changing the task's time or reopening it resets the count.
5. The same call claims evening check-ins (`claimDueReviews()`): once per local day, after the user's `review_minutes`, and only when tasks are left.
6. The notification buttons post a signed, week-long token to `/api/reminders/action`. Telegram buttons go to `/api/telegram/webhook`, which checks Telegram's secret header.
7. Snoozing moves the task's time and sets `remind_at` to the new time exactly.

The collections are `users`, `sessions`, `tasks`, `push_subscriptions`, `focus_sessions`, `telegram_link_codes`, and `login_attempts`. Their indexes (unique IDs, one task per Top 3 place, time-to-live for sessions, codes, and attempt counters) are created at startup in `src/lib/server/mongo.ts`. The earlier Supabase version is kept in `archive/supabase/` for reference.

## Where things are

```
src/app/(app)/           the app: layout streams the user's data into the client shell
src/app/api/             route handlers: tasks, profile, push, Telegram, cron, sign-in and new accounts
src/app/login/           sign-in and account creation with an ID and password
src/components/app/      shell, header, lists, sheets, quick add, store and actions
src/components/tasks/    task row, checkbox, swipe
src/components/timeline/ the timeline drawing, shared by the app and the landing page
src/components/landing/  landing page: hero picture, scroll story, timeline reveal, feature icons
src/lib/                 time-zone helpers, list logic, day planner, plain-words parser, stats, sign-in IDs, theme
src/lib/server/          MongoDB, task rules, accounts and sessions, rate limits, validation, push, Telegram, reminders
src/instrumentation.ts   the one-minute reminder timer when running on this computer
public/sw.js             service worker: push, notification buttons, offline page
scripts/                 icons, local and production settings, cron-job.org values, Telegram, Lighthouse
tests/unit/              pure logic
tests/integration/       the data layer against a local MongoDB
tests/e2e/               Playwright flows and screenshots
```

## Design decisions

The design rules live in `.kiro/steering/design-rules.md`. Where the rules conflicted, these choices were made:

- **Text on signal fills is #141414 in both themes.** Dark-mode ink on signal measures 2.4:1; #141414 on it measures 6.5:1.
- **Snoozed rows slide out to the left**, the same direction as the snooze swipe.
- **The medium-priority ring uses ink-2.** Ink-3 measures 2.6:1 on paper, below the 3:1 needed for a mark that carries meaning.
- **Only nested motion inside rows, sheets, and panels is detached from exit animations** (`OwnPresence`). In Motion 15, a nested animated element that unmounts while its parent animates out can leave the parent stuck on screen.
- **A few display moments go past the 400 ms limit, by request.** After the first version felt too plain, bolder graphics and a glowing timeline were asked for. So the timeline line draws in over 700 ms when the tab opens, a light runs down it (1.2 s) when the day is clear, sparks burst from a completed checkbox and from the progress head, the "now" dot pulses, light flows along the rest of the line, branches for missed tasks flicker, and a finished progress head pulses. Each one uses transform, opacity, or SVG stroke only, plays rarely or at the edge of attention, and turns off with Reduce Motion. Everyday feedback (press, check, sheets, tabs) keeps the original timings.
- **The landing page moves as you scroll, by request**: the hero's pieces drift at different speeds, the three reminder steps fill a line, a light uncovers the timeline, and each feature icon plays once. Text never fades in; only pictures move. All of it turns off with Reduce Motion.
- **Focus mode is always dark**, so the ring and the countdown stand out and the screen doesn't light up a dark room.
- **ID and password instead of email codes, and MongoDB instead of Supabase**, by request. Without row level security, the data layer takes the user's id as the first argument of every function and filters by it.
