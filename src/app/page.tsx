import type { Metadata } from "next";
import Link from "next/link";
import type { ArtKind } from "@/components/art";
import { ChevronDownIcon } from "@/components/icons";
import { HeroVisual } from "@/components/landing/hero-visual";
import { StoryMoment } from "@/components/landing/phone-demo";
import { FeatureArt, TimelineReveal } from "@/components/landing/scroll-effects";
import { CompareTable, HeroStrands, MobileCta, StatsStrip, TypeDemo } from "@/components/landing/showcase";
import styles from "@/components/landing/landing.module.css";
import { LiveMark } from "@/components/live-mark";
import { SAMPLE_NOW, SAMPLE_ZONE, sampleTask } from "@/components/sample-rows";
import { Timeline } from "@/components/timeline/timeline";
import controlStyles from "@/components/ui/controls.module.css";
import type { Tone } from "@/lib/category";
import { nextUp, planDay } from "@/lib/plan";

export const metadata: Metadata = {
  title: { absolute: "Dayline: your whole day on one line" },
  alternates: { canonical: "/" },
};

const STORY = [
  {
    title: "Add a task with a time",
    body: "Type \u201cCall the dentist 11am\u201d into the bar at the bottom. It picks the time out of your words.",
  },
  {
    title: "At that time, your phone reminds you",
    body: "A notification arrives when the task is due. If you don't answer, it asks again every 15 minutes, up to 3 times, and Telegram gets it too.",
  },
  {
    title: "Tap Done, or Snooze 1h",
    body: "Right from the reminder. The list updates itself, and when the day is done, it says so and goes quiet.",
  },
];

/** A sample Saturday at 10:30, laid out by the same planner the app uses. */
const SAMPLE_DAY = planDay(
  [
    sampleTask(21, { title: "Morning run", status: "done", completed_at: "2026-12-12T08:20:00.000Z" }),
    sampleTask(22, { title: "Send the invoice", due_at: "2026-12-12T09:30:00.000Z", estimate_minutes: 15 }),
    sampleTask(23, { title: "Water the plants", estimate_minutes: 10 }),
    sampleTask(24, { title: "Buy a birthday card", estimate_minutes: 20 }),
    sampleTask(25, {
      title: "Call the dentist",
      due_at: "2026-12-12T11:00:00.000Z",
      estimate_minutes: 15,
      priority: "high",
    }),
    sampleTask(26, { title: "Finish the report draft", estimate_minutes: 60, top_rank: 0 }),
  ],
  SAMPLE_NOW,
  SAMPLE_ZONE,
  { startMinutes: 8 * 60, endMinutes: 13 * 60 },
);

const FEATURES: { art: ArtKind; tone: Tone; title: string; body: string }[] = [
  {
    art: "task",
    tone: "peach",
    title: "Rings with the internet off",
    body: "Tap Add to calendar on any task. Your phone's own calendar keeps the alarm, so it rings on time even on a plane.",
  },
  {
    art: "call",
    tone: "sky",
    title: "Type it the way you'd say it",
    body: "\u201cCall mom tomorrow 6pm 15 min\u201d becomes a task for tomorrow at 18:00 that takes 15 minutes. Or tap the mic and say it.",
  },
  {
    art: "clock",
    tone: "butter",
    title: "It asks again",
    body: "A reminder you don't answer comes back every 15 minutes, up to 3 times. You can change the gap or turn it off.",
  },
  {
    art: "target",
    tone: "rose",
    title: "Focus on one task",
    body: "Press play on a task. The screen goes dark, a ring counts down its time, and the phone stays awake until you're done.",
  },
  {
    art: "moon",
    tone: "lilac",
    title: "An evening check-in",
    body: "At 21:00 it shows what's left. Move each task to tomorrow, finish it, or drop it, so the next day starts clean.",
  },
  {
    art: "flame",
    tone: "mint",
    title: "See your week",
    body: "The Done tab shows the last 7 days as bars you can tap, how many days in a row you finished something, and what the week was about.",
  },
  {
    art: "mail",
    tone: "sky",
    title: "Add from Telegram",
    body: "Send the bot a message like \u201cpay rent friday 9am\u201d and it's on your list, with an Undo button.",
  },
];

