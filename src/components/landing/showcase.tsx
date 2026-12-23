"use client";

import { AnimatePresence, animate, m, useInView, useMotionValueEvent, useReducedMotion, useScroll } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Art, type ArtKind } from "@/components/art";
import { CheckIcon, MicIcon, PlusIcon } from "@/components/icons";
import { OwnPresence } from "@/components/own-presence";
import controlStyles from "@/components/ui/controls.module.css";
import { CATEGORY_TONE, categoryFor, type Tone } from "@/lib/category";
import { EASE_IN, EASE_OUT, SPRING } from "@/lib/motion";
import { describeParsed, parseTask } from "@/lib/parse";
import { FeatureArt } from "./scroll-effects";
import styles from "./showcase.module.css";

/**
 * Behind the hero: the day's line and the branches that peel off it, drawn
 * in as the page opens, with light flowing along them.
 */
export function HeroStrands() {
  const reduce = useReducedMotion();
  const paths = [
    "M-40 520 C 200 470, 320 300, 560 260 S 980 120, 1500 90",
    "M560 260 C 700 240, 760 360, 900 380 S 1180 420, 1500 520",
    "M300 380 C 380 330, 420 200, 520 150 S 760 40, 900 -40",
  ];
  return (
    <svg className={styles.strands} viewBox="0 0 1440 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      {paths.map((d, i) => (
        <g key={d}>
          <m.path
            className={styles.strand}
            d={d}
            initial={reduce ? false : { pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 1.6, ease: EASE_OUT, delay: 0.2 + i * 0.25 }}
          />
          <path className={styles.strandFlow} d={d} style={{ animationDelay: `${-i * 0.9}s` }} />
        </g>
      ))}
      <circle className={styles.strandNode} cx="560" cy="260" r="7" />
      <circle className={styles.strandNode} cx="900" cy="380" r="5" />
      <circle className={styles.strandNode} cx="520" cy="150" r="5" />
    </svg>
  );
}

/** A number that counts up once, when it scrolls into view. */
function CountUp({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  const inView = useInView(ref, { once: true, amount: 0.8 });
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!inView) return;
    if (reduce) {
      // Reduced motion: show the number straight away.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setValue(to);
      return;
    }
    const controls = animate(0, to, { duration: 1.1, ease: EASE_OUT, onUpdate: (v) => setValue(Math.round(v)) });
    return () => controls.stop();
  }, [inView, reduce, to]);
  return (
    <span ref={ref} className="tnum">
      {value}
    </span>
  );
}

const STATS: { to: number; unit: string; label: string; art: ArtKind; tone: Tone }[] = [
  { to: 3, unit: "×", label: "it asks again until a task is done", art: "clock", tone: "peach" },
  { to: 4, unit: "", label: "ways to add a task: type, talk, Telegram, plain words", art: "call", tone: "sky" },
  { to: 5, unit: "min", label: "steps the planner uses to fit your free time", art: "task", tone: "butter" },
  { to: 0, unit: "", label: "emails needed to sign up: just an ID and a password", art: "mail", tone: "lilac" },
];

/** The numbers as pastel tiles: a big count, its picture, and what it means. */
export function StatsStrip() {
  return (
    <ul className={styles.stats}>
      {STATS.map((s) => (
        <li key={s.label} className={styles.stat} data-tone={s.tone}>
          <span className={styles.statTop}>
            <span className={styles.statValue}>
              <CountUp to={s.to} />
              {s.unit ? <span className={styles.statUnit}>{s.unit}</span> : null}
            </span>
            <FeatureArt kind={s.art} size={44} />
          </span>
          <span className={styles.statLabel}>{s.label}</span>
        </li>
      ))}
    </ul>
  );
}

const PHRASES = ["Call mom tomorrow 6pm 15 min !high", "Pay rent friday 9am", "Gym tonight 45 min", "Send report at 4 !!"];
// A fixed moment, so the chips read the same on every visit: Saturday 12 December, 10:30.
const DEMO_NOW = Date.UTC(2026, 11, 12, 10, 30);
const DEMO_ZONE = "Europe/London";

type Stage = "typing" | "parsed" | "added";

/**
 * The quick-add bar, typing by itself. The chips come from the app's real
 * parser, so what you see is what the app understands.
 */
