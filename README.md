<p align="center">
  <img src="docs/brand/banner-light.png" alt="Dayline: your whole day on one line. Plans it. Reminds you until it's done." width="100%">
</p>

<p align="center">
  <b>The to-do list that plans your day, and keeps reminding you until it's done.</b><br>
  <a href="https://dayline-tasks.vercel.app"><b>Open the live app</b></a> ·
  Test login: ID <code>demo</code>, password <code>demo1234</code>
</p>

<p align="center">
  <img src="docs/screenshots/home-phone.png" width="200" alt="Home page on a phone">
  <img src="docs/screenshots/today.png" width="200" alt="Today: the week strip and the Next up card">
  <img src="docs/screenshots/top-three.png" width="200" alt="Top 3 as a pile of tilted tickets">
  <img src="docs/screenshots/focus.png" width="200" alt="Focus mode, with the mascot walking inside the ring">
</p>

## What it is

Dayline is a mobile-first to-do app that installs from the browser on Android and iPhone. Most to-do lists store your tasks and wait. Dayline does three more things:

1. **It plans your day.** Tasks with a time sit at their time on a glowing line; tasks without one are fitted into your free time, Top 3 first. One tap, **Use this plan**, gives them their times.
2. **It follows up.** A reminder you ignore comes back every 15 minutes, up to 3 times, on your phone and on Telegram. At 21:00 an evening check-in moves what's left to tomorrow.
3. **It rings with the internet off.** **Add to calendar** puts a task's alarm in your phone's own calendar, which rings with no connection.

## Only in Dayline

| | Dayline | Most to-do lists |
| --- | :---: | :---: |
| Plans your free time into a timeline | Yes | No |
| Asks again until the task is done | Up to 3 times | Once |
| Rings with the internet off | Through your calendar | No |
| Reads plain words: "call mom tomorrow 6pm 15 min !high" | Yes | Some |
| Focus timer on the task itself | Yes | Separate app |
| Evening check-in that moves what's left | Yes | No |
| Add tasks by Telegram message | Yes | No |
| Sign up without an email | Yes | No |

## Screens

| Home | Today | Top 3 tickets | Today, dark |
| :---: | :---: | :---: | :---: |
| <img src="docs/screenshots/home-phone.png" width="190"> | <img src="docs/screenshots/today.png" width="190"> | <img src="docs/screenshots/top-three.png" width="190"> | <img src="docs/screenshots/today-dark.png" width="190"> |
| **Upcoming calendar** | **Week report** | **Timeline** | **Plain words** |
| <img src="docs/screenshots/upcoming.png" width="190"> | <img src="docs/screenshots/week-stats.png" width="190"> | <img src="docs/screenshots/timeline.png" width="190"> | <img src="docs/screenshots/quick-add.png" width="190"> |
| **Add to calendar** | **Focus** | **All done** | **Evening check-in** |
| <img src="docs/screenshots/task-calendar.png" width="190"> | <img src="docs/screenshots/focus.png" width="190"> | <img src="docs/screenshots/all-done.png" width="190"> | <img src="docs/screenshots/check-in.png" width="190"> |
| **Feature cards** | **Only in Dayline** | **Typing demo** | **Sign in** |
| <img src="docs/screenshots/features.png" width="190"> | <img src="docs/screenshots/compare.png" width="190"> | <img src="docs/screenshots/type-demo.png" width="190"> | <img src="docs/screenshots/sign-in.png" width="190"> |

<p align="center"><img src="docs/screenshots/home-desktop.png" width="100%" alt="Home page on a computer"></p>

## Features

