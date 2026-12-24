<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/mascot-dark.svg">
    <img src="docs/brand/mascot-light.svg" width="200" alt="The Dayline mascot, a D-shaped logo with eyes, jumping for joy">
  </picture>
</p>

<h1 align="center">Dayline</h1>

<p align="center">
  <b>The to-do list that plans your day and keeps reminding you until each task is done.</b><br>
  A mobile-first web app for Android and iPhone, built with Next.js, React, TypeScript, and MongoDB.
</p>

<p align="center">
  <a href="https://dayline-tasks.vercel.app"><img alt="Live demo" src="https://img.shields.io/badge/Live_demo-dayline--tasks.vercel.app-FF5A1F?style=for-the-badge"></a>
</p>

<p align="center">
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white">
  <img alt="React 19" src="https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white">
  <img alt="TypeScript strict" src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white">
  <img alt="MongoDB Atlas" src="https://img.shields.io/badge/MongoDB-Atlas-47A248?logo=mongodb&logoColor=white">
  <img alt="Installable PWA" src="https://img.shields.io/badge/PWA-installable-FF5A1F?logo=pwa&logoColor=white">
  <img alt="Tests: Vitest and Playwright" src="https://img.shields.io/badge/tests-Vitest%20%2B%20Playwright-2E7D32">
  <img alt="Deployed on Vercel" src="https://img.shields.io/badge/deployed_on-Vercel-000000?logo=vercel&logoColor=white">
</p>

<p align="center">Try it with the test account: ID <code>demo</code>, password <code>demo1234</code></p>

| Today | Top 3 | Timeline | Quick add |
| :---: | :---: | :---: | :---: |
| <img src="docs/screenshots/today.png" width="190" alt="Today with the week strip and the Next up card"> | <img src="docs/screenshots/top-three.png" width="190" alt="Top 3 as a pile of tilted tickets"> | <img src="docs/screenshots/timeline.png" width="190" alt="The day as one line"> | <img src="docs/screenshots/quick-add.png" width="190" alt="Quick add reading a task typed in plain words"> |
| **Upcoming** | **Week report** | **Focus** | **Evening check-in** |
| <img src="docs/screenshots/upcoming.png" width="190" alt="The next five weeks as a calendar"> | <img src="docs/screenshots/week-stats.png" width="190" alt="The weekly report on the Done tab"> | <img src="docs/screenshots/focus.png" width="190" alt="Focus mode with a countdown ring"> | <img src="docs/screenshots/check-in.png" width="190" alt="The evening check-in"> |
| **Add to calendar** | **All done** | **Dark mode** | **Home page** |
| <img src="docs/screenshots/task-calendar.png" width="190" alt="A task with Add to calendar"> | <img src="docs/screenshots/all-done.png" width="190" alt="Today when every task is done"> | <img src="docs/screenshots/today-dark.png" width="190" alt="Today in dark mode"> | <img src="docs/screenshots/home-phone.png" width="190" alt="The home page on a phone"> |

## About

Most to-do apps store your tasks and wait for you to come back. Dayline does two more things: it fits your tasks into the free time of your day, and when a task is due it reminds you, then asks again if you don't answer.

It is a complete product, built end to end: sign-in, a database, a background job, push notifications, a Telegram bot, offline support, and tests on five screen sizes. It installs from the browser, so there is no app store.

## Features

**Plan the day**

- **Today**: the week as a row of circles, a Next up card with a countdown and a Start button for Focus, then the Top 3 as tickets. Throw a ticket right to finish it, left to snooze it, or long-press to reorder. The rest of today follows, overdue first.
- **Timeline**: the day as one line. Timed tasks keep their time, and untimed ones are fitted into your free time, Top 3 first. **Use this plan** saves the suggested times. What doesn't fit is shown as "Over by", with a button to move it to tomorrow.
- **Upcoming**: the next five weeks as a calendar, then the tasks day by day, then the ones without a date.

**Get reminded**

