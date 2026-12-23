"use client";

import { m } from "motion/react";
import { useEffect, useState } from "react";
import { Art } from "@/components/art";
import { OwnPresence } from "@/components/own-presence";
import { SPRING } from "@/lib/motion";
import styles from "./landing.module.css";

type Platform = "android" | "iphone";

const STEPS: Record<Platform, { note: string; steps: string[] }> = {
  android: {
    note: "In Chrome",
    steps: [
      "Open this page in Chrome.",
      "Tap the menu (three dots), then Add to Home screen, or Install app.",
      "Open Dayline from your Home screen and sign in with your ID and password.",
      "Open Settings (your initials, top right) and turn on Phone notifications.",
    ],
  },
  iphone: {
    note: "In Safari, iOS 16.4 or later",
    steps: [
      "Open this page in Safari.",
      "Tap Share, then Add to Home Screen, then Add.",
      "Open Dayline from your Home Screen and sign in with your ID and password.",
      "Open Settings, tap Turn on next to Phone notifications, then Allow.",
    ],
  },
};

/** Install steps for one phone at a time, starting with the one you're holding. */
export function InstallTabs() {
  const [platform, setPlatform] = useState<Platform>("android");

  useEffect(() => {
    // Pick iPhone first on Apple phones and tablets.
    if (/iPhone|iPad|iPod/i.test(navigator.userAgent)) {
      // Matching the device is the point of this effect.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPlatform("iphone");
    }
  }, []);

  const current = STEPS[platform];
  return (
    <div className={styles.installBox}>
      <div className={styles.installSwitch} role="group" aria-label="Your phone">
        {(["android", "iphone"] as const).map((p) => (
          <button
            key={p}
            type="button"
            className={styles.installOption}
            aria-pressed={platform === p}
            onClick={() => setPlatform(p)}
          >
            {platform === p ? <m.span layoutId="install-pill" className={styles.installPill} transition={SPRING} /> : null}
            <span className={styles.installOptionText}>{p === "android" ? "Android" : "iPhone"}</span>
          </button>
        ))}
      </div>
      <m.div
        key={platform}
        className={`${styles.installCard} scope-vivid`}
        data-tone={platform === "android" ? "mint" : "sky"}
        initial={{ opacity: 0, y: 14, rotate: platform === "android" ? -1.5 : 1.5 }}
        animate={{ opacity: 1, y: 0, rotate: 0 }}
        transition={{ type: "spring", visualDuration: 0.4, bounce: 0.3 }}
      >
        <OwnPresence>
          <span className={styles.installArt} aria-hidden="true">
            <Art kind={platform === "android" ? "call" : "home"} size={64} />
          </span>
          <h3>{platform === "android" ? "Android" : "iPhone"}</h3>
          <p className={styles.installNote}>{current.note}</p>
          <ol className={styles.steps}>
            {current.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </OwnPresence>
      </m.div>
    </div>
  );
}
