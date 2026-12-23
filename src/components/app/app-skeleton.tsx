import { LogoMark } from "@/components/logo";
import { BottomNavView } from "./bottom-nav";
import headerStyles from "./header.module.css";
import styles from "./shell.module.css";

/**
 * The static shell shown while the list streams in. Same boxes as the real
 * header, week strip, card, and bottom menu, so nothing jumps when the data lands.
 */
export function AppSkeleton() {
  return (
    <div className={styles.app} aria-busy="true">
      <header className={headerStyles.header}>
        <div className={headerStyles.top}>
          <span className={headerStyles.brand}>
            <LogoMark size={34} />
            <span>Dayline</span>
          </span>
          <span className={headerStyles.actions} aria-hidden="true">
            <span className={headerStyles.iconButton} />
            <span className={headerStyles.avatar}>
              <span />
            </span>
          </span>
        </div>
        <div className={headerStyles.heading}>
          <span className={[styles.skeletonBlock, styles.skeletonEyebrow].join(" ")} />
          <span className={[styles.skeletonBlock, styles.skeletonTitle].join(" ")} />
          <span className={[styles.skeletonBlock, styles.skeletonMeta].join(" ")} />
        </div>
        <div className={headerStyles.track} />
      </header>
      <div className={styles.main}>
        <div className={styles.skeletonStrip} aria-hidden="true">
          {Array.from({ length: 7 }, (_, i) => (
            <span key={i} />
          ))}
        </div>
        <div className={styles.skeletonTiles} aria-label="Loading your day">
          <span className={styles.skeletonHero} />
        </div>
      </div>
      <BottomNavView tab={null} />
    </div>
  );
}