- **Today**: this week as a row of circles (tap a day to jump to it), then **Next up**: a dark card with the next task, its picture, how soon, the whole day as a strip, and a Start button. Then **Top 3** as a pile of tilted tickets: throw one right to finish it, left to snooze it, or long-press to reorder. Then the rest of today as cards. Overdue tasks sort first.
- **A picture for every task**: Dayline reads the title ("Call the dentist", "Pay rent", "Buy a birthday card") and gives the task a drawn picture and a color.
- **A mascot that's alive**: the D logo has eyes, arms, and legs. It blinks, follows your finger, winks when you finish a task, looks wide-eyed while something is overdue, jumps for joy when the day is done, naps at night, and walks a little wheel inside the Focus ring while you work. On the sign-in page it watches you type your ID and shuts its eyes for your password.
- **A floating menu**: Today, Timeline, Upcoming, and Done around a big orange **+** that opens quick add.
- **Upcoming** opens with the next five weeks as a calendar: busy days are yellow, with how many tasks they hold.
- **Timeline** (`/timeline`): the day as one glowing line. Missed tasks branch off it with a Move button, the next task glows, suggestions have a dashed outline, and anything that doesn't fit is listed as "Over by". When the day is clear, a light runs down the line.
- **Plain-words quick add**: "Call mom tomorrow 6pm 15 min !high" becomes a high-priority task tomorrow at 18:00 that takes 15 minutes. The mic button fills it in by voice.
- **Repeat reminders**: push notifications with Done and Snooze 1h buttons, every 10, 15, or 30 minutes until it's done (up to 3 repeats), and Telegram messages with the same buttons.
- **Add to calendar**: a calendar file with its own alarm (Apple, Samsung, Outlook calendars) or a Google Calendar link, so the reminder rings offline.
- **Focus** (`/focus/<id>`): a dark screen with a ring that counts down the task's estimate. It keeps the screen awake, chimes at the end, and counts the minutes.
- **Evening check-in** (`/review`): everything left from today and earlier, with Tomorrow, Later, and delete, or Move all to tomorrow, with Undo.
- **Done**: a weekly report: a ring for how much got done, days in a row, focus minutes, how much was on time, and the week as a glowing line you can tap to see that day.
- **Telegram**: send the bot "pay rent friday 9am" and it's on your list, with an Undo button.
- **Sign in with an ID and a password**, no email. A test account, `demo` / `demo1234`, comes with a sample day.
- **Every change shows at once** and saves in the background; a failed save is undone on screen with a Retry button.
- **Built for phones**: 44 px touch targets, swipe right to finish and left to snooze, sheets that stay above the keyboard, safe areas for the notch, light and dark themes, and Reduce Motion support.

## In numbers

| | |
| --- | --- |
| 15,200+ | lines of TypeScript, plus 7,000 lines of CSS, all written for this project |
| 116 | unit and database tests, plus 20 browser tests run on 5 screen sizes |
| 5 | screen sizes checked in light and dark: 360, 390, 430, 768, and 1280 px |
| 99 to 100 | Lighthouse mobile performance (median of 3 runs); accessibility, best practices, and SEO 100 on every page |
| 1.1 to 1.2 s | largest contentful paint on a simulated mid-range phone on slow 4G |
| 36 | icons drawn for the app, on a 24 px grid |
| 17 | pictures drawn in code for tasks and cards, plus a mascot with 8 moods and 4 poses |
| 17 | API routes, every one checking the signed-in user |
| 3 | repeat reminders before Dayline lets a task go |
| 0 | emails, ads, trackers, or paid plans |

## Stack

- **Next.js 16** (App Router, Cache Components, Partial Prerendering), React 19, TypeScript, CSS Modules
- **MongoDB Atlas** through the official `mongodb` driver; every query on user data filters by the signed-in user
- **Motion for React** (`motion/react`, loaded lazily), zustand, zod, web-push
- **Vercel** for hosting; cron-job.org calls the reminder job every minute
- **Vitest**, Playwright, Lighthouse

## Run it locally

Needs Node 24 and MongoDB: the free MongoDB Community Server on this computer, or a free Atlas cluster (SETUP.md, step 1).

```powershell
npm install
npm run setup:local     # writes .env.local: database address, secrets, and the test account
npx next dev            # http://localhost:3000
```

To use Atlas, paste its connection string into `MONGODB_URI` in `.env.local` and restart. On first start the app creates its indexes and the test account. While it runs on this computer, it sends reminders itself every minute (`LOCAL_CRON=1`).

To put your own copy online, follow [SETUP.md](SETUP.md).

## Checks

