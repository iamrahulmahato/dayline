import type { Metadata } from "next";
import { RetryButton } from "./retry-button";
import styles from "./offline.module.css";

export const metadata: Metadata = { title: "Offline", robots: { index: false } };

/** Shown by the service worker when a page can't load without a connection. */
export default function OfflinePage() {
  return (
    <main className={styles.screen}>
      <div>
        <h1 className={styles.title}>You&apos;re offline.</h1>
        <p className={styles.body}>Your list will be here when you reconnect. Nothing you saved is lost.</p>
      </div>
      <RetryButton />
    </main>
  );
}
