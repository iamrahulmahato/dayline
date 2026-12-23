import type { ReactNode } from "react";
import { Art } from "@/components/art";
import { MicIcon, SendIcon } from "@/components/icons";
import { LiveMark } from "@/components/live-mark";
import type { Tone } from "@/lib/category";
import styles from "./features.module.css";

/** A small drawn timeline: done, now, and a suggested slot. */
function PlanScene() {
  return (
    <div className={styles.plan}>
      <span className={styles.planLine} />
      {[
        { time: "09:00", title: "Morning run", kind: "done" },
        { time: "10:30", title: "Call the dentist", kind: "now" },
        { time: "11:00", title: "Write the report", kind: "planned" },
      ].map((row, i) => (
        <div key={row.title} className={styles.planRow} data-kind={row.kind} style={{ animationDelay: `${0.15 + i * 0.12}s` }}>
          <span className={styles.planNode} />
          <span className={styles.planCard}>
            <span className={styles.planTime}>{row.time}</span>
            <span className={styles.planTitle}>{row.title}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

function AskScene() {
  return (
    <div className={styles.ask}>
      <span className={styles.ping} />
      <span className={styles.ping} />
      <span className={styles.ping} />
      <span className={styles.askArt}>
        <Art kind="clock" size={104} />
      </span>
      <span className={styles.askBadge}>3×</span>
    </div>
  );
}

function OfflineScene() {
  return (
    <div className={styles.offline}>
      <span className={styles.offlineArt}>
        <Art kind="task" size={108} />
      </span>
      <span className={styles.noWifi}>
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M4.5 9.5a11 11 0 0 1 15 0M7.5 12.8a6.5 6.5 0 0 1 9 0M10.6 16a2 2 0 0 1 2.8 0M4 4l16 16" />
        </svg>
      </span>
      <span className={styles.ringing}>Ring ring</span>
    </div>
  );
}

function WordsScene() {
  return (
    <div className={styles.words}>
      <span className={styles.bubble}>
        call mom tomorrow 6pm 15 min
        <span className={styles.bubbleCaret} />
      </span>
      <span className={styles.wordChips}>
        <span>Tomorrow 18:00</span>
        <span>15 min</span>
      </span>
      <span className={styles.micBadge}>
        <MicIcon size={22} />
      </span>
    </div>
  );
}

function FocusScene() {
  return (
    <div className={styles.focus}>
      <svg className={styles.focusRing} viewBox="0 0 160 160" aria-hidden="true" focusable="false">
        <circle className={styles.focusTrack} cx="80" cy="80" r="66" />
        <circle className={styles.focusArc} cx="80" cy="80" r="66" pathLength={100} transform="rotate(-90 80 80)" />
        <circle className={styles.focusWheel} cx="80" cy="80" r="56" />
      </svg>
      <span className={styles.focusTime}>24:12</span>
      <span className={styles.focusWalker}>
        <LiveMark size={34} pose="walk" />
      </span>
    </div>
  );
}

function NightScene() {
  return (
    <div className={styles.night}>
      <span className={styles.nightMoon}>
        <Art kind="moon" size={110} />
      </span>
      <span className={styles.nightMark}>
        <LiveMark size={58} pose="stand" mood="sleep" />
      </span>
      <span className={styles.star} />
      <span className={styles.star} />
      <span className={styles.star} />
    </div>
  );
}

function WeekScene() {
  return (
    <div className={styles.week}>
      <span className={styles.weekRing}>
        <svg viewBox="0 0 80 80" aria-hidden="true" focusable="false">
          <circle className={styles.weekTrack} cx="40" cy="40" r="31" />
          <circle className={styles.weekArc} cx="40" cy="40" r="31" pathLength={100} transform="rotate(-90 40 40)" />
        </svg>
        <span className={styles.weekPct}>72%</span>
      </span>
      <span className={styles.weekBars}>
        {[3, 5, 2, 6, 4, 8, 5].map((h, i) => (
          <span key={i} style={{ height: `${h * 10}px`, animationDelay: `${0.1 + i * 0.06}s` }} data-on={i === 5 ? "true" : undefined} />
        ))}
      </span>
    </div>
  );
}

function TelegramScene() {
  return (
    <div className={styles.telegram}>
      <svg className={styles.flight} viewBox="0 0 260 150" aria-hidden="true" focusable="false">
        <path d="M20 128C70 128 80 60 130 64S200 110 238 34" />
      </svg>
      <span className={styles.plane}>
        <SendIcon size={30} />
      </span>
      <span className={styles.mailArt}>
        <Art kind="mail" size={86} />
      </span>
    </div>
  );
}

const CARDS: { tone: Tone | "orange" | "ink"; title: string; body: string; scene: ReactNode }[] = [
  {
    tone: "peach",
    title: "It plans your day",
    body: "Tasks without a time get the next free slot, Top 3 first. One tap keeps the plan.",
    scene: <PlanScene />,
  },
  {
    tone: "lilac",
    title: "It asks again",
    body: "No answer? It reminds you every 15 minutes, up to 3 times, on your phone and on Telegram.",
    scene: <AskScene />,
  },
  {
    tone: "butter",
    title: "It rings offline",
    body: "Add to calendar puts the alarm in your phone's own calendar, so it rings even on a plane.",
    scene: <OfflineScene />,
  },
  {
    tone: "sky",
    title: "Type it, or say it",
    body: "\u201cCall mom tomorrow 6pm 15 min\u201d becomes a task at 18:00 that takes 15 minutes.",
    scene: <WordsScene />,
  },
  {
    tone: "ink",
    title: "Focus on one thing",
    body: "A dark screen, a ring that counts down, and a little friend who keeps walking until you're done.",
    scene: <FocusScene />,
  },
  {
    tone: "mint",
    title: "A check-in at night",
    body: "At 21:00 it shows what's left. Move it to tomorrow, finish it, or drop it.",
    scene: <NightScene />,
  },
  {
    tone: "rose",
    title: "Add from Telegram",
    body: "Message the bot \u201cpay rent friday 9am\u201d and it's on your list, with an Undo button.",
    scene: <TelegramScene />,
  },
  {
    tone: "orange",
    title: "See your week",
    body: "How much got done, days in a row, focus time, and the week as a line you can tap.",
    scene: <WeekScene />,
  },
];

/**
 * What Dayline does, as bright cards with little moving scenes. Phones swipe
 * through them; wide screens see them all at once.
 */
export function FeatureCards() {
  return (
    <ul className={styles.cards}>
      {CARDS.map((card) => (
        <li
          key={card.title}
          className={[styles.card, card.tone === "ink" ? "scope-dark" : "scope-vivid"].join(" ")}
          data-tone={card.tone === "ink" ? undefined : card.tone}
          data-ink={card.tone === "ink" ? "true" : undefined}
        >
          <div className={styles.scene} aria-hidden="true">
            {card.scene}
          </div>
          <h3 className={styles.cardTitle}>{card.title}</h3>
          <p className={styles.cardBody}>{card.body}</p>
        </li>
      ))}
    </ul>
  );
}