const FAQ = [
  {
    q: "Is it free?",
    a: "Yes. There are no ads, no trial, and no paid plan.",
  },
  {
    q: "Does the timeline change my tasks?",
    a: "Not until you say so. Suggested slots have a dashed outline. Tap Use this plan to give those tasks their times, and you can still change any of them.",
  },
  {
    q: "Does it work on iPhone?",
    a: "Yes, on iOS 16.4 or later. Add it to your Home Screen first: iPhone only sends reminders to web apps that are installed. The Done and Snooze buttons don't show on iPhone notifications, so tap the reminder to open the task. Telegram buttons work everywhere.",
  },
  {
    q: "Why Telegram?",
    a: "It's optional. Telegram delivers reminders to every device you use it on, even when no browser is open, and its Done and Snooze 1h buttons work on any phone.",
  },
  {
    q: "Is my list private?",
    a: "Your list belongs to your account, and every request checks that it's yours, so other accounts can't read it. Delete your account in Settings and everything in it is deleted with it.",
  },
  {
    q: "Does it work offline?",
    a: "It opens offline, and Add to calendar puts a task's alarm in your phone's own calendar, which rings without internet. Changes to the list need a connection; if one can't be saved, it's undone on screen and you can retry with one tap.",
  },
  {
    q: "Can I use it on my computer too?",
    a: "Yes. It's the same app in any browser, and the list stays in step everywhere you sign in.",
  },
];