export function TypeDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const inView = useInView(ref, { amount: 0.5 });
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState(reduce ? PHRASES[0] : "");
  const [stage, setStage] = useState<Stage>(reduce ? "parsed" : "typing");
  const phrase = PHRASES[index];

  useEffect(() => {
    if (!inView || reduce) return;
    let timer: ReturnType<typeof setTimeout>;
    if (stage === "typing") {
      if (typed.length < phrase.length) {
        timer = setTimeout(() => setTyped(phrase.slice(0, typed.length + 1)), 55);
      } else {
        timer = setTimeout(() => setStage("parsed"), 350);
      }
    } else if (stage === "parsed") {
      timer = setTimeout(() => setStage("added"), 1700);
    } else {
      timer = setTimeout(() => {
        setIndex((i) => (i + 1) % PHRASES.length);
        setTyped("");
        setStage("typing");
      }, 2000);
    }
    return () => clearTimeout(timer);
  }, [inView, reduce, stage, typed, phrase]);

  const parsed = parseTask(phrase, DEMO_NOW, DEMO_ZONE);
  const chips = describeParsed(parsed, DEMO_NOW, DEMO_ZONE);
  const kind = categoryFor(parsed.title);

  return (
    <div ref={ref} className={styles.typeDemo} aria-hidden="true">
      <div className={styles.typeChips}>
        <AnimatePresence>
          {stage !== "typing"
            ? chips.map((c, i) => (
                <m.span
                  key={`${index}-${c.kind}`}
                  className={styles.typeChip}
                  initial={{ opacity: 0, y: 10, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1, transition: { ...SPRING, delay: i * 0.08 } }}
                  exit={{ opacity: 0, transition: { duration: 0.15, ease: EASE_IN } }}
                >
                  <span className={styles.typeChipDot} />
                  {c.label}
                </m.span>
              ))
            : null}
        </AnimatePresence>
      </div>
      <div className={styles.typeBar}>
        <PlusIcon size={20} />
        <span className={styles.typeText}>
          {typed}
          <span className={styles.caret} />
        </span>
        <MicIcon size={20} />
      </div>
      <div className={styles.typeResult}>
        <AnimatePresence mode="wait">
          {stage === "added" ? (
            <m.div
              key={index}
              className={styles.typeRow}
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0, transition: SPRING }}
              exit={{ opacity: 0, y: 8, transition: { duration: 0.15, ease: EASE_IN } }}
            >
              <OwnPresence>
                <span className={styles.typeTile} data-tone={CATEGORY_TONE[kind]}>
                  <Art kind={kind} size={28} />
                </span>
                <span className={styles.typeRowText}>
                  <span className={styles.typeRowTitle}>{parsed.title}</span>
                  <span className={styles.typeRowMeta}>{chips.map((c) => c.label).join(" · ")}</span>
                </span>
                <span className={styles.typeRing} />
              </OwnPresence>
            </m.div>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}

type Cell = "yes" | "no" | string;
const COMPARE: { feature: string; us: Cell; others: Cell }[] = [
  { feature: "Plans your free time into a timeline", us: "yes", others: "no" },
  { feature: "Asks again until the task is done", us: "Up to 3×", others: "Once" },
  { feature: "Rings with the internet off", us: "Via your calendar", others: "no" },
  { feature: "Reads plain words: \u201ctomorrow 6pm 15 min\u201d", us: "yes", others: "Some" },
  { feature: "Focus timer on the task itself", us: "yes", others: "Separate app" },
  { feature: "Evening check-in moves what's left", us: "yes", others: "no" },
  { feature: "Add tasks by Telegram message", us: "yes", others: "no" },
  { feature: "Sign up without an email", us: "yes", others: "no" },
];

function Mark({ value, delay }: { value: Cell; delay: number }) {
  const reduce = useReducedMotion();
  if (value === "yes") {
    return (
      <span className={styles.yes}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <m.path
            d="M5.5 12.5l4 4 9-9.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={reduce ? false : { pathLength: 0 }}
            whileInView={{ pathLength: 1 }}
            viewport={{ once: true, amount: 1 }}
            transition={{ duration: 0.35, ease: EASE_OUT, delay }}
          />
        </svg>
        <span className="visually-hidden">Yes</span>
      </span>
    );
  }
  if (value === "no") {
    return (
      <span className={styles.no}>
        <span aria-hidden="true">–</span>
        <span className="visually-hidden">No</span>
      </span>
    );
  }
  return <span className={styles.cellText}>{value}</span>;
}

export function CompareTable() {
  return (
    <div className={styles.compareWrap}>
      <table className={styles.compare}>
        <thead>
          <tr>
            <th scope="col">
              <span className="visually-hidden">Feature</span>
            </th>
            <th scope="col" className={styles.usHead}>
              Dayline
            </th>
            <th scope="col">Others</th>
          </tr>
        </thead>
        <tbody>
          {COMPARE.map((row, i) => (
            <tr key={row.feature}>
              <th scope="row">{row.feature}</th>
              <td className={styles.usCell}>
                <Mark value={row.us} delay={0.05 * i} />
              </td>
              <td>
                <Mark value={row.others} delay={0} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Phones: once the hero's buttons scroll away, "Open the app" waits at the bottom. */
export function MobileCta() {
  const { scrollY } = useScroll();
  const [shown, setShown] = useState(false);
  useMotionValueEvent(scrollY, "change", (y) => {
    const next = y > 560;
    if (next !== shown) setShown(next);
  });
  return (
    <AnimatePresence>
      {shown ? (
        <m.div
          className={styles.mobileCta}
          initial={{ y: 90, opacity: 0 }}
          animate={{ y: 0, opacity: 1, transition: SPRING }}
          exit={{ y: 90, opacity: 0, transition: { duration: 0.18, ease: EASE_IN } }}
        >
          <OwnPresence>
            <span className={styles.mobileCtaText}>
              <CheckIcon size={18} />
              Free · no email
            </span>
            <Link href="/today" className={[controlStyles.button, controlStyles.signal].join(" ")}>
              Open the app
            </Link>
          </OwnPresence>
        </m.div>
      ) : null}
    </AnimatePresence>
  );
}
