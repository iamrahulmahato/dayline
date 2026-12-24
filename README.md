<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/brand/banner-dark.png">
  <img src="docs/brand/banner-light.png" alt="Dayline: your whole day on one line. Plans it. Reminds you until it's done." width="100%">
</picture>

Dayline is a to-do app for phones. It plans your day on a timeline and keeps reminding you until a task is done. It installs from the browser on Android and iPhone.

**Live app:** https://dayline-tasks.vercel.app (test login: ID `demo`, password `demo1234`)

| Today | Top 3 | Timeline | Quick add |
| :---: | :---: | :---: | :---: |
| <img src="docs/screenshots/today.png" width="190" alt="Today with the week strip and the Next up card"> | <img src="docs/screenshots/top-three.png" width="190" alt="Top 3 as a pile of tilted tickets"> | <img src="docs/screenshots/timeline.png" width="190" alt="The day as one line"> | <img src="docs/screenshots/quick-add.png" width="190" alt="Quick add reading a task typed in plain words"> |
| **Upcoming** | **Week report** | **Focus** | **Evening check-in** |
| <img src="docs/screenshots/upcoming.png" width="190" alt="The next five weeks as a calendar"> | <img src="docs/screenshots/week-stats.png" width="190" alt="The weekly report on the Done tab"> | <img src="docs/screenshots/focus.png" width="190" alt="Focus mode with a countdown ring"> | <img src="docs/screenshots/check-in.png" width="190" alt="The evening check-in"> |
| **Add to calendar** | **All done** | **Dark mode** | **Home page** |
| <img src="docs/screenshots/task-calendar.png" width="190" alt="A task with Add to calendar"> | <img src="docs/screenshots/all-done.png" width="190" alt="Today when every task is done"> | <img src="docs/screenshots/today-dark.png" width="190" alt="Today in dark mode"> | <img src="docs/screenshots/home-phone.png" width="190" alt="The home page on a phone"> |

## Features

- **Today**: the week as a row of circles, a Next up card with the next task and a Start button for Focus, then the Top 3 as tickets. Throw a ticket right to finish it, left to snooze it, or long-press to reorder.
- **Timeline**: the day as one line. Timed tasks keep their time, and untimed ones are fitted into your free time, Top 3 first. **Use this plan** saves the suggested times.
- **Quick add in plain words**: "Call mom tomorrow 6pm 15 min !high" becomes a high-priority task tomorrow at 18:00 that takes 15 minutes. The mic button takes it by voice.
- **Reminders that repeat**: web push and Telegram messages with Done and Snooze 1h buttons. An unanswered reminder comes back every 10, 15, or 30 minutes, up to 3 times.
- **Add to calendar**: an .ics file with an alarm, or a Google Calendar link, so the phone's own calendar rings even when it's offline.
- **Evening check-in**: the tasks left over from today and earlier, to move to tomorrow, give a new time, or drop.
- **Focus**: a countdown ring for one task's estimate. It keeps the screen awake and logs the minutes.
- **Upcoming and Done**: the next five weeks as a calendar, and a weekly report with days in a row, focus time, and how much was done on time.
- **Telegram bot**: send it "pay rent friday 9am" to add a task.
- **Sign-in with an ID and a password**, without an email address.
- **Instant changes**: every change shows at once and saves in the background. A failed save rolls back with a Retry button.
- Light and dark themes, Reduce Motion support, and a logo mascot that reacts to your day.

## Stack

Next.js 16 (App Router, Cache Components), React 19, TypeScript, CSS Modules, MongoDB with the official driver, Motion, zustand, zod, and web-push. It runs on Vercel, and cron-job.org calls the reminder job every minute. Tests use Vitest and Playwright.

## Run it locally

You need Node.js 20.9 or later and MongoDB: either MongoDB Community Server on your computer or a free Atlas cluster.

```bash
npm install
npm run setup:local   # writes .env.local: database address, secrets, and a test account
npm run dev           # http://localhost:3000
```

To use Atlas, put its connection string in `MONGODB_URI` in `.env.local`. On first start the app creates its indexes and the test account. While it runs locally, it sends due reminders itself every minute (`LOCAL_CRON=1`).

[SETUP.md](SETUP.md) explains how to put your own copy online.

## Checks

| Command | What it runs |
| --- | --- |
| `npm run lint`, `npm run typecheck` | ESLint and TypeScript |
| `npm test` | Unit tests, and the data layer tests when MongoDB runs locally |
| `npm run test:e2e` | Playwright tests against the app on `localhost:3000`. Start the app first. They only run against a local MongoDB, because they delete data. |
| `npm run screens` | Screenshots of every screen at 5 sizes, in light and dark mode |
| `npm run lighthouse` | Mobile Lighthouse for `/`, `/login`, `/today`, and `/timeline`, against a running production build |
| `npm run icons` | Exports the favicon, app icons, social image, and README banners |

## How reminders work

1. Every task write goes through `applyTaskRules()`. Saving a task with a time sets `remind_at` to the due time minus the user's lead time.
2. Every minute, `POST /api/cron/reminders` runs with a secret. cron-job.org calls it online, and the app calls it itself locally.
3. Each due reminder is claimed with a compare-and-set on `remind_at`, so overlapping runs send it once. Then web push and Telegram messages go out.
4. The claim books the next repeat, until 3 have gone out. A new time or reopening the task starts the count again.
5. The same job sends the evening check-in once per local day, only when tasks are left.
6. Notification buttons post a signed token that expires after a week. Telegram buttons go to a webhook that checks Telegram's secret header.

## Where things are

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

## Design notes

<img src="docs/brand/logo.svg" width="64" align="left" alt="Dayline logo">

The logo is a **D** drawn as the timeline: the orange stem is the day and the dot is "now". In the app it has eyes, moods, and poses (`LiveMark`).

<br clear="left">

- Phones come first: every screen is checked at 360, 390, and 430 px wide, with 44 px touch targets, sheets that stay above the keyboard, and room for the notch.
- Text on orange is #131313 in both themes, for contrast.
- Things move with transforms and opacity, and all animation stops with Reduce Motion.
- There is no row level security in MongoDB, so every query on user data filters by the signed-in user's id.
- Sessions are random tokens in an HttpOnly cookie, stored only as a SHA-256 hash. Passwords are hashed with scrypt, and sign-in attempts are rate limited.