export default function LandingPage() {
  return (
    <div className={styles.page}>
      <header className={styles.bar}>
        <Link href="/" className={styles.brand} aria-label="Dayline home">
          <LiveMark size={32} follow />
          <span>Dayline</span>
        </Link>
        <Link href="/today" className={styles.barLink}>
          Sign in
        </Link>
      </header>

      <main>
        <section className={styles.hero} aria-labelledby="hero-title">
          <HeroStrands />
          <div className={styles.heroText}>
            <p className={styles.heroBadge}>
              <span className={styles.heroBadgeDot} />
              New: reminders that ring with the internet off
            </p>
            <h1 id="hero-title" className={styles.heroTitle}>
              Your whole day on <span className={styles.heroAccent}>one line.</span>
            </h1>
            <p className={styles.heroBody}>
              Dayline is the to-do list that plans your day for you. It fits your tasks into a glowing timeline, keeps
              reminding you until each one is done, and stays quiet the rest of the time.
            </p>
            <div className={styles.actions}>
              <Link href="/today" className={[controlStyles.button, controlStyles.signal].join(" ")}>
                Open the app
              </Link>
              <a href="#install" className={[controlStyles.button, controlStyles.secondary].join(" ")}>
                How to install
              </a>
            </div>
          </div>
          <HeroVisual plan={SAMPLE_DAY} />
        </section>

        <section className={styles.section} aria-labelledby="numbers-title">
          <p className={styles.eyebrow}>In numbers</p>
          <h2 id="numbers-title" className={styles.sectionTitle}>
            Built to get things done, not to collect them.
          </h2>
          <StatsStrip />
        </section>

        <section className={styles.section} aria-labelledby="only-title">
          <p className={styles.eyebrow}>Only in Dayline</p>
          <h2 id="only-title" className={styles.sectionTitle}>
            What other lists leave to you.
          </h2>
          <p className={styles.sectionLede}>
            Most lists store your tasks and wait. Dayline plans when to do them, follows up until they&apos;re done, and
            tidies up what&apos;s left at night.
          </p>
          <CompareTable />
        </section>

        <section className={styles.section} aria-labelledby="type-title">
          <div className={styles.split}>
            <div>
              <p className={styles.eyebrow}>Capture</p>
              <h2 id="type-title" className={styles.sectionTitle}>
                Type it the way you&apos;d say it.
              </h2>
              <p className={styles.sectionLede}>
                The day, the time, how long it takes, and how important it is, read straight from your words. This
                demo runs on the same parser as the app. Or tap the mic and just say it.
              </p>
            </div>
            <TypeDemo />
          </div>
        </section>


        <section className={styles.section} aria-labelledby="how-title">
          <p className={styles.eyebrow}>How it reminds you</p>
          <h2 id="how-title" className={styles.sectionTitle}>
            Quiet by default. Clear when it&apos;s time.
          </h2>
          <div style={{ marginTop: 40 }}>
            <StoryMoment captions={STORY} />
          </div>
        </section>

        <section className={styles.section} aria-labelledby="timeline-title">
          <div className={styles.split}>
            <div>
              <p className={styles.eyebrow}>Timeline</p>
              <h2 id="timeline-title" className={styles.sectionTitle}>
                See the whole day on one line.
              </h2>
              <p className={styles.sectionLede}>
                Tasks with a time sit at their time. Tasks without one get the next free slot, Top 3 first. A missed task
                branches off the line so you can move it, and Use this plan keeps the times it picked.
              </p>
            </div>
            <div className={styles.timelineDemo} inert>
              <TimelineReveal>
                <Timeline
                  plan={SAMPLE_DAY}
                  timeZone={SAMPLE_ZONE}
                  nextId={nextUp(SAMPLE_DAY)?.task.id ?? null}
                  interactive={false}
                />
              </TimelineReveal>
            </div>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="features-title">
          <p className={styles.eyebrow}>Also in the app</p>
          <h2 id="features-title" className={styles.sectionTitle}>
            Small things that keep the list moving.
          </h2>
          <ul className={styles.features}>
            {FEATURES.map((f) => (
              <li key={f.title} className={styles.feature} data-tone={f.tone}>
                <h3 className={styles.featureTitle}>{f.title}</h3>
                <FeatureArt kind={f.art} className={styles.featureArt} />
                <p className={styles.featureBody}>{f.body}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="install" className={styles.section} aria-labelledby="install-title">
          <p className={styles.eyebrow}>Install</p>
          <h2 id="install-title" className={styles.sectionTitle}>
            Put it on your Home Screen.
          </h2>
          <p className={styles.sectionLede}>
            It installs from the browser in under a minute, with no app store. Then it opens like any other app.
          </p>
          <div className={styles.install}>
            <div className={styles.installCard} data-tone="mint">
              <FeatureArt kind="call" size={56} className={styles.installArt} />
              <h3>Android</h3>
              <p className={styles.installNote}>In Chrome</p>
              <ol className={styles.steps}>
                <li>Open this page in Chrome.</li>
                <li>Tap the menu (three dots), then Add to Home screen, or Install app.</li>
                <li>Open Dayline from your Home screen and sign in with your ID and password.</li>
                <li>Open Settings (your initials, top right) and turn on Phone notifications.</li>
              </ol>
            </div>
            <div className={styles.installCard} data-tone="sky">
              <FeatureArt kind="home" size={56} className={styles.installArt} />
              <h3>iPhone</h3>
              <p className={styles.installNote}>In Safari, iOS 16.4 or later</p>
              <ol className={styles.steps}>
                <li>Open this page in Safari.</li>
                <li>Tap Share, then Add to Home Screen, then Add.</li>
                <li>Open Dayline from your Home Screen and sign in with your ID and password.</li>
                <li>Open Settings, tap Turn on next to Phone notifications, then Allow.</li>
              </ol>
            </div>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="faq-title">
          <p className={styles.eyebrow}>Questions</p>
          <h2 id="faq-title" className={styles.sectionTitle}>
            Good to know
          </h2>
          <div className={styles.faq}>
            {FAQ.map((item) => (
              <details key={item.q}>
                <summary>
                  {item.q}
                  <ChevronDownIcon size={20} />
                </summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className={styles.final} aria-labelledby="final-title">
          <div className={styles.finalTile} data-tone="peach">
            <span className={styles.finalArt} aria-hidden="true">
              <LiveMark size={92} mood="happy" celebrate="view" float />
            </span>
            <h2 id="final-title" className={styles.sectionTitle}>
              Put your day on one line.
            </h2>
            <p className={styles.finalLede}>Pick an ID and a password. Your first list is one line away.</p>
            <div className={styles.actions}>
              <Link href="/today" className={[controlStyles.button, controlStyles.primary].join(" ")}>
                Open the app
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>Dayline. Made to be opened many times a day, and closed quickly.</footer>
      <MobileCta />
    </div>
  );
}
