"use client";

import { AnimatePresence, m } from "motion/react";
import { useEffect } from "react";
import { Timeline } from "@/components/timeline/timeline";
import { Button } from "@/components/ui/controls";
import { SPRING, FADE_OUT } from "@/lib/motion";
import { nextUp } from "@/lib/plan";
import { addDays } from "@/lib/time";
import { useActions } from "./actions";
import { useApp, useDayPlan } from "./store";
import styles from "./timeline-panel.module.css";

// Sets --float so toasts sit above the floating plan button while it's shown.
function FloatSpace() {
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--float", "64px");
    return () => {
      root.style.removeProperty("--float");
    };
  }, []);
  return null;
}

export function TimelinePanel({
  intro,
  onOpen,
  onSnooze,
  onFocus,
}: {
  intro: boolean;
  onOpen: (id: string) => void;
  onSnooze: (id: string) => void;
  onFocus: (id: string) => void;
}) {
  const plan = useDayPlan();
  const timeZone = useApp((s) => s.timeZone);
  const completing = useApp((s) => s.completing);
  const celebrateAt = useApp((s) => s.celebrateAt);
  const actions = useActions();
  const next = nextUp(plan);
  const suggested = plan.items.filter((i) => i.kind === "planned").length;

  return (
    <div className={styles.panel}>
      <Timeline
        plan={plan}
        timeZone={timeZone}
        completing={completing}
        nextId={next?.task.id ?? null}
        intro={intro}
        celebrateAt={celebrateAt}
        scrollToNow
        onOpen={onOpen}
        onToggle={actions.toggle}
        onReschedule={onSnooze}
        onFocus={onFocus}
        onMoveOverflow={() => actions.moveToDay(plan.overflow.map((t) => t.id), addDays(plan.today, 1), "tomorrow")}
      />
      <AnimatePresence>
        {suggested > 0 ? (
          <m.div
            key="plan"
            className={styles.planBar}
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1, transition: SPRING }}
            exit={{ y: 16, opacity: 0, transition: FADE_OUT }}
          >
            <FloatSpace />
            <Button variant="signal" onClick={() => actions.applyPlan(plan.items)}>
              Use this plan · {suggested} {suggested === 1 ? "task" : "tasks"}
            </Button>
          </m.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
