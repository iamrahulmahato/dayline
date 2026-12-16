// Production configuration, kept in .env.deploy (not committed).
//
//   node scripts/prod-env.mjs init
//     Generates the app's own secrets (cron, notification buttons, VAPID,
//     Telegram webhook) and copies MONGODB_URI from .env.local when it's an
//     Atlas address. Keeps values already in the file.
//
//   node scripts/prod-env.mjs push
//     Copies every value into the linked Vercel project's production
//     environment (`vercel link` first). Values go through stdin, never argv.
import { spawnSync } from "node:child_process";
import { generateVAPIDKeys } from "web-push";
import { readEnvFile, secret, writeEnvFile } from "./lib/env-file.mjs";

const FILE = ".env.deploy";
const REQUIRED = [
  "MONGODB_URI",
  "CRON_SECRET",
  "ACTION_SECRET",
  "VAPID_PUBLIC_KEY",
  "VAPID_PRIVATE_KEY",
];
// APP_URL is optional in Vercel: the app falls back to the production URL Vercel provides.
const OPTIONAL = ["MONGODB_DB", "APP_URL", "TELEGRAM_BOT_TOKEN", "TELEGRAM_WEBHOOK_SECRET", "VAPID_SUBJECT", "DEMO_ID", "DEMO_PASSWORD"];
const PUBLIC = new Set(["MONGODB_DB", "APP_URL", "VAPID_PUBLIC_KEY", "VAPID_SUBJECT", "DEMO_ID"]);

const [command, ...args] = process.argv.slice(2);

function flag(name) {
  const i = args.indexOf(name);
  return i === -1 ? undefined : args[i + 1];
}

if (command === "init") {
  const current = readEnvFile(FILE);
  const local = readEnvFile(".env.local");
  const atlas = /^mongodb\+srv:\/\//.test(local.MONGODB_URI ?? "") ? local.MONGODB_URI : "";
  const vapid = current.VAPID_PUBLIC_KEY && current.VAPID_PRIVATE_KEY ? null : generateVAPIDKeys();
  const appUrl = flag("--app-url") ?? current.APP_URL ?? "";
  writeEnvFile(
    FILE,
    {
      MONGODB_URI: current.MONGODB_URI || atlas,
      MONGODB_DB: current.MONGODB_DB || local.MONGODB_DB || "super_todo",
      APP_URL: appUrl.replace(/\/+$/, ""),
      CRON_SECRET: current.CRON_SECRET || secret(),
      ACTION_SECRET: current.ACTION_SECRET || secret(),
      VAPID_PUBLIC_KEY: current.VAPID_PUBLIC_KEY || vapid?.publicKey,
      VAPID_PRIVATE_KEY: current.VAPID_PRIVATE_KEY || vapid?.privateKey,
      TELEGRAM_WEBHOOK_SECRET: current.TELEGRAM_WEBHOOK_SECRET || secret(24),
      TELEGRAM_BOT_TOKEN: current.TELEGRAM_BOT_TOKEN ?? "",
    },
    "# Production values. Not committed. `node scripts/prod-env.mjs push` copies them to Vercel.",
  );
  const now = readEnvFile(FILE);
  const missing = REQUIRED.filter((k) => !now[k]);
  console.log(`Wrote ${FILE}.`);
  if (missing.length > 0) console.log(`Still empty: ${missing.join(", ")}`);
  if (!now.TELEGRAM_BOT_TOKEN) console.log("TELEGRAM_BOT_TOKEN is empty: Telegram stays off until you paste the token.");
} else if (command === "push") {
  const values = readEnvFile(FILE);
  const missing = REQUIRED.filter((k) => !values[k]);
  if (missing.length > 0) {
    console.error(`Fill these in ${FILE} first: ${missing.join(", ")}`);
    process.exit(1);
  }
  for (const key of [...REQUIRED, ...OPTIONAL]) {
    if (!values[key]) continue;
    const result = spawnSync(
      "npx",
      [
        "--yes",
        "vercel",
        "env",
        "add",
        key,
        "--environment",
        "production",
        "--force",
        PUBLIC.has(key) ? "--no-sensitive" : "--sensitive",
      ],
      { input: values[key], stdio: ["pipe", "inherit", "inherit"], shell: true },
    );
    if (result.status !== 0) {
      console.error(`Couldn't set ${key} in Vercel. Is the project linked (npx vercel link)?`);
      process.exit(1);
    }
  }
  console.log("Production environment is set in Vercel. Deploy again for it to take effect.");
} else {
  console.log("Usage: node scripts/prod-env.mjs init [--app-url <url>] | push");
  process.exit(1);
}
