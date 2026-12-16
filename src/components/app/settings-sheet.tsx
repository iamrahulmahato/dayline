"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatedBellIcon } from "@/components/animated-icons";
import { LogOutIcon, MonitorIcon, SendIcon, TrashIcon } from "@/components/icons";
import { Button, Segmented, controlStyles } from "@/components/ui/controls";
import { Sheet } from "@/components/ui/sheet";
import { hardNavigate } from "@/lib/navigation";
import { initialsFor } from "@/lib/tasks";
import { minutesLabel, parseMinutesLabel } from "@/lib/time";
import { applyTheme, readTheme, type ThemePreference } from "@/lib/theme";
import { useActions } from "./actions";
import { api, ApiError } from "./api";
import { isIos, readPushState, turnOffPush, turnOnPush, type PushState } from "./push";
import styles from "./sheets.module.css";
import { useApp } from "./store";

const REPEATS = [
  { value: 0, label: "Off" },
  { value: 10, label: "10 min" },
  { value: 15, label: "15 min" },
  { value: 30, label: "30 min" },
];

const REVIEWS = [
  { value: -1, label: "Off" },
  { value: 1200, label: "20:00" },
  { value: 1260, label: "21:00" },
  { value: 1320, label: "22:00" },
];

/** Start and end of the day the timeline plans into. */
function DayWindow() {
  const actions = useActions();
  const start = useApp((s) => s.profile.day_start_minutes);
  const end = useApp((s) => s.profile.day_end_minutes);
  const [error, setError] = useState<string | null>(null);

  function change(which: "start" | "end", value: string) {
    const minutes = parseMinutesLabel(value);
    if (minutes === null) return;
    const nextStart = which === "start" ? minutes : start;
    const nextEnd = which === "end" ? (minutes === 0 ? 1440 : minutes) : end;
    if (nextEnd - nextStart < 60) {
      setError("The day has to end at least an hour after it starts.");
      return;
    }
    setError(null);
    void actions.updateProfile({ day_start_minutes: nextStart, day_end_minutes: nextEnd });
  }

  return (
    <div className={styles.group}>
      <p className={styles.label}>Your day</p>
      <div className={styles.pickers} style={{ marginTop: 0 }}>
        <label className={styles.timeField}>
          <span>Starts</span>
          <input type="time" step={900} value={minutesLabel(start)} onChange={(e) => change("start", e.target.value)} />
        </label>
        <label className={styles.timeField}>
          <span>Ends</span>
          <input
            type="time"
            step={900}
            value={minutesLabel(end === 1440 ? 0 : end)}
            onChange={(e) => change("end", e.target.value)}
          />
        </label>
      </div>
      <p className={styles.settingNote} style={{ marginTop: 8 }} role={error ? "alert" : undefined}>
        {error ?? "The timeline fits tasks without a time into these hours."}
      </p>
    </div>
  );
}

const LEADS = [
  { value: 0, label: "On time" },
  { value: 10, label: "10 min early" },
  { value: 30, label: "30 min early" },
];

const THEMES: { value: ThemePreference; label: string }[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

const PUSH_NOTE: Record<PushState, string> = {
  loading: "Checking this device",
  unavailable: "Not set up on this server yet",
  unsupported: "This browser can't show notifications",
  "needs-install": "Add Super To-Do to your Home Screen first, then turn this on from there",
  denied: "Blocked. Allow notifications for this site in your browser settings",
  off: "Off on this device",
  on: "On for this device",
};

export function SettingsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Settings">
      <SettingsBody />
    </Sheet>
  );
}

