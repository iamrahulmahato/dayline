// Points the Telegram bot at the deployed app and sets its commands and
// descriptions. Run after the app is deployed with TELEGRAM_BOT_TOKEN set.
//
//   node scripts/setup-telegram.mjs   uses .env.deploy
import { readEnvFile } from "./lib/env-file.mjs";

const file = process.argv[2] ?? ".env.deploy";
const env = readEnvFile(file);
const token = env.TELEGRAM_BOT_TOKEN;
const appUrl = (env.APP_URL ?? "").replace(/\/+$/, "");
if (!token || !env.TELEGRAM_WEBHOOK_SECRET) {
  console.error(`TELEGRAM_BOT_TOKEN and TELEGRAM_WEBHOOK_SECRET must be set in ${file}.`);
  process.exit(1);
}
if (!appUrl.startsWith("https://")) {
  console.error("Telegram only calls https addresses. Set APP_URL to the deployed app.");
  process.exit(1);
}

async function call(method, body = {}) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!data.ok) throw new Error(`${method}: ${data.description}`);
  return data.result;
}

const me = await call("getMe");
await call("setWebhook", {
  url: `${appUrl}/api/telegram/webhook`,
  secret_token: env.TELEGRAM_WEBHOOK_SECRET,
  allowed_updates: ["message", "callback_query"],
  drop_pending_updates: true,
});
await call("setMyCommands", {
  commands: [
    { command: "start", description: "Connect this chat to Super To-Do" },
    { command: "stop", description: "Stop reminders in this chat" },
  ],
});
await call("setMyShortDescription", { short_description: "Reminders from Super To-Do, with Done and Snooze 1h buttons." });
await call("setMyDescription", {
  description: "This bot sends your Super To-Do reminders. To connect, open the app, go to Settings, and tap Connect Telegram.",
});
const info = await call("getWebhookInfo");
console.log(`@${me.username} now sends updates to ${info.url}`);
if (info.last_error_message) console.log(`Last delivery error: ${info.last_error_message}`);