- **Web push notifications** with Done and Snooze 1h buttons.
- **Repeats**: an unanswered reminder comes back every 10, 15, or 30 minutes, up to 3 times. Repeats also go to Telegram.
- **Evening check-in** at 20:00, 21:00, or 22:00 for the tasks left over, to move them to tomorrow, give them a new time, or drop them.
- **Add to calendar**: an .ics file with an alarm, or a Google Calendar link, so the phone's own calendar rings even when it's offline.

**Add tasks fast**

- **Plain words**: "Call mom tomorrow 6pm 15 min !high" becomes a high-priority task tomorrow at 18:00 that takes 15 minutes.
- **Voice**: the mic button fills in quick add.
- **Telegram bot**: send it "pay rent friday 9am" to add a task, with an Undo button.

**Focus and review**

- **Focus mode**: a countdown ring for one task's estimate. It keeps the screen awake, chimes at the end, and logs the minutes.
- **Done tab**: a weekly report with the share of tasks done, days in a row, focus time, and how much was done on time. Tap a day to see what you finished.

**Made for phones**

- Every change shows at once and saves in the background. A failed save rolls back with a Retry button.
- Swipe right to finish and left to snooze, with buttons for the same actions.
- 44 px touch targets, sheets that stay above the keyboard, room for the notch, light and dark themes, and Reduce Motion support.
- Installable as an app, with an offline page.
- Sign-in with an ID and a password, without an email address. Deleting the account deletes all its data.

## Tech stack

| Area | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, Cache Components, Partial Prerendering), React 19, TypeScript in strict mode |
| Styling and motion | CSS Modules with design tokens, Motion for React (loaded after the first paint), icons and pictures drawn as SVG in code |
| Client state | zustand, one store per app shell, with optimistic updates |
| Validation | zod on every route handler |
| Database | MongoDB Atlas with the official Node.js driver |
| Notifications | Web Push (VAPID) through a service worker, and the Telegram Bot API |
| Hosting and jobs | Vercel; cron-job.org calls the reminder job every minute |
| Testing | Vitest (unit, and integration against a real MongoDB), Playwright (5 screen sizes), Lighthouse |

## Architecture

```mermaid
flowchart LR
  subgraph Device["Phone or computer"]
    UI["App UI<br/>React + zustand"]
    SW["Service worker"]
  end
  subgraph Vercel["Vercel"]
    SSR["Pages<br/>server components"]
    API["Route handlers<br/>/api/*"]
  end
  DB[("MongoDB Atlas")]
  CRON["cron-job.org<br/>every minute"]
  PUSH["Web Push service"]
  TG["Telegram Bot API"]

  UI -->|JSON requests| API
  SSR --> DB
  API --> DB
  CRON -->|reminder job| API
  API -->|reminders| PUSH --> SW
  SW -->|Done, Snooze 1h| API
  API <-->|messages and buttons| TG
```

1. **First load.** The app layout checks the session and loads the user's tasks on the server, inside `<Suspense>`. A skeleton is prerendered as a static shell, and the data streams into it.
2. **Navigation.** After that, the client shell draws every tab from the URL. Switching tabs uses `history.pushState`, so it needs no server round trip.
3. **Changes.** A change shows on screen at once and saves in the background. Saves for the same task run in order through a promise queue. If a save fails, the fields that nothing else has changed go back, and a Retry toast appears.
4. **Route handlers** check the Origin header, the session, and the input (zod) before they touch the database. Every query filters by the signed-in user's id.
5. **Task rules.** Every task write goes through `applyTaskRules()`, one pure function that sets completion times, frees Top 3 places, and arms or clears reminders. `patchTask()` re-reads and retries when the task changed in between.

## How reminders work

1. Saving a task with a time sets `remind_at` to the due time minus the user's lead time.
2. Every minute, `POST /api/cron/reminders` runs with a secret. cron-job.org calls it online, because Vercel's free plan can't run a job that often. Locally, the app calls it itself (`LOCAL_CRON=1`).
3. Each due reminder is claimed with a compare-and-set on `remind_at`, so two overlapping runs can't send it twice. Then web push and Telegram messages go out.
4. The claim books the next repeat, until 3 have gone out. A new time or reopening the task starts the count again.
5. The same job sends the evening check-in once per local day, only when tasks are left.
6. Notification buttons post a signed token that expires after a week, because the service worker has no session cookie. Telegram buttons go to a webhook that checks Telegram's secret header.

