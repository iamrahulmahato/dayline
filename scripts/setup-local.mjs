// Writes .env.local for running the app on this computer. Keeps any values
// already in the file, so a MongoDB Atlas connection string pasted into
// MONGODB_URI stays put.
import { generateVAPIDKeys } from "web-push";
import { dropEnvKeys, readEnvFile, secret, writeEnvFile } from "./lib/env-file.mjs";

const FILE = ".env.local";
const current = readEnvFile(FILE);
const vapid = current.VAPID_PUBLIC_KEY && current.VAPID_PRIVATE_KEY ? null : generateVAPIDKeys();

// The Supabase version's settings aren't used anymore.
dropEnvKeys(FILE, ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SECRET_KEY"]);

writeEnvFile(
  FILE,
  {
    // Paste your MongoDB Atlas connection string here (SETUP.md, step 1).
    // Until then the app uses the MongoDB server on this computer.
    MONGODB_URI: current.MONGODB_URI || "mongodb://127.0.0.1:27017",
    MONGODB_DB: current.MONGODB_DB || "super_todo",
    APP_URL: current.APP_URL || "http://localhost:3000",
    CRON_SECRET: current.CRON_SECRET || secret(),
    ACTION_SECRET: current.ACTION_SECRET || secret(),
    VAPID_PUBLIC_KEY: current.VAPID_PUBLIC_KEY || vapid?.publicKey,
    VAPID_PRIVATE_KEY: current.VAPID_PRIVATE_KEY || vapid?.privateKey,
    TELEGRAM_WEBHOOK_SECRET: current.TELEGRAM_WEBHOOK_SECRET || secret(24),
    // The app sends reminders itself every minute while it runs here.
    LOCAL_CRON: current.LOCAL_CRON || "1",
    // A test account, made on first start if it doesn't exist yet.
    DEMO_ID: current.DEMO_ID || "demo",
    DEMO_PASSWORD: current.DEMO_PASSWORD || "demo1234",
  },
  "# Local settings. Not committed. Production values live in Vercel.",
);

const now = readEnvFile(FILE);
const online = /^mongodb\+srv:\/\//.test(now.MONGODB_URI);
console.log(`Wrote ${FILE}.`);
console.log(online ? "Database: MongoDB Atlas (online)." : "Database: MongoDB on this computer.");
console.log(`Test account: ID ${now.DEMO_ID}, password ${now.DEMO_PASSWORD}`);
