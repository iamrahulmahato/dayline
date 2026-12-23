"use client";

import { animate, m, useReducedMotion } from "motion/react";
import { useEffect, useId, useState, type CSSProperties } from "react";
import { Art } from "@/components/art";
import { CATEGORY_LABEL, CATEGORY_TONE, categoryFor, type Category } from "@/lib/category";
import { SPRING } from "@/lib/motion";
import { currentStreak, type WeekDay } from "@/lib/stats";
import type { Task } from "@/lib/tasks";
import { formatDayHeading, formatDuration, monthName, weekdayName } from "@/lib/time";
import { RollingNumber } from "./header";
import { useApp, useTodayView } from "./store";
import styles from "./week-stats.module.css";

/** A number that counts up from zero when it first shows. */
function CountUp({ value, suffix = "" }: { value: number; suffix?: string }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(reduce ? value : 0);
  useEffect(() => {
    if (reduce) {
      // Reduced motion: the number is simply there.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setShown(value);
      return;
    }
    const controls = animate(0, value, { duration: 0.9, ease: [0.22, 1, 0.36, 1], onUpdate: (v) => setShown(Math.round(v)) });
    return () => controls.stop();
  }, [value, reduce]);
  return (
    <span className="tnum">
      {shown}
      {suffix}
    </span>
  );
}

