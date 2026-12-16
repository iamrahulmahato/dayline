// Prints what to paste into cron-job.org, the free service that calls the
// reminder endpoint every minute once the app is online (SETUP.md, step 4).
// On this computer the app calls it by itself (LOCAL_CRON=1), so this isn't needed.
//
//   node scripts/setup-cron.mjs        uses .env.deploy
import { readEnvFile } from "./lib/env-file.mjs";

const file = process.argv[2] ?? ".env.deploy";
const env = readEnvFile(file);
const base = (env.APP_URL ?? "").replace(/\/+$/, "");
if (!env.CRON_SECRET) {
  console.error(`CRON_SECRET is missing from ${file}. Run: node scripts/prod-env.mjs init`);
  process.exit(1);
}
if (!base.startsWith("https://")) {
  console.error(`Set APP_URL in ${file} to the app's address, like https://super-todo-ten.vercel.app`);
  process.exit(1);
}
console.log("cron-job.org settings:");
console.log(`  URL:       ${base}/api/cron/reminders`);
console.log("  Schedule:  every minute");
console.log("  Method:    POST (Advanced tab, Request method)");
console.log(`  Header:    Authorization = Bearer ${env.CRON_SECRET}`);
