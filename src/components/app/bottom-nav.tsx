"use client";

import { m } from "motion/react";
import type { MouseEvent } from "react";
import { CalendarIcon, ChartIcon, LineIcon, PlusIcon, SunIcon } from "@/components/icons";
import { SPRING } from "@/lib/motion";
import styles from "./bottom-nav.module.css";
import type { Tab } from "./nav";

const ITEMS: { id: Tab; label: string; Icon: typeof SunIcon }[] = [
  { id: "today", label: "Today", Icon: SunIcon },
  { id: "timeline", label: "Timeline", Icon: LineIcon },
  { id: "upcoming", label: "Upcoming", Icon: CalendarIcon },
  { id: "done", label: "Done", Icon: ChartIcon },
];

/**
 * The floating menu at the bottom: four tabs around a big + that opens quick
 * add. A soft pill slides to the tab you're on. `inline` draws it inside a
 * picture of the phone (the home page) instead of fixed to the screen.
 */
export function BottomNavView({
  tab,
  onSelect,
  onAdd,
  adding = false,
  inline = false,
  inert = false,
}: {
  tab: Tab | null;
  onSelect?: (tab: Tab) => void;
  onAdd?: () => void;
  adding?: boolean;
  inline?: boolean;
  inert?: boolean;
}) {
  function select(event: MouseEvent<HTMLAnchorElement>, id: Tab) {
    if (!onSelect || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    onSelect(id);
  }

  const item = ({ id, label, Icon }: (typeof ITEMS)[number]) => {
    const active = tab === id;
    return (
      <a
        key={id}
        href={`/${id}`}
        className={styles.item}
        aria-current={active ? "page" : undefined}
        onClick={(e) => select(e, id)}
      >
        {active ? <m.span layoutId="nav-pill" className={styles.pill} transition={SPRING} /> : null}
        <m.span
          className={styles.icon}
          initial={false}
          animate={{ y: active ? -1 : 0, scale: active ? 1.08 : 1 }}
          transition={SPRING}
        >
          <Icon size={22} />
        </m.span>
        <span className={styles.label}>{label}</span>
      </a>
    );
  };

  return (
    <nav
      className={[styles.nav, inline ? styles.inline : ""].join(" ")}
      aria-label="Lists"
      inert={inert || undefined}
    >
      <div className={styles.bar}>
        {ITEMS.slice(0, 2).map(item)}
        <button type="button" className={styles.add} aria-label="Add a task" aria-expanded={adding} onClick={onAdd}>
          <m.span className={styles.addIcon} initial={false} animate={{ rotate: adding ? 45 : 0 }} transition={SPRING}>
            <PlusIcon size={26} />
          </m.span>
        </button>
        {ITEMS.slice(2).map(item)}
      </div>
    </nav>
  );
}