| Command | What it covers |
| --- | --- |
| `npm run lint`, `npm run typecheck` | ESLint (with React hooks rules) and TypeScript |
| `npm test` | Time zones, list sorting, the day planner, plain-words parsing, calendar files, stats, task rules, IDs and passwords, action tokens, reminders, Telegram. With a local MongoDB, also the data layer: keeping users apart, Top 3 ranks, claiming each reminder once, repeats, the check-in, streaks, rate limits |
| `npm run test:e2e` | Quick add, complete and undo, swipes, snooze, failed saves and Retry, the task sheet, Top 3 drag, the reminder job, creating an account and signing in, Use this plan, plain words, the check-in, Focus, the day window |
| `npm run screens` | Screenshots of every screen and the home page at 5 sizes, light and dark |
| `npm run lighthouse` | Mobile Lighthouse for `/`, `/login`, `/today`, and `/timeline`; median of 3 runs |

`npm run icons` exports the favicon, app icons, maskable icon, Apple touch icon, notification badge, social image, and these README banners from `assets/logo.svg`.

## How reminders work

1. Saving a task with a time sets `remind_at`: the due time minus your lead time. The rules live in one pure function, `applyTaskRules()`, which every write goes through.
2. Every minute something calls `POST /api/cron/reminders` with a secret: the app itself on this computer, or cron-job.org online.
3. Reminders are claimed with a compare-and-set on `remind_at`, so two overlapping runs can't send one twice. Then web push and Telegram go out.
4. Claiming books the next repeat, until 3 have gone out. A new time or reopening the task starts the count again.
5. The same call sends the evening check-in once per local day, only when tasks are left.
6. Notification buttons post a signed, week-long token; Telegram buttons go to a webhook that checks Telegram's secret header.

## The logo

<img src="docs/brand/logo.svg" width="72" align="left" alt="Dayline logo">

The mark is a **D** drawn as the timeline: the orange stem is your day, the light curve is a branch off it, and the glowing dot on the curve is "now". Two eyes inside the D keep watch. It's an SVG; every icon size is exported from it by a script, and in the app it's alive (`LiveMark`): it blinks, glances, follows the pointer, and has 8 moods, from happy to asleep. Given arms and legs (`pose`), it becomes the mascot: it stands, walks, waves, and jumps, with a ring of color around it when your day is done.

<br clear="left">

## Where things are

```
src/app/(app)/           the app: the layout streams the user's data into the client shell
src/app/api/             route handlers: tasks, profile, push, Telegram, reminders, sign-in
src/components/app/      shell, header, bottom menu, week strip, Next up, tickets, calendar, report, lists, sheets, quick add, store and actions
src/components/art.tsx   the pictures for tasks and cards; live-mark.tsx is the living logo and mascot
src/components/timeline/ the timeline, shared by the app and the home page
src/components/landing/  home page: hero collage, feature cards, typing demo, comparison, story, install switch, timeline reveal
src/lib/                 time zones, planner, plain-words parser, calendar files, stats
src/lib/server/          MongoDB, task rules, accounts and sessions, rate limits, push, Telegram
src/instrumentation.ts   the one-minute reminder timer on this computer
public/sw.js             service worker: push, notification buttons, offline page
scripts/                 icons, settings, Telegram, Lighthouse
tests/                   unit, integration (MongoDB), and Playwright tests
```

## Design decisions

The design rules live in `.kiro/steering/design-rules.md`. Where they conflicted, these choices were made:

- **Text on orange fills is #141414 in both themes**: light text on that orange measures 2.4:1; #141414 measures 6.5:1.
- **Glow and longer animations only in a few places, by request**: the timeline line, the "now" dot, the next task, the progress head, the Focus ring, and the home page. Everyday feedback stays at 120 to 320 ms, and everything turns off with Reduce Motion.
- **The home page is built for phones and moves on them**: the hero's collage flies in and drifts apart on scroll, a ticker band slides, the feature cards swipe and grow into place, the steps fill a line, a light uncovers the timeline, and numbers count up.
- **Focus mode is always dark.**
- **MongoDB and ID sign-in instead of Supabase and email codes**, by request. The earlier version is kept in `archive/supabase/`.
- **Bold and playful instead of the paper-notebook look**, by request (December 2026): vivid cards, Bricolage Grotesque titles, tilted tickets, calendars of circles, a weekly report, and a mascot with arms and legs. Dayline's orange stays the brand color. Cards keep the same vivid colors in dark mode with #131313 text on them, so every card keeps text at 4.5:1 or better.
- **Animation is part of the app now, by request**: cards deal in, numbers count up, rings and lines draw, confetti flies on every check, and the mascot reacts. Everyday feedback still answers within 120 to 320 ms, and all of it stops with Reduce Motion.
