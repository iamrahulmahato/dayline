import headerStyles from "./header.module.css";
import quickStyles from "./quick-add.module.css";
import styles from "./shell.module.css";

// Same labels as TABS in nav.ts (a client module, so not importable here).
const TABS = ["Today", "Timeline", "Upcoming", "Done"];

/**
 * The static shell shown while the list streams in. It matches the real
 * header, tabs, and add bar box for box, so nothing shifts when data lands.
 */
export function AppSkeleton() {
  return (
    <div className={styles.app} aria-busy="true">
      <header className={headerStyles.header}>
        <div className={headerStyles.top}>
          <div className={headerStyles.heading}>
            <span className={[styles.skeletonBlock, styles.skeletonTitle].join(" ")} />
            <span className={[styles.skeletonBlock, styles.skeletonMeta].join(" ")} />
          </div>
          <span className={headerStyles.initials} aria-hidden="true">
            <span />
          </span>
        </div>
      </header>
      <div className={headerStyles.bar}>
        <div className={headerStyles.barInner}>
          <div className={headerStyles.track} />
          <nav className={headerStyles.tabs} aria-label="Lists">
            {TABS.map((label) => (
              <span key={label} className={headerStyles.tab}>
                {label}
              </span>
            ))}
          </nav>
        </div>
      </div>
      <div className={styles.main}>
        <div className={styles.skeletonRows} aria-label="Loading your list">
          {[62, 48, 70].map((w) => (
            <div key={w} className={styles.skeletonRow}>
              <span style={{ width: `${w}%` }} />
            </div>
          ))}
        </div>
      </div>
      <div className={quickStyles.dock}>
        <div className={quickStyles.bar}>
          <div className={quickStyles.field}>
            <span className={quickStyles.input} style={{ display: "block", lineHeight: "48px", color: "var(--ink-2)" }}>
              Add a task
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