## The day planner

`planDay()` in `src/lib/plan.ts` is the one planner that the Timeline, the Next up card, and the home page all use. Timed tasks keep their time. Untimed tasks get the first free slot after now inside the user's day window, Top 3 first, on 5-minute steps, using each task's estimate or 30 minutes. What doesn't fit before the day ends is overflow. Nothing is saved until the user taps **Use this plan**.

## Data model

| Collection | What it holds | Notable indexes |
| --- | --- | --- |
| `users` | Sign-in ID, password hash, settings, Telegram link | Unique ID; unique Telegram chat |
| `sessions` | SHA-256 hash of each session token, expiry | TTL on the expiry |
| `tasks` | Title, notes, day, time, priority, estimate, steps, Top 3 rank, reminder state | Unique Top 3 rank per user; partial index on `remind_at` for the job |
| `push_subscriptions` | One entry per browser | Unique endpoint |
| `focus_sessions` | Finished Focus sessions | User and start time |
| `telegram_link_codes` | One-time codes for connecting Telegram | TTL |
| `login_attempts` | Counters for rate limits | TTL |

There are no migrations: the app creates its indexes when it starts.

## API

| Method | Path | What it does |
| --- | --- | --- |
| `POST` | `/api/auth/signup` | Create an account and sign in |
| `POST` | `/api/auth/login`, `/api/auth/signout` | Sign in, sign out |
| `GET`, `POST` | `/api/tasks` | List tasks, add a task |
| `PATCH`, `DELETE` | `/api/tasks/[id]` | Edit or delete a task |
| `POST` | `/api/tasks/[id]/snooze` | Snooze a task |
| `POST` | `/api/tasks/bulk` | Move several tasks at once (Use this plan, the check-in) |
| `PUT` | `/api/top` | Reorder the Top 3 |
| `PATCH` | `/api/profile` | Change settings |
| `DELETE` | `/api/account` | Delete the account and everything in it |
| `POST` | `/api/focus` | Save a finished Focus session |
| `POST`, `DELETE` | `/api/push` | Save or remove this browser's push subscription |
| `POST` | `/api/test-reminder` | Send a test reminder |
| `POST`, `DELETE` | `/api/telegram/link` | Connect or disconnect Telegram |
| `POST` | `/api/telegram/webhook` | Messages and button taps from Telegram |
| `POST` | `/api/reminders/action` | Done and Snooze 1h from a notification |
| `POST` | `/api/cron/reminders` | The every-minute reminder job |

## Security

- **Passwords** are hashed with scrypt (N=2^15, r=8, p=3) and a random salt, and compared in constant time. A sign-in with an unknown ID still runs a hash, so the response time doesn't reveal which IDs exist.
- **Sessions** are 32 random bytes in an HttpOnly, SameSite=Lax cookie (Secure on https). The database stores only a SHA-256 hash of the token. Sessions last 30 days and renew when less than half is left.
- **Rate limits**: 10 wrong passwords per ID and 30 per address in 15 minutes, and 10 new accounts per address per hour.
- **Requests**: every user route checks the session and validates its input with zod, and write requests must come from the same site (Origin header).
- **Data access**: MongoDB has no row level security, so every query on user data filters by the signed-in user's id.
- **Secrets**: notification buttons carry an HMAC-signed token. The reminder job and the Telegram webhook compare their secrets in constant time.
- **Headers**: HSTS, `X-Frame-Options: DENY`, `nosniff`, a strict referrer policy, and a permissions policy.

## Performance and accessibility

Measured with `npm run lighthouse`: mobile mode (a simulated mid-range phone on slow 4G), median of 3 runs, on a local production build.

