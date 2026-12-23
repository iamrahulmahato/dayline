---
inclusion: always
---

# Super To-Do: design, mobile, and asset rules

Apply these rules to every task. They replace the "Mobile-first UI" line in the main prompt, and where they conflict with the main prompt, these rules win.

## Everything is made by Kiro

- Kiro writes all code, SQL, config, tests, and copy, and creates every asset: logo, app icons, social preview image, UI icons, empty states, and animations. Don't ask me to design, draw, record, or download anything.

- Logo: a simple SVG mark in ink and signal. A script (for example with sharp) exports every size from it: favicon, 192 and 512 PNG, a 512 maskable icon with safe padding, the 180px apple-touch-icon, and a 1200×630 social image. Add it as `npm run icons`.

- UI icons: draw your own set of about 20 icons as React SVG components on a 24px grid: 1.5px stroke, round caps and joins, `currentColor`. Animate state changes with Motion (the bell swings once, the clock hands turn on snooze, the check mark draws itself).

- Visuals are SVG, CSS, or live app UI only. No stock photos, raster illustrations, paid templates, paid icon packs, or paid fonts. Use only free, open-source packages.

- Don't copy code, images, or text from other websites or templates.

- I only do the steps that need my own accounts: create the free Supabase and Vercel accounts, create the Telegram bot in @BotFather, log in when a CLI asks, paste keys into env vars, and install the app on my phone. Give me click-by-click steps for each, and run every other command yourself.

## Mobile first

- Build for phones first and test at 360×800 (Android), 390×844 (iPhone), and 430×932 (large iPhone). Tablet (768px) and desktop (1280px) show the same centered column and must still look intentional.

- Portrait first; landscape must not break.

- Touch targets at least 44×44px with 8px between them. Main actions sit in the bottom half of the screen, within thumb reach. Nothing depends on hover.

- Inputs use 16px text so iPhone doesn't zoom in when you tap them. Use the right keyboard for each field (type="email", inputmode, enterkeyhint="done", autocomplete).

- Viewport: width=device-width, initial-scale=1, viewport-fit=cover. Never disable pinch zoom.

- Use 100dvh, not 100vh. The add bar and open sheets stay above the on-screen keyboard (visualViewport API).

- Respect the notch and home indicator with env(safe-area-inset-*).

- Set theme-color for light and dark so the status bar matches the app, and set the iOS status bar style through Next.js `appleWebApp` metadata.

- Sheets use overscroll-behavior: contain. Buttons use touch-action: manipulation and their own pressed state instead of the grey tap highlight.

- Every action updates the screen instantly, then saves in the background. If saving fails, undo the change and show a retry toast.

- Refresh data when the app comes back to the foreground (visibilitychange).

- Speed on a mid-range Android phone: Lighthouse mobile Performance and Accessibility of at least 90, LCP under 2.5 s, INP under 200 ms, CLS under 0.1.

## Direction

- Feel: a well-made paper notebook. Calm, typographic, lots of white space.

- Quiet by default, loud only when something is due. The signal color appears only on due and overdue tasks, progress, and the one main action on a screen.

- The app is opened many times a day, so motion is quick feedback, never decoration. Big scroll effects belong only on the landing page.

## Type

- Instrument Sans for all UI text. Instrument Serif only for display moments: screen titles and empty states. Load both with next/font/google.

- Mobile sizes: 13 meta, 16 body and inputs, 17 task title, 22 section, 34 serif title. Headings use -0.02em letter spacing.

- Times and counts use tabular figures (font-variant-numeric: tabular-nums).

## Color tokens (CSS variables)

- Light: paper #F6F5F1, surface #FFFFFF, ink #141414, ink-2 #5E5E5B, ink-3 #9A9A95, line #E4E2DC, signal #FF5A1F, signal-ink #C2410C

- Dark: paper #0E0E0D, surface #161615, ink #EDECE8, ink-2 #A3A29D, ink-3 #6E6D69, line #262624, signal #FF6A33, signal-ink #FF6A33