/** A smooth line through the points (Catmull-Rom), kept inside the chart. */
function smoothPath(points: { x: number; y: number }[], top: number, base: number): string {
  const clamp = (y: number) => Math.min(base, Math.max(top, y));
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = clamp(p1.y + (p2.y - p0.y) / 6);
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = clamp(p2.y - (p3.y - p1.y) / 6);
    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2.x} ${p2.y.toFixed(1)}`;
  }
  return d;
}

const W = 320;
const H = 128;
const PAD = 22;
const TOP = 18;
const BASE = 104;

/** The week as a glowing line. Tap a day under it to see that day. */
function WeekChart({
  days,
  selected,
  onSelect,
}: {
  days: WeekDay[];
  selected: string;
  onSelect: (key: string) => void;
}) {
  const gradient = `week-fill-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const max = Math.max(1, ...days.map((d) => d.done));
  const step = (W - PAD * 2) / (days.length - 1);
  const points = days.map((d, i) => ({ x: PAD + i * step, y: BASE - (d.done / max) * (BASE - TOP) }));
  const line = smoothPath(points, TOP, BASE);
  const area = `${line} L ${points[points.length - 1].x} ${H} L ${points[0].x} ${H} Z`;
  const index = Math.max(0, days.findIndex((d) => d.key === selected));
  const at = points[index];

  return (
    <div className={styles.chartBox}>
      <svg className={styles.chartSvg} viewBox={`0 0 ${W} ${H}`} aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ff6a33" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#ff6a33" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[TOP, (TOP + BASE) / 2, BASE].map((y) => (
          <line key={y} className={styles.grid} x1={PAD - 10} x2={W - PAD + 10} y1={y} y2={y} />
        ))}
        <path className={styles.area} d={area} fill={`url(#${gradient})`} />
        <path className={styles.lineGlow} d={line} pathLength={1} />
        <path className={styles.line} d={line} pathLength={1} />
        <m.g initial={false} animate={{ x: at.x }} transition={SPRING}>
          <line className={styles.marker} x1={0} x2={0} y1={TOP - 10} y2={BASE + 16} />
          <m.g initial={false} animate={{ y: at.y }} transition={SPRING}>
            <circle className={styles.markerHalo} r={13} />
            <circle className={styles.markerDot} r={6.5} />
          </m.g>
        </m.g>
        {points.map((p, i) =>
          i === index ? null : (
            <circle
              key={days[i].key}
              className={styles.dot}
              cx={p.x}
              cy={p.y}
              r={4}
              style={{ "--i": i } as CSSProperties}
            />
          ),
        )}
      </svg>
      <div className={styles.cols} role="group" aria-label="Pick a day">
        {days.map((d) => {
          const on = d.key === selected;
          return (
            <button
              key={d.key}
              type="button"
              className={styles.col}
              aria-pressed={on}
              onClick={() => onSelect(d.key)}
            >
              {/* Read as "Thursday 17 December, 2 done", with the visible number in it. */}
              <span className={styles.weekday}>
                <span aria-hidden="true">{d.label.slice(0, 1)}</span>
                <span className="visually-hidden">{weekdayName(d.key)} </span>
              </span>
              <span className={styles.date}>
                {on ? <m.span layoutId="report-day" className={styles.datePill} transition={SPRING} /> : null}
                <span className={styles.dateNumber}>{Number(d.key.slice(8))}</span>
                <span className="visually-hidden">
                  {" "}
                  {monthName(Number(d.key.slice(5, 7)))}, {d.done} done
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** A ring that fills to `pct` percent. */
function Ring({ pct }: { pct: number }) {
  return (
    <svg className={styles.ring} viewBox="0 0 80 80" aria-hidden="true" focusable="false">
      <circle className={styles.ringTrack} cx="40" cy="40" r="31" />
      <circle
        className={styles.ringFill}
        cx="40"
        cy="40"
        r="31"
        pathLength={100}
        transform="rotate(-90 40 40)"
        style={{ strokeDasharray: `${Math.max(0.5, pct)} 100` }}
      />
    </svg>
  );
}

export type OnTime = { onTime: number; withDue: number };

/**
 * The Done tab's report: how much of the week got done (a ring), days in a
 * row, focus time, how much was on time, and the week as a line you can tap.
 */
export function WeekStats({
  days,
  selected,
  onSelect,
  openThisWeek,
  onTime,
}: {
  days: WeekDay[];
  selected: string;
  onSelect: (key: string) => void;
  /** Tasks from this week that are still open. */
  openThisWeek: number;
  onTime: OnTime;
}) {
  const stats = useApp((s) => s.stats);
  const view = useTodayView();
  const streak = currentStreak(stats, view.doneToday);
  const day = days.find((d) => d.key === selected) ?? days[days.length - 1];
  const doneWeek = days.reduce((n, d) => n + d.done, 0);
  const focusWeek = days.reduce((n, d) => n + d.focusMinutes, 0);
  const planned = doneWeek + openThisWeek;
  const pct = planned === 0 ? 0 : Math.round((doneWeek / planned) * 100);
  const onTimePct = onTime.withDue === 0 ? 0 : Math.round((onTime.onTime / onTime.withDue) * 100);
  const maxFocus = Math.max(1, ...days.map((d) => d.focusMinutes));
  const label = formatDayHeading(day.key, view.today);

  return (
    <div className={styles.report}>
      <div className={styles.tiles}>
        <div className={`${styles.tile} ${styles.tileRing} scope-vivid`} data-tone="orange">
          <span className={styles.tileLabel}>Done</span>
          <div className={styles.ringRow}>
            <Ring pct={pct} />
            <span className={styles.ringValue}>
              <CountUp value={pct} />
              <span className={styles.ringUnit}>%</span>
            </span>
          </div>
          <span className={styles.tileSub}>
            {doneWeek} of {planned} this week
          </span>
        </div>
        <div className={`${styles.tile} scope-vivid`} data-tone="butter">
          <span className={styles.tileLabel}>In a row</span>
          <span className={styles.tileArt} aria-hidden="true">
            <Art kind="flame" size={54} />
          </span>
          <span className={styles.tileValue}>
            <CountUp value={streak} />
          </span>
          <span className={styles.tileSub}>{streak === 1 ? "day" : "days"}</span>
        </div>
        <div className={`${styles.tile} scope-vivid`} data-tone="lilac">
          <span className={styles.tileLabel}>Focus</span>
          <span className={styles.tileValue}>{focusWeek >= 60 ? formatDuration(focusWeek) : <CountUp value={focusWeek} suffix=" min" />}</span>
          <span className={styles.bars} aria-hidden="true">
            {days.map((d, i) => (
              <span
                key={d.key}
                className={styles.bar}
                data-on={d.key === day.key ? "true" : undefined}
                style={{ height: `${Math.max(10, (d.focusMinutes / maxFocus) * 100)}%`, "--i": i } as CSSProperties}
              />
            ))}
          </span>
        </div>
        <div className={`${styles.tile} ${styles.tilePlain}`}>
          <span className={styles.tileLabel}>On time</span>
          <span className={styles.tileValue}>
            {onTime.withDue === 0 ? "–" : <CountUp value={onTimePct} suffix="%" />}
          </span>
          <span className={styles.tileSub}>
            {onTime.withDue === 0 ? "Nothing with a time yet" : `${onTime.onTime} of ${onTime.withDue} by their time`}
          </span>
          <span className={styles.tileArtSmall} aria-hidden="true">
            <Art kind="clock" size={40} />
          </span>
        </div>
      </div>

      <section className={`${styles.chart} scope-dark`} aria-labelledby="week-heading">
        <div className={styles.chartHead}>
          <div>
            <h2 id="week-heading" className={styles.chartTitle}>
              This week
            </h2>
            <p className={styles.chartDay}>{label}</p>
          </div>
          <p className={styles.chartCount}>
            <RollingNumber value={day.done} />
            <span className={styles.chartUnit}>done</span>
          </p>
        </div>
        <WeekChart days={days} selected={day.key} onSelect={onSelect} />
      </section>
    </div>
  );
}

/** What the week's done tasks were about, as bars with their pictures. */
export function BiggerPicture({ tasks }: { tasks: Task[] }) {
  const counts = new Map<Category, number>();
  for (const t of tasks) {
    const c = categoryFor(t.title);
    counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  const rows = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  if (rows.length === 0) return null;
  const max = rows[0][1];
  return (
    <section aria-labelledby="picture-heading" className={styles.picture}>
      <div className={styles.pictureHead}>
        <h2 id="picture-heading" className={styles.sectionTitle}>
          The bigger picture
        </h2>
        <span className={styles.pictureMeta}>This week</span>
      </div>
      <ul className={styles.kinds}>
        {rows.map(([c, n], i) => (
          <li key={c} className={styles.kind} data-tone={CATEGORY_TONE[c]}>
            <span className={styles.kindArt} aria-hidden="true">
              <Art kind={c} size={28} />
            </span>
            <span className={styles.kindText}>
              <span className={styles.kindLabel}>{CATEGORY_LABEL[c]}</span>
              <span className={styles.kindTrack} aria-hidden="true">
                <span
                  className={styles.kindFill}
                  style={{ width: `${Math.max(8, (n / max) * 100)}%`, "--i": i } as CSSProperties}
                />
              </span>
            </span>
            <span className={styles.kindCount}>{n}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