function SettingsBody() {
  const actions = useActions();
  const profile = useApp((s) => s.profile);
  const timeZone = useApp((s) => s.timeZone);
  const vapidKey = useApp((s) => s.vapidKey);
  const telegramEnabled = useApp((s) => s.telegramEnabled);
  const [name, setName] = useState(profile.display_name);
  const [theme, setTheme] = useState<ThemePreference>("system");
  const [push, setPush] = useState<PushState>("loading");
  const [ring, setRing] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [telegramUrl, setTelegramUrl] = useState<string | null>(null);
  const [telegramError, setTelegramError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    // Device-only state: read after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTheme(readTheme());
    let cancelled = false;
    readPushState(vapidKey)
      .then((state) => !cancelled && setPush(state))
      .catch(() => !cancelled && setPush("unsupported"));
    return () => {
      cancelled = true;
    };
  }, [vapidKey]);

  // A fresh one-time link, so "Connect" is a real link the phone can hand to Telegram.
  useEffect(() => {
    if (!telegramEnabled || profile.telegram_connected) return;
    let cancelled = false;
    const load = () =>
      api<{ url: string }>("/api/telegram/link", "POST")
        .then(({ url }) => {
          if (cancelled) return;
          setTelegramUrl(url);
          setTelegramError(null);
        })
        .catch((error: unknown) => {
          if (!cancelled) setTelegramError(error instanceof ApiError ? error.message : "Couldn't reach the server.");
        });
    void load();
    const timer = setInterval(load, 10 * 60 * 1000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [telegramEnabled, profile.telegram_connected]);

  async function togglePush() {
    if (!vapidKey || busy) return;
    setBusy("push");
    try {
      const next = push === "on" ? await turnOffPush() : await turnOnPush(vapidKey);
      setPush(next);
      if (next === "on") setRing((r) => r + 1);
    } catch (error) {
      actions.toast(error instanceof ApiError ? error.message : "Couldn't change notifications on this device.");
    } finally {
      setBusy(null);
    }
  }

  async function disconnectTelegram() {
    setBusy("telegram");
    try {
      await api("/api/telegram/link", "DELETE");
      actions.setProfile({ ...profile, telegram_connected: false, telegram_username: null });
    } catch (error) {
      actions.toast(error instanceof ApiError ? error.message : "Couldn't disconnect Telegram.");
    } finally {
      setBusy(null);
    }
  }

  async function sendTest() {
    setBusy("test");
    try {
      const result = await api<{ push: number; telegram: boolean }>("/api/test-reminder", "POST");
      setRing((r) => r + 1);
      // Push goes to every device with notifications on, not only this one.
      const devices = result.push === 1 ? "1 device" : result.push > 1 ? `${result.push} devices` : "";
      const where = [devices, result.telegram ? "Telegram" : ""].filter(Boolean).join(" and ");
      actions.toast(`Test reminder sent to ${where}`);
    } catch (error) {
      actions.toast(error instanceof ApiError ? error.message : "Couldn't send the test.");
    } finally {
      setBusy(null);
    }
  }

  async function signOut() {
    setBusy("signout");
    await api("/api/auth/signout", "POST").catch(() => undefined);
    hardNavigate("/login");
  }

  async function deleteAccount() {
    setBusy("delete");
    try {
      await turnOffPush().catch(() => undefined);
      await api("/api/account", "DELETE");
      hardNavigate("/");
    } catch (error) {
      setBusy(null);
      actions.toast(error instanceof ApiError ? error.message : "Couldn't delete the account.");
    }
  }

  const canTogglePush = push === "on" || push === "off";
  const telegramNote = !telegramEnabled
    ? "Not set up on this server yet"
    : profile.telegram_connected
      ? profile.telegram_username
        ? `Connected as @${profile.telegram_username}`
        : "Connected"
      : (telegramError ?? "Reminders with Done and Snooze 1h buttons");

  return (
    <>
      <div className={styles.group}>
        <div className={styles.profile}>
          <span className={styles.avatar} aria-hidden="true">
            {initialsFor({ display_name: name, login_id: profile.login_id })}
          </span>
          <div className={styles.settingText}>
            <label className={controlStyles.label} htmlFor="settings-name">
              Your name
            </label>
            <input
              id="settings-name"
              className={controlStyles.field}
              value={name}
              maxLength={60}
              autoComplete="name"
              enterKeyHint="done"
              placeholder="Shown as initials"
              onChange={(e) => setName(e.target.value)}
              onBlur={() => {
                if (name.trim() !== profile.display_name) void actions.updateProfile({ display_name: name.trim() });
              }}
              onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            />
          </div>
        </div>
        <p className={styles.email} style={{ marginTop: 8 }}>
          Signed in as {profile.login_id}
        </p>
      </div>

      <div className={styles.group}>
        <p className={styles.label}>Reminders</p>
        <div className={styles.rows}>
          <div className={styles.settingRow}>
            <span className={styles.settingIcon}>
              <AnimatedBellIcon ring={ring} />
            </span>
            <div className={styles.settingText}>
              <p className={styles.settingTitle}>Phone notifications</p>
              <p className={styles.settingNote}>
                {PUSH_NOTE[push]}
                {push === "off" && isIos() ? ". Buttons don't show on iPhone; tap a reminder to open it" : ""}
              </p>
            </div>
            {canTogglePush ? (
              <Button
                variant={push === "on" ? "secondary" : "primary"}
                className={styles.settingAction}
                onClick={togglePush}
                disabled={busy === "push"}
              >
                {push === "on" ? "Turn off" : "Turn on"}
              </Button>
            ) : null}
          </div>
          <div className={styles.settingRow}>
            <span className={styles.settingIcon}>
              <SendIcon />
            </span>
            <div className={styles.settingText}>
              <p className={styles.settingTitle}>Telegram</p>
              <p className={styles.settingNote}>{telegramNote}</p>
            </div>
            {telegramEnabled && profile.telegram_connected ? (
              <Button
                variant="secondary"
                className={styles.settingAction}
                onClick={disconnectTelegram}
                disabled={busy === "telegram"}
              >
                Disconnect
              </Button>
            ) : telegramEnabled && telegramUrl ? (
              <a
                className={[controlStyles.button, controlStyles.primary, styles.settingAction].join(" ")}
                href={telegramUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Connect
              </a>
            ) : null}
          </div>
        </div>
      </div>

      <DayWindow />

      <div className={styles.group}>
        <p className={styles.label}>Remind me</p>
        <Segmented
          label="When to remind"
          value={profile.remind_lead_minutes}
          options={LEADS}
          onChange={(value) => void actions.updateProfile({ remind_lead_minutes: value })}
        />
        <div className={styles.group}>
          <p className={styles.label}>Remind again until it&apos;s done</p>
          <Segmented
            label="Remind again until it's done"
            value={profile.nag_minutes}
            options={REPEATS}
            onChange={(value) => void actions.updateProfile({ nag_minutes: value })}
          />
          <p className={styles.settingNote} style={{ marginTop: 8 }}>
            Up to 3 more times. Repeats also go to Telegram when it&apos;s connected.
          </p>
        </div>
        <div className={styles.group}>
          <p className={styles.label}>Evening check-in</p>
          <Segmented
            label="Evening check-in"
            value={profile.review_minutes ?? -1}
            options={REVIEWS}
            onChange={(value) => void actions.updateProfile({ review_minutes: value === -1 ? null : value })}
          />
          <p className={styles.settingNote} style={{ marginTop: 8 }}>
            If anything is left, you get one message to move it to tomorrow.
          </p>
        </div>
        <div className={styles.group}>
          <Button
            variant="secondary"
            full
            onClick={sendTest}
            disabled={busy === "test" || (push !== "on" && !profile.telegram_connected)}
          >
            Send a test reminder
          </Button>
        </div>
      </div>

      <div className={styles.group}>
        <p className={styles.label}>
          <MonitorIcon size={16} />
          Appearance on this device
        </p>
        <Segmented
          label="Appearance"
          value={theme}
          options={THEMES}
          onChange={(value) => {
            setTheme(value);
            applyTheme(value);
          }}
        />
      </div>

      <div className={styles.group}>
        <p className={styles.label}>Time zone</p>
        <p>{timeZone.replace(/_/g, " ")}</p>
        <p className={styles.settingNote}>Follows this device. Reminders use it too.</p>
      </div>

      <div className={styles.group}>
        <p className={styles.label}>Account</p>
        <div className={styles.stack}>
          <Button variant="secondary" full onClick={signOut} disabled={busy === "signout"}>
            <LogOutIcon size={20} />
            Sign out
          </Button>
          {confirmDelete ? (
            <>
              <p className={styles.confirmText}>
                This deletes your account and every task, right away. It can&apos;t be undone.
              </p>
              <div className={styles.confirm}>
                <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
                  Keep my account
                </Button>
                <Button variant="primary" onClick={deleteAccount} disabled={busy === "delete"}>
                  Delete everything
                </Button>
              </div>
            </>
          ) : (
            <Button variant="quiet" className={styles.quietAction} onClick={() => setConfirmDelete(true)}>
              <TrashIcon size={20} />
              Delete account
            </Button>
          )}
        </div>
      </div>

      <p className={styles.footnote}>
        Super To-Do. <Link href="/">About this app</Link>
      </p>
    </>
  );
}
