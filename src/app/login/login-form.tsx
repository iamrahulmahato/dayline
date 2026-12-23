"use client";

import { useEffect, useRef, useState, type FocusEvent, type FormEvent, type ReactNode } from "react";
import { EyeIcon, EyeOffIcon } from "@/components/icons";
import { LiveMark, type Mood } from "@/components/live-mark";
import { Button, controlStyles } from "@/components/ui/controls";
import { loginIdProblem, LOGIN_ID_MAX, PASSWORD_MAX, passwordProblem } from "@/lib/login-id";
import { hardNavigate } from "@/lib/navigation";
import styles from "./login.module.css";

type Mode = "signin" | "signup";

async function post(path: string, body: unknown): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    return res.ok ? { ok: true } : { ok: false, error: data.error ?? "Something went wrong. Try again." };
  } catch {
    return { ok: false, error: "You're offline. Connect and try again." };
  }
}

/** Where to go after signing in: only paths inside the app. */
function nextPath(): string {
  const next = new URLSearchParams(window.location.search).get("next");
  return next && /^\/(today|timeline|upcoming|done|settings|review|(tasks|focus)\/[0-9a-f-]{36})$/i.test(next) ? next : "/today";
}

function deviceTimeZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
}

type Focus = "id" | "password" | null;

/**
 * The mark above the form watches you sign in: it follows the ID as you
 * type, shuts its eyes while you type a password, peeks while the password
 * is shown, thinks while it checks, shakes at a mistake, and smiles when you're in.
 */
function moodFor({
  focus,
  showPassword,
  hasPassword,
  busy,
  oops,
  signedIn,
}: {
  focus: Focus;
  showPassword: boolean;
  hasPassword: boolean;
  busy: boolean;
  oops: boolean;
  signedIn: boolean;
}): Mood {
  if (signedIn) return "happy";
  if (busy) return "think";
  if (oops) return "oops";
  if (focus === "password" && !showPassword) return "shy";
  if (showPassword && hasPassword) return "wink";
  return "idle";
}

/** True for a moment each time the failure count goes up. */
function useOops(failures: number): boolean {
  const [lastFailures, setLastFailures] = useState(failures);
  const [oopsFor, setOopsFor] = useState<number | null>(null);
  if (failures !== lastFailures) {
    setLastFailures(failures);
    setOopsFor(failures);
  }
  useEffect(() => {
    if (oopsFor === null) return;
    const timer = setTimeout(() => setOopsFor(null), 1100);
    return () => clearTimeout(timer);
  }, [oopsFor]);
  return oopsFor !== null;
}

