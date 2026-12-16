"use client";

import { AnimatePresence, m, useDragControls, useIsPresent } from "motion/react";
import { useEffect, useId, useRef, type ReactNode, type RefObject } from "react";
import { CloseIcon } from "@/components/icons";
import { OwnPresence } from "@/components/own-presence";
import { EASE_IN, FADE_IN, FADE_OUT, SPRING } from "@/lib/motion";
import { IconButton } from "./controls";
import styles from "./sheet.module.css";

let scrollLocks = 0;

function lockScroll() {
  if (scrollLocks++ === 0) document.documentElement.style.overflow = "hidden";
}

function unlockScroll() {
  if (--scrollLocks <= 0) {
    scrollLocks = 0;
    document.documentElement.style.overflow = "";
  }
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

type SheetProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Show the title as a heading. Hidden titles still name the dialog. */
  showTitle?: boolean;
  footer?: ReactNode;
  children: ReactNode;
  initialFocus?: RefObject<HTMLElement | null>;
  zIndex?: number;
};

/**
 * A bottom sheet. Mount it once and toggle open: a sheet that is already
 * open on first render (a deep link) appears without the entrance animation.
 */
export function Sheet({ open, ...props }: SheetProps) {
  return <AnimatePresence initial={false}>{open ? <SheetPanel key="sheet" {...props} /> : null}</AnimatePresence>;
}

function SheetPanel({
  onClose,
  title,
  showTitle = true,
  footer,
  children,
  initialFocus,
  zIndex = 40,
}: Omit<SheetProps, "open">) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const controls = useDragControls();
  const closeRef = useRef(onClose);
  // False while the sheet animates out. A closing sheet no longer takes keys or taps.
  const isPresent = useIsPresent();
  const presentRef = useRef(isPresent);

  useEffect(() => {
    presentRef.current = isPresent;
  }, [isPresent]);

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const target = initialFocus?.current ?? panelRef.current;
    target?.focus({ preventScroll: true });
    lockScroll();
    return () => {
      unlockScroll();
      if (previous && document.contains(previous)) previous.focus({ preventScroll: true });
    };
    // Runs once per opening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape" || !presentRef.current) return;
      // Only the top-most open sheet closes.
      const sheets = document.querySelectorAll('[data-sheet="open"]');
      if (sheets[sheets.length - 1] !== panelRef.current) return;
      event.preventDefault();
      closeRef.current();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function trapFocus(event: React.KeyboardEvent) {
    if (event.key !== "Tab" || !panelRef.current) return;
    const items = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
      (el) => el.offsetParent !== null || el === document.activeElement,
    );
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function startDrag(event: React.PointerEvent) {
    if ((event.target as HTMLElement).closest("button, a, input, textarea")) return;
    controls.start(event);
  }

  return (
    <div className={styles.root} style={{ zIndex }} data-closing={isPresent ? undefined : ""}>
      <m.div
        className={styles.scrim}
        aria-hidden="true"
        onClick={() => closeRef.current()}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1, transition: FADE_IN }}
        exit={{ opacity: 0, transition: FADE_OUT }}
      />
      <m.div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        data-sheet={isPresent ? "open" : "closing"}
        data-footer={footer ? "true" : undefined}
        className={styles.panel}
        onKeyDown={trapFocus}
        initial={{ y: "100%" }}
        animate={{ y: 0, transition: SPRING }}
        exit={{ y: "100%", transition: { duration: 0.24, ease: EASE_IN } }}
        drag="y"
        dragListener={false}
        dragControls={controls}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0.04, bottom: 0.9 }}
        dragMomentum={false}
        onDragEnd={(_, info) => {
          if (info.offset.y > 110 || info.velocity.y > 700) closeRef.current();
        }}
      >
        <OwnPresence>
        <div className={styles.grabber} onPointerDown={startDrag} aria-hidden="true">
          <span />
        </div>
        {showTitle ? (
          <div className={styles.header} onPointerDown={startDrag}>
            <h2 id={titleId} className={styles.title}>
              {title}
            </h2>
            <IconButton label="Close" onClick={() => closeRef.current()}>
              <CloseIcon />
            </IconButton>
          </div>
        ) : (
          <>
            <h2 id={titleId} className="visually-hidden">
              {title}
            </h2>
            <IconButton label="Close" className={styles.cornerClose} onClick={() => closeRef.current()}>
              <CloseIcon />
            </IconButton>
          </>
        )}
        <div className={styles.body}>{children}</div>
        {footer ? <div className={styles.footer}>{footer}</div> : null}
        </OwnPresence>
      </m.div>
    </div>
  );
}
