import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRightIcon, ChevronDownIcon, ChevronRightIcon } from "@/components/icons";
import { FeatureCards } from "@/components/landing/feature-cards";
import { HeroCollage } from "@/components/landing/hero-collage";
import { InstallTabs } from "@/components/landing/install-tabs";
import { StoryMoment } from "@/components/landing/phone-demo";
import { TimelineReveal } from "@/components/landing/scroll-effects";
import { CompareTable, MobileCta, StatsStrip, TypeDemo } from "@/components/landing/showcase";
import styles from "@/components/landing/landing.module.css";
import { LiveMark } from "@/components/live-mark";
import { SAMPLE_NOW, SAMPLE_ZONE, sampleTask } from "@/components/sample-tasks";
import { Timeline } from "@/components/timeline/timeline";
import controlStyles from "@/components/ui/controls.module.css";
import { nextUp, planDay } from "@/lib/plan";
import { appUrl } from "@/lib/server/env";
import { AUTHOR, SITE_DESCRIPTION, SITE_TITLE } from "@/lib/site";

export const metadata: Metadata = {
  title: { absolute: SITE_TITLE },
  alternates: { canonical: "/" },
};

// Tells search engines the site's name and what the app is (schema.org).
const STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebSite", name: "Dayline", url: appUrl() },
    {
      "@type": "WebApplication",
      name: "Dayline",
      url: appUrl(),
      description: SITE_DESCRIPTION,
      image: `${appUrl()}/opengraph-image.png`,
      applicationCategory: "ProductivityApplication",
      operatingSystem: "Android, iOS, Windows, macOS, Linux",
      browserRequirements: "A current web browser",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      author: { "@type": "Person", name: AUTHOR.name, url: AUTHOR.url },
    },
  ],
};

const STORY = [
  {
    title: "Add a task with a time",
    body: "Tap + and type \u201cCall the dentist 11am\u201d. It picks the time out of your words.",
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

const MARQUEE = [
  "Plans your free time",
  "Asks again until it's done",
  "Rings with the internet off",
  "Reads plain words",
  "Focus timer",
  "Evening check-in",
  "Add from Telegram",
  "No email needed",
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

// Hidden from screen readers: the sections below say the same things.
function Marquee() {
  const items = [...MARQUEE, ...MARQUEE];
  return (
    <div className={styles.marquee} aria-hidden="true">
      <div className={styles.marqueeTrack}>
        {items.map((text, i) => (
          <span key={i} className={styles.marqueeItem}>
            {text}
            <span className={styles.marqueeDot} />
          </span>
        ))}
      </div>
    </div>
  );
}

export default function LandingPage() {
  return (
    <div className={styles.page}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA).replace(/</g, "\\u003c") }}
      />
      <header className={styles.bar}>
        <Link href="/" className={styles.brand} aria-label="Dayline home">
          <LiveMark size={34} follow />
          <span>Dayline</span>
        </Link>
        <Link href="/today" className={styles.barLink}>
          Sign in
        </Link>
      </header>

      <main>
        <section className={styles.hero} aria-labelledby="hero-title">
          <div className={styles.heroText}>
            <h1 id="hero-title" className={styles.heroTitle}>
              Your whole day on <span className={styles.heroAccent}>one line.</span>
            </h1>
            <p className={styles.heroBody}>
              The to-do list that plans your day, reminds you until each task is done, and stays quiet the rest of the
              time.
            </p>
            <div className={styles.actions}>
              <Link href="/today" className={[controlStyles.button, controlStyles.signal, styles.ctaBig].join(" ")}>
                Open the app
                <ArrowUpRightIcon size={20} />
              </Link>
              <a href="#features" className={[controlStyles.button, controlStyles.secondary, styles.ctaBig].join(" ")}>
                See what it does
              </a>
            </div>
            <p className={styles.heroNote}>Free · No email · Android and iPhone</p>
          </div>
          <HeroCollage />
        </section>

        <Marquee />

        <section id="features" className={styles.section} aria-labelledby="features-title">
          <p className={styles.eyebrow}>What it does</p>
          <h2 id="features-title" className={styles.sectionTitle}>
            Small things that keep the list moving.
          </h2>
          <p className={styles.swipeHint} aria-hidden="true">
            Swipe for more
            <ChevronRightIcon size={18} />
          </p>
          <FeatureCards />
        </section>

        <section className={styles.section} aria-labelledby="type-title">
          <div className={styles.split}>
            <div>
              <p className={styles.eyebrow}>Try it</p>
              <h2 id="type-title" className={styles.sectionTitle}>
                Type it the way you&apos;d say it.
              </h2>
              <p className={styles.sectionLede}>
                The day, the time, how long it takes, and how important it is, read straight from your words. This demo
                runs on the same parser as the app.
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
          <div className={styles.storyWrap}>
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
                branches off the line so you can move it.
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
          <CompareTable />
        </section>

        <section id="install" className={styles.section} aria-labelledby="install-title">
          <p className={styles.eyebrow}>Install</p>
          <h2 id="install-title" className={styles.sectionTitle}>
            Put it on your Home Screen.
          </h2>
          <p className={styles.sectionLede}>It installs from the browser in under a minute, with no app store.</p>
          <InstallTabs />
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
          <div className={`${styles.finalTile} scope-vivid`} data-tone="orange">
            <span className={styles.finalShape} aria-hidden="true" />
            <span className={styles.finalShape} aria-hidden="true" />
            <span className={styles.finalArt} aria-hidden="true">
              <LiveMark size={96} pose="cheer" mood="happy" celebrate="view" />
            </span>
            <h2 id="final-title" className={styles.finalTitle}>
              Put your day on one line.
            </h2>
            <p className={styles.finalLede}>Pick an ID and a password. Your first list is one line away.</p>
            <div className={styles.actions}>
              <Link href="/today" className={[controlStyles.button, controlStyles.primary, styles.ctaBig].join(" ")}>
                Open the app
                <ArrowUpRightIcon size={20} />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <span className={styles.footerBrand}>
          <LiveMark size={22} />
          Dayline
        </span>
        <span>Made to be opened many times a day, and closed quickly.</span>
        <span className={styles.footerCredit}>
          Made by{" "}
          <a href={AUTHOR.url} className={styles.footerLink} rel="author">
            {AUTHOR.name}
            <ArrowUpRightIcon size={16} />
          </a>
        </span>
      </footer>
      <MobileCta />
    </div>
  );
}