| Page | Performance | Accessibility | Best practices | SEO | Largest contentful paint |
| --- | :---: | :---: | :---: | :---: | :---: |
| Home | 98 | 100 | 100 | 100 | 1.2 s |
| Sign in | 99 | 100 | 100 | 100 | 1.1 s |
| Today | 99 | 100 | 100 | not indexed | 1.2 s |
| Timeline | 98 | 100 | 100 | not indexed | 1.2 s |

The app pages are kept out of search results on purpose (`noindex`), which is why Lighthouse gives them a lower SEO score. What keeps the pages fast: a prerendered static shell with the data streamed in, Motion features loaded after the first paint, the Focus screen loaded only when opened, fonts self-hosted through `next/font`, pictures drawn as SVG, and no layout shift.

## Testing

- **Unit tests (Vitest)**: time zones and daylight saving, list sorting, the day planner, the plain-words parser, task rules, IDs and passwords, calendar files, stats, signed tokens, reminder text, and the Telegram bot.
- **Integration tests (Vitest and a real MongoDB)**: users can't see each other's tasks, retried creates don't duplicate, Top 3 places stay unique, overlapping job runs claim each reminder once, repeats stop after 3, the check-in goes out once a day, and rate limits hold.
- **Browser tests (Playwright)**: quick add, completing and undo, swipes, failed saves and Retry, deep links to a task, Top 3 drag, the reminder job, sign-up and sign-in, Use this plan, the check-in, Focus, and settings. They run at 360, 390, 430, 768, and 1280 px.

That is 116 unit and integration tests, and 14 browser tests at 5 screen sizes.

## Project structure

```
src/app/(app)/            app pages; the layout streams the user's data into the client shell
src/app/api/              route handlers: zod validation, same-origin check, signed-in user
src/components/app/       shell, header, bottom menu, Today, Upcoming, Done, sheets, quick add, store
src/components/landing/   the home page
src/components/timeline/  the timeline, shared by the app and the home page
src/lib/                  time zones, the day planner, the plain-words parser, calendar files
src/lib/server/           MongoDB, task rules, accounts and sessions, rate limits, push, Telegram
public/sw.js              service worker: push, notification buttons, offline page
scripts/                  icons, environment setup, Telegram, Lighthouse
tests/                    unit, integration, and Playwright tests
```

## Run it locally

You need Node.js 20.9 or later and MongoDB: either MongoDB Community Server on your computer or a free Atlas cluster.

```bash
npm install
npm run setup:local   # writes .env.local: database address, secrets, and a test account
npm run dev           # http://localhost:3000
```

To use Atlas, put its connection string in `MONGODB_URI` in `.env.local`. On first start the app creates its indexes and the test account. While it runs locally, it sends due reminders itself every minute (`LOCAL_CRON=1`).

| Command | What it runs |
| --- | --- |
| `npm run lint`, `npm run typecheck` | ESLint and TypeScript |
| `npm test` | Unit tests, and the integration tests when MongoDB runs locally |
| `npm run test:e2e` | Playwright tests against the app on `localhost:3000`. Start the app first. They only run against a local MongoDB, because they delete data. |
| `npm run screens` | Screenshots of every screen at 5 sizes, in light and dark mode |
| `npm run lighthouse` | Mobile Lighthouse for `/`, `/login`, `/today`, and `/timeline`, against a running production build |
| `npm run icons` | Exports the favicon, app icons, social image, and the README mascot |

To put your own copy online (Atlas, Vercel, cron-job.org, Telegram), follow [SETUP.md](SETUP.md).

## Design notes

<img src="docs/brand/logo.svg" width="64" align="left" alt="Dayline logo">

The logo is a **D** drawn as the timeline: the orange stem is the day and the dot is "now". In the app it has eyes, moods, and poses (`LiveMark`): it winks when you finish a task, goes wide-eyed while something is overdue, and jumps for joy when the day is done.

<br clear="left">

- Phones come first: every screen is checked at 360, 390, and 430 px wide.
- Text on orange is #131313 in both themes, for contrast.
- Things move with transforms and opacity, and all animation stops with Reduce Motion.
- Icons, pictures, and the mascot are SVG drawn in code.

## Author

Made by [Rahul](https://github.com/iamrahulmahato).