export function LoginForm({ children }: { children?: ReactNode }) {
  const [mode, setMode] = useState<Mode>("signin");
  const [id, setId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failures, setFailures] = useState(0);
  const [busy, setBusy] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [focus, setFocus] = useState<Focus>(null);
  const idRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const signup = mode === "signup";
  const oops = useOops(failures);
  const mood = moodFor({ focus, showPassword, hasPassword: password !== "", busy, oops, signedIn });
  // Typing an ID, the eyes follow the end of the text across the field below.
  const look =
    focus === "id"
      ? { x: Math.min(0.9, -0.8 + id.length * 0.08), y: 1 }
      : focus === "password" || (showPassword && password !== "")
        ? { x: 0.2, y: 1 }
        : null;

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("expired")) {
      // The cookie this browser had no longer works. Clear it quietly.
      void post("/api/auth/signout", {});
      // A message for people whose session ended.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setError("You were signed out. Sign in again to continue.");
    }
  }, []);

  function fail(message: string) {
    setError(message);
    setFailures((n) => n + 1);
  }

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
    requestAnimationFrame(() => idRef.current?.focus());
  }

  /** Which field has focus, counting the show-password button as part of its field. */
  function trackFocus(event: FocusEvent<HTMLFormElement>) {
    const target = event.target as HTMLElement;
    setFocus(target === idRef.current ? "id" : target.closest("[data-field='password']") ? "password" : null);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const problem = signup
      ? (loginIdProblem(id) ?? passwordProblem(password))
      : id.trim() === "" || password === ""
        ? "Enter your ID and password."
        : null;
    if (problem) {
      fail(problem);
      (problem.includes("password") && id.trim() !== "" ? passwordRef : idRef).current?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    const result = await post(signup ? "/api/auth/signup" : "/api/auth/login", {
      id: id.trim(),
      password,
      ...(signup ? { timezone: deviceTimeZone() } : {}),
    });
    if (!result.ok) {
      setBusy(false);
      fail(result.error ?? "Something went wrong. Try again.");
      return;
    }
    setSignedIn(true);
    hardNavigate(nextPath());
  }

  const describedBy = (hint: string) => [hint, error ? "login-error" : ""].filter(Boolean).join(" ") || undefined;

  return (
    <>
      <div className={styles.stage} aria-hidden="true">
        <div className={styles.stageTile}>
          <span className={styles.stageShape} />
          <span className={styles.stageShape} />
          <span className={styles.glint} />
          <span className={styles.glint} />
          <span className={styles.stageMark}>
            <LiveMark
              size={92}
              pose={signedIn ? "cheer" : focus === null && !busy && !oops ? "wave" : "stand"}
              mood={mood}
              look={look}
              glance={focus === null}
              celebrate={signedIn ? 1 : 0}
            />
          </span>
        </div>
      </div>
      <div className={styles.content}>
        <form className={styles.form} onSubmit={submit} noValidate onFocus={trackFocus} onBlur={() => setFocus(null)}>
          <div>
            <h1 className={styles.title}>{signup ? "Create an account" : "Sign in"}</h1>
            <p className={styles.lede}>
              {signup
                ? "Pick an ID and a password. You'll use them to sign in on any device."
                : "Sign in with your ID and password."}
            </p>
          </div>

          <div className={styles.field}>
            <label className={controlStyles.label} htmlFor="login-id">
              Your ID
            </label>
            <input
              ref={idRef}
              id="login-id"
              name="username"
              className={controlStyles.field}
              value={id}
              onChange={(e) => setId(e.target.value)}
              maxLength={LOGIN_ID_MAX + 10}
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="next"
              placeholder={signup ? "For example rahul_s" : undefined}
              aria-describedby={describedBy(signup ? "id-hint" : "")}
              aria-invalid={error && error.includes("ID") ? true : undefined}
              required
            />
            {signup ? (
              <p id="id-hint" className={styles.hint}>
                3 to 30 letters or numbers. Dots, dashes, and underscores work too.
              </p>
            ) : null}
          </div>

          <div className={styles.field}>
            <label className={controlStyles.label} htmlFor="login-password">
              Password
            </label>
            <div className={styles.passwordRow} data-field="password">
              <input
                ref={passwordRef}
                id="login-password"
                name="password"
                className={[controlStyles.field, styles.passwordInput].join(" ")}
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                maxLength={PASSWORD_MAX}
                autoComplete={signup ? "new-password" : "current-password"}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="go"
                aria-describedby={describedBy(signup ? "password-hint" : "")}
                required
              />
              <button
                type="button"
                className={styles.reveal}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                aria-controls="login-password"
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? <EyeOffIcon size={22} /> : <EyeIcon size={22} />}
              </button>
            </div>
            {signup ? (
              <p id="password-hint" className={styles.hint}>
                At least 8 characters.
              </p>
            ) : null}
          </div>

          {error ? (
            <p id="login-error" className={styles.error} role="alert">
              {error}
            </p>
          ) : null}

          <Button type="submit" variant="signal" full disabled={busy}>
            {busy ? (signup ? "Creating account" : "Signing in") : signup ? "Create account" : "Sign in"}
          </Button>

          <p className={styles.switch}>
            {signup ? "Have an account already?" : "New here?"}
            <Button variant="quiet" onClick={() => switchMode(signup ? "signin" : "signup")} disabled={busy}>
              {signup ? "Sign in" : "Create an account"}
            </Button>
          </p>
        </form>
        {children}
      </div>
    </>
  );
}