- Primary buttons: ink background, paper text. Signal is a fill or dot with ink text on top, never text on paper; "Overdue" text uses signal-ink.

- ink-3 is for disabled states and decorative marks only, never readable text. All text meets WCAG AA (4.5:1).

- Priority marks: high = small signal dot, medium = ink-3 ring, low = nothing. No rainbow tags.

## Layout

- Single column, left-aligned, 20px side padding, max width 560px on larger screens.

- 4px spacing grid. Radius: 8px for controls, 14px for sheets. Nothing else is rounded.

- Header: serif screen title (on Today, the weekday, e.g. "Saturday"), a small meta line ("12 December · 3 of 7 done"), and a 2px progress line in signal color. Text tabs below it (Today, Upcoming, Done); the active tab is ink with a 2px underline that slides between tabs.

- Task rows: no cards, no shadows. Hairline dividers, min height 56px, a 22px circle checkbox on the left (with a 44px tap area), the title, then one meta line (due time · estimate · 2/5 steps).

- An "Add a task" bar is pinned to the bottom. Settings open from an initials button in the header.

- Opening a task shows a bottom sheet that also works as a direct URL (/tasks/[id]), because notifications link there.

- Shadows only on sheets and on a row while it's dragged. Visible focus ring: 2px ink outline with 2px offset.

## Copy

- No emoji anywhere, including notification and Telegram buttons ("Done", "Snooze 1h").

- Short, plain copy: "Add a task", "Due 18:00", "3 left today". No exclamation marks, no hype words (unlock, supercharge, seamless, elevate).

## Motion (Motion for React: package `motion`, import from `motion/react`)

- Durations: 120ms press feedback, 200ms small changes, 320ms sheets and layout changes. Nothing in the app runs longer than 400ms.

- Enter with ease-out; exit faster with ease-in. Use springs for anything dragged or moving across the screen: { type: "spring", visualDuration: 0.35, bounce: 0.15 }. Bounce never above 0.2.

- Animate only transform and opacity, plus SVG stroke for check marks. Use Motion layout animations for reordering and collapsing rows.

- Wrap the app in <MotionConfig reducedMotion="user"> so movement becomes simple fades for people who turn on Reduce Motion.

- Native scrolling only: no smooth-scroll libraries, no scroll-jacking, no fade-up on every element. Lists render instantly.

- Load Motion features with LazyMotion to keep the bundle small.

## Signature interactions

1. Complete: the circle fills and a check mark draws (200ms), a line strikes through the title (250ms), then after 600ms the row collapses and moves to Done. The header count rolls to the new number and the progress line grows. A toast offers Undo for 4 seconds. Short vibration on Android.

2. Swipe a row right to complete, left to snooze (opens snooze options), with rubber-band resistance and a spring snap-back. Buttons do the same, so gestures are never the only way.

3. Quick add: a bottom sheet springs up from the add bar, with chips for Today, Tomorrow, and Pick time.

4. Top 3: long-press and drag to reorder (Motion Reorder). The row lifts slightly with a soft shadow while dragging.

5. Snooze: the row slides out to the right and a toast says "Snoozed until 18:00".

6. Switching tabs: a 150ms crossfade plus the sliding underline.

7. Everything for today done: the progress line completes and a serif line appears: "All clear for today." No confetti.

## Never (these make it look AI-made)

- Purple, indigo, or blue-to-purple gradients, gradient text, glowing blobs.

- Frosted-glass cards. Blur is allowed only behind the sticky header and the add bar.

- Inter, Roboto, Arial, or an unstyled shadcn/ui look. If you use shadcn/ui, restyle it to these tokens.

- List items as shadowed cards, or big radius on everything.

- Emoji, sparkle or rocket icons, stock 3D illustrations.

- Centered, marketing-style layouts inside the app.

- Hover scale or bounce on every button.

## Landing page (optional, after Phase 2)

- One page that explains the app and gets people to install it: hero, one scroll moment, a 3-step "how it reminds you" story, install steps for Android and iPhone, an FAQ, and a final call to action.

