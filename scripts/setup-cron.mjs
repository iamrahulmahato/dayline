// Prints the settings for cron-job.org, which calls the reminder job every minute online.
// Vercel's free plan can't run crons that often. Locally, LOCAL_CRON=1 runs the job instead.
import { readEnvFile } from "./lib/env-file.mjs";

const file = process.argv[2] ?? ".env.deploy";
const env = readEnvFile(file);
const base = (env.APP_URL ?? "").replace(/\/+$/, "");
if (!env.CRON_SECRET) {
  console.error(`CRON_SECRET is missing from ${file}. Run: node scripts/prod-env.mjs init`);
  process.exit(1);
}
if (!base.startsWith("https://")) {
  console.error(`Set APP_URL in ${file} to the app's address, like https://dayline-tasks.vercel.app`);
  process.exit(1);
}
console.log("cron-job.org settings:");
console.log(`  URL:       ${base}/api/cron/reminders`);
console.log("  Schedule:  every minute");
console.log("  Method:    POST (Advanced tab, Request method)");
console.log(`  Header:    Authorization = Bearer ${env.CRON_SECRET}`);
