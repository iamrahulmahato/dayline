import "server-only";

/**
 * Server configuration. Values are read when used, not at import time, so
 * `next build` works before the keys exist.
 */

function read(name: string): string | undefined {
  const value = process.env[name];
  return value && value.trim() !== "" ? value.trim() : undefined;
}

function required(name: string): string {
  const value = read(name);
  if (!value) throw new Error(`Missing environment variable ${name}. See SETUP.md.`);
  return value;
}

/** The MongoDB connection string: Atlas online, or a local server. */
export function mongoUri(): string {
  return required("MONGODB_URI");
}

/** The database inside the cluster. */
export function mongoDbName(): string {
  return read("MONGODB_DB") ?? "super_todo";
}

/** Public base URL of the app, without a trailing slash. */
export function appUrl(): string {
  const explicit = read("APP_URL");
  if (explicit) return explicit.replace(/\/+$/, "");
  const vercel = read("VERCEL_PROJECT_PRODUCTION_URL");
  if (vercel) return `https://${vercel}`;
  return "http://localhost:3000";
}

export function cronSecret(): string {
  return required("CRON_SECRET");
}

export function actionSecret(): string {
  return required("ACTION_SECRET");
}

export type VapidConfig = { publicKey: string; privateKey: string; subject: string };

export function vapid(): VapidConfig | null {
  const publicKey = read("VAPID_PUBLIC_KEY");
  const privateKey = read("VAPID_PRIVATE_KEY");
  if (!publicKey || !privateKey) return null;
  const url = appUrl();
  const subject = read("VAPID_SUBJECT") ?? (url.startsWith("https://") ? url : "mailto:reminders@localhost");
  return { publicKey, privateKey, subject };
}

export type TelegramConfig = { token: string; webhookSecret: string };

export function telegram(): TelegramConfig | null {
  const token = read("TELEGRAM_BOT_TOKEN");
  const webhookSecret = read("TELEGRAM_WEBHOOK_SECRET");
  if (!token || !webhookSecret) return null;
  return { token, webhookSecret };
}

/** A test account created on first start when both are set. */
export function demoAccount(): { loginId: string; password: string; timeZone: string } | null {
  const loginId = read("DEMO_ID");
  const password = read("DEMO_PASSWORD");
  if (!loginId || !password) return null;
  return { loginId, password, timeZone: read("DEMO_TIMEZONE") ?? "Asia/Kolkata" };
}
