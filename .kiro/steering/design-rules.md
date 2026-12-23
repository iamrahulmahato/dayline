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

## "Dayline Bold" redesign, December 2026 (overrides the rules above where they conflict)

The user didn't like the calm notebook look or the pastel version after it, and asked for great graphics, animation, and motion, phone first, taken from the images in `Downloads/new-inspire` (ListEasy, Open Doo, Dailyflow, and similar Dribbble shots; ideas only, nothing copied). Dayline's orange stays the brand color.

- Feel: bold and playful. Warm paper (#F4F2EE light, #0E0E0F dark), white cards, and vivid cards in fixed colors that are the same in both themes: `--c-peach`, `--c-yellow`, `--c-lilac`, `--c-mint`, `--c-sky`, `--c-pink`, plus `--signal`. Text on vivid cards is #131313 (`.scope-vivid`). Ink cards (`--card-ink`) flip the tokens to light-on-dark inside them (`.scope-dark`). `data-tone` sets `--tone` (a soft tint, for picture tiles) and `--tone-vivid` (the card color).
- Type: Bricolage Grotesque 800 (one weight, `--font-display`) for titles, big numbers, card titles, and section headings, tracked tight (-0.035em to -0.055em). Instrument Sans for everything else. The system monospace (`--font-mono`, nothing to download) for eyebrows, times, and small labels, uppercase with wide tracking.
- Radii: controls 16px, cards 24–32px, sheets 32px; buttons, chips, segmented controls, and the menu are pills.
- App shell: the floating ink pill menu (Today, Timeline, an orange + that rises out of it, Upcoming, Done) with a lilac pill on the active tab. The header: living mark, bell, lilac initials avatar, a mono eyebrow ("Hi, Rahul"), the big title, a meta line, and the day's progress as one segment per task with a glowing head.
- Today: a week strip of circles (today orange, busy days yellow, done days green with a check, empty past days striped; tap a past day for Done, a later day for Upcoming), then the Next up ink card with big flat circles behind the picture, then Top 3 as a pile of tilted tickets, then "Also today" as white rounded cards. Section headings carry a small ink count pill.
- Tickets (Top 3): a vivid card per task in its category color (no two alike in the pile), picture on a white plate, a 36px check like a punched hole, the title in display type, steps as a dashed bar under a perforated line, and the place in the pile as a big faint number. Throw one right to finish it and left to snooze it (Done and Later stamps fade in); checking it stamps it and throws it off the pile. Long-press still lifts it to reorder.
- Upcoming opens with the next five weeks as a calendar of circles; Done opens with a report: a ring for how much of the week got done, days in a row, focus time, on-time share, and the week as a glowing line you can tap.
- Pictures: the toy objects in `art.tsx`, used big (40–110px) on plates and cards, never tiny. The mascot is `LiveMark` with a `pose` (stand, walk, wave, cheer) that adds arms and legs; it waves on empty Today and the sign-in page, naps under the moon on empty Upcoming and in the evening check-in, cheers with rings when the day is done, and walks a turning wheel inside the Focus ring.
- Motion is part of the design now: cards deal in with a small overshoot, numbers count up, rings and lines draw in, confetti in the card colors on every check, the mascot's moods and poses, and slow drifts on flat shapes. Everyday feedback still answers within 120–320ms, everything is transform, opacity, or SVG stroke, entrance animations use backwards fill only, and all of it stops with Reduce Motion.
- Shadows: soft floats on the menu, toasts, sheets, lifted tickets, and the home page collage. Blur behind the quick-add sheet.
- Home page, phones first: a dotted hero with the headline's "one line." on an orange marker swipe, two big pill buttons, and a collage of real app pieces around the waving mascot that fly in and drift apart on scroll; a tilted ink ticker band; feature cards with little moving scenes that swipe on phones (a grid on wide screens); the typing demo; the phone story; the timeline; number tiles; the comparison with Dayline as one orange column; install steps behind an Android or iPhone switch (iPhone first on Apple devices); the FAQ; and a big orange final card with the mascot jumping.
