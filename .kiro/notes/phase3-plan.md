# Phase 3: what makes it different (user asked for all of A-E, a timeline, bold graphics)

Status legend: [ ] todo, [x] done

## Data (migration 20261214120000_plan_focus_review.sql)
- [x] profiles: day_start_minutes (480), day_end_minutes (1320), nag_minutes (15; 0/10/15/30/60), review_minutes (1260, null = off), review_sent_on (server only)
- [x] tasks.nag_count (server only); trigger resets it when due_at changes or a task is reopened
- [x] claim_due_reminders: repeats every nag_minutes, max 3 repeats; returns repeat_number, repeats_on
- [x] claim_due_reviews(): once per local day after review time; returns open_count
- [x] focus_sessions table + RLS (task must be the user's own)
- [x] my_stats(): streak_before_today, focus minutes per day (8 days)
- [x] pgTAP tests; fix old test (nag default 15 means remind_at is no longer null after a claim)

## Shared logic (pure, unit tested)
- [x] src/lib/parse.ts: "call mom tomorrow 6pm 15 min !high" -> title, day, time, estimate, priority; skip set to undo a part
- [x] src/lib/plan.ts: planDay(tasks, now, tz, window) -> items (done/timed/planned/overdue), earlier, overflow, free/planned/over minutes, range
- [x] src/lib/stats.ts: last 7 days, streak

## Server
- [x] Profile type + data.ts + schemas (new profile fields, bulk, focus)
- [x] POST /api/tasks/bulk, POST /api/focus, stats in GET /api/tasks
- [x] reminders: repeat body text, Telegram escalation (repeat or no push), evening review sender
- [x] Telegram: plain text -> task (parse with user tz), Undo button, review:tomorrow callback
- [x] cron route: reminders + reviews

## Client
- [x] Timeline tab (glowing line, hour ticks, now orb, nodes, branches for overdue, suggested slots, overflow zone, "Use this plan", comet sweep when all clear)
- [x] Focus mode /focus/[id] (dark, glowing ring, pause, +5 min, done, chime, wake lock)
- [x] Review sheet /review (tomorrow / later / drop / done, move all)
- [x] Today banners (earlier days, over by X)
- [x] Quick add: parsed chips + mic (Web Speech)
- [x] Done tab: week chart, streak, focus minutes
- [x] Sparks on complete, progress orb, day-clear burst, richer empty states
- [x] Settings: my day, remind again, evening check-in
- [x] nav/proxy/pages for /timeline /review /focus/[id]

## Phase 4 (user asked: MongoDB instead of SQL, ID + password sign-in, a test ID, landing graphics)
- [x] MongoDB data layer (src/lib/server/mongo.ts, task-store, task-rules, users, claims, cycle, session, rate-limit); Supabase moved to archive/supabase
- [x] ID + password sign-in and sign-up; demo account from DEMO_ID/DEMO_PASSWORD (demo / demo1234)
- [x] Local reminder timer (src/instrumentation.ts, LOCAL_CRON=1); cron-job.org online (SETUP.md step 5)
- [x] Landing: hero picture (phone + floating cards, parallax), steps rail, timeline reveal, feature icon moves
- [x] Tests: 93 unit + integration (local MongoDB), 70 e2e runs, 30 screenshot runs; Lighthouse median 96-99
- [ ] Waiting on the user: Atlas connection string in .env.local (SETUP.md step 1), then Vercel and cron-job.org

## Finish
- [x] Landing: timeline section + features
- [x] Record the display-moment exceptions (in project.md "Decisions on rule conflicts", leaving the user's design-rules.md as pasted), project.md, README
- [x] lint, typecheck, unit, db, e2e (new flows: tests/e2e/features.spec.ts; cron repeats in app.spec.ts)
- [x] screenshots at all 5 sizes (npm run screens: 30 runs pass), Lighthouse on a production build (median of 3: landing 99, login 100, today 100, timeline 99; a11y/BP/SEO 100; LCP 0.9 s)
- Fixed on the way: timeline done-card contrast, timeline CSS behind next/dynamic (LCP 3.7 s), my_stats() 30 ms zone lookup (new migration 20261214130000_fast_stats.sql), skeleton tabs, 3-button sheet footer, drawn-phone tabs on the landing page, Undo after a bulk move now restores Top 3
