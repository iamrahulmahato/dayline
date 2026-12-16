// Lighthouse in mobile mode (simulated mid-range phone on slow 4G) against a
// running build: `npm run build && npm start`, then `npm run lighthouse`.
// Signs in a test account through the app's own API, so /today and
// /timeline are measured with real data. Needs no database keys.
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import * as chromeLauncher from "chrome-launcher";
import lighthouse from "lighthouse";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const ACCOUNT = { id: "lighthouse", password: "lighthouse-test-1" };

async function call(path, method, body, cookie) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { "Content-Type": "application/json", Origin: BASE, ...(cookie ? { Cookie: cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return res;
}

async function sessionCookie() {
  let res = await call("/api/auth/login", "POST", ACCOUNT);
  if (res.status === 401) res = await call("/api/auth/signup", "POST", ACCOUNT);
  if (!res.ok) throw new Error(`Couldn't sign in the Lighthouse account (${res.status}).`);
  const cookie = res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  if (!cookie) throw new Error("Sign-in didn't set a session cookie.");

  // Lighthouse's Chrome runs in this machine's time zone. Matching it avoids a
  // time zone switch right after load, which real users don't see.
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  await call("/api/profile", "PATCH", { display_name: "Ana Moreno", timezone: timeZone }, cookie);
  const { tasks } = await (await call("/api/tasks", "GET", undefined, cookie)).json();
  for (const t of tasks) await call(`/api/tasks/${t.id}`, "DELETE", undefined, cookie);

  const today = new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date());
  const later = (h) => new Date(Math.round((Date.now() + h * 3_600_000) / 300_000) * 300_000).toISOString();
  const seed = [
    { title: "Finish the quarterly report draft", due_on: today, due_at: later(3), priority: "high", estimate_minutes: 60, top_rank: 1 },
    { title: "Call the dentist about Thursday", due_on: today, estimate_minutes: 15, top_rank: 2 },
    { title: "Reply to Maya about the venue", due_on: today, due_at: later(1) },
    { title: "Pick up the dry cleaning", due_on: today, estimate_minutes: 15 },
    { title: "Pay the electricity bill", due_on: today, priority: "medium" },
    { title: "Water the plants", due_on: today },
    { title: "Morning run", due_on: today, done: true },
  ];
  for (const { done, ...task } of seed) {
    const id = randomUUID();
    const created = await call("/api/tasks", "POST", { id, ...task }, cookie);
    if (!created.ok) throw new Error(`Seeding failed (${created.status}).`);
    if (done) await call(`/api/tasks/${id}`, "PATCH", { status: "done" }, cookie);
  }
  return cookie;
}

const cookie = await sessionCookie();
const chrome = await chromeLauncher.launch({ chromeFlags: ["--headless=new", "--no-first-run"] });
const pages = [
  { name: "landing", url: `${BASE}/` },
  { name: "login", url: `${BASE}/login` },
  { name: "today", url: `${BASE}/today`, headers: { Cookie: cookie } },
  { name: "timeline", url: `${BASE}/timeline`, headers: { Cookie: cookie } },
];

// A fresh `next start` loads each route's server code on its first request.
// Request every page once first, so the report measures the page, not that.
for (const page of pages) await (await fetch(page.url, { headers: page.headers })).text();

// Single runs are noisy: when the streamed list lands just after the first
// paint, React holds its reveal for 300 ms, and Lighthouse's simulation then
// counts all the JavaScript before it. Run each page several times and report
// the median run, as Lighthouse's own docs advise.
const RUNS = Math.max(1, Number(process.env.LH_RUNS ?? 3));

mkdirSync("lighthouse", { recursive: true });
const rows = [];
try {
  for (const page of pages) {
    const runs = [];
    for (let i = 0; i < RUNS; i++) {
      runs.push(
        await lighthouse(page.url, {
          port: chrome.port,
          output: "html",
          logLevel: "error",
          onlyCategories: ["performance", "accessibility", "best-practices", "seo"],
          extraHeaders: page.headers,
        }),
      );
    }
    const score = (r) => r.lhr.categories.performance.score;
    const sorted = [...runs].sort((a, b) => score(a) - score(b));
    const result = sorted[Math.floor((sorted.length - 1) / 2)];
    const { categories, audits } = result.lhr;
    writeFileSync(`lighthouse/${page.name}.html`, result.report);
    rows.push({
      page: page.name,
      performance: Math.round(categories.performance.score * 100),
      accessibility: Math.round(categories.accessibility.score * 100),
      "best practices": Math.round(categories["best-practices"].score * 100),
      seo: Math.round(categories.seo.score * 100),
      LCP: audits["largest-contentful-paint"].displayValue,
      CLS: audits["cumulative-layout-shift"].displayValue,
      TBT: audits["total-blocking-time"].displayValue,
      runs: runs
        .map((r) => `${Math.round(score(r) * 100)} (${r.lhr.audits["largest-contentful-paint"].displayValue})`)
        .join(", "),
    });
    const lcpElement = audits["largest-contentful-paint-element"]?.details?.items?.[0]?.items?.[0]?.node;
    const breakdown = audits["lcp-breakdown-insight"]?.details?.items?.[0]?.items;
    if (lcpElement) console.log(`\n${page.name}: LCP element ${lcpElement.nodeLabel} (${lcpElement.selector})`);
    if (Array.isArray(breakdown)) {
      for (const part of breakdown) console.log(`  ${part.label ?? part.subpart}: ${Math.round(part.duration ?? 0)} ms`);
    }
    const failing = Object.values(audits).filter(
      (a) => a.score !== null && a.score < 0.9 && a.scoreDisplayMode !== "informative" && a.scoreDisplayMode !== "manual",
    );
    if (failing.length > 0) {
      console.log(`\n${page.name}: audits below 0.9`);
      for (const a of failing.slice(0, 12)) console.log(`  ${a.id}: ${a.displayValue ?? a.score}`);
    }
  }
} finally {
  await chrome.kill();
}
console.log();
for (const r of rows) {
  console.log(
    Object.entries(r)
      .map(([k, v]) => `${k}: ${String(v).replace(/\u00a0/g, " ")}`)
      .join("  |  "),
  );
}
console.log("Full reports: lighthouse/*.html");