- The scroll moment: a simple CSS phone frame stays pinned while a reminder slides in, gets swiped Done, and the progress line fills (Motion useScroll).

- The phone frame shows the real app UI, built from the app's own components with sample data and animated in code. No videos or screenshots to prepare.

- On phones, the scroll moment becomes a short sequence that plays when it scrolls into view. Turn it off for reduced motion.

- Smooth scrolling (Lenis) is allowed on this page only, and never on touch devices.

- Mobile LCP under 2.5 s.

## Check before calling a screen done

If you can take screenshots (for example with Playwright), capture each changed screen at 360×800 and 390×844 in light and dark mode, and run Lighthouse in mobile mode. Compare the results with these rules and fix anything that breaks one.

## December 2026 redesign (overrides the rules above where they conflict)

The user asked for the look and motion of the "mintday" frames in `inspire-video/` (kept out of git), and for a living logo inspired by bloub.meowsora.com (ideas only; nothing copied). Keep Dayline's orange as the brand color.

- Feel: bright paper (#FBFAF7, line #EBE9E3) with pastel tiles: `--tile-peach`, `--tile-mint`, `--tile-sky`, `--tile-butter`, `--tile-lilac`, `--tile-rose` (dark variants in globals.css). Set a tile color with `data-tone="peach"` and read it as `--tone`. Text on tiles is ink, or ink mixed to 72% for secondary text (70% for bold 12px eyebrows); lower mixes fail 4.5:1.
- Type: Instrument Sans only. Display text (screen titles, big numbers, empty states, landing headings) is 700 with -0.035em tracking. Instrument Serif is gone.
- Radii: controls 14px, tiles 26px, sheets 28px; buttons, chips, segmented controls, and the menu are pills. These replace "8px / 14px, nothing else is rounded".
- Navigation: a floating pill menu at the bottom (Today, Timeline, a black round +, Upcoming, Done) replaces the text tabs; the active item gets a peach pill that slides (layoutId "nav-pill"). The + opens quick add. The header is not sticky: Dayline mark, a bell (check-in, badge = overdue count), the initials avatar, then the big title, the meta line, and a 6px progress pill with a glowing head.
- Today starts with tiles: a big "Next up" tile (category picture, countdown, day strip, round Start button), then "Done today" (week bars) and "In a row" (streak). Rows have a 44px picture tile on the left and the round check on the right.
- Pictures: `src/components/art.tsx`, flat toy-like SVG objects (shade, highlight, ground shadow, no gradients, no ids). `categoryFor()` in `src/lib/category.ts` picks one from the task title. These are allowed despite "no stock 3D illustrations": they are drawn here, in code.
- Living logo: `LiveMark` (`src/components/live-mark.tsx`) is the D mark with two eyes. It blinks, glances, follows the pointer or the last tap, and has moods: idle, happy, wink, wide (overdue, the "now" dot pulses), sleep (outside the day window, z's drift up), think (three dots), shy (password typing), oops (shake). A change of mood gives the tile a small jelly squash; `celebrate` sends colored rings around it once (front half over the tile, back half behind). The static `LogoMark` and every exported icon have the same eyes (`EYES` in logo.tsx, `EYE` in scripts/icons.mjs; keep them equal).
- Motion: tab changes slide in the direction of the menu (spring, opacity 200ms). Display moments may run past 400ms: the orbit rings (1.5s), mood squash (420ms), tile pictures popping in, the sleep z's, and slow floats on big pictures. Everyday feedback keeps 120/200/320ms. All of it is transform, opacity, or SVG stroke, and stops with Reduce Motion.
- Shadows: allowed on the floating menu, the toast, sheets, and a dragged row.
- Landing page: features, numbers, install steps, and the final call to action are pastel tiles with pictures; the compare table's Dayline column is one rounded peach tile; FAQ rows are rounded and turn butter when open; eyebrows are 12px bold uppercase. Section hairlines are gone. The top-left mark follows the pointer.
