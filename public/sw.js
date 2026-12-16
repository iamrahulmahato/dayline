/* Super To-Do service worker: reminders, notification buttons, offline page. */

const VERSION = "v1";
const STATIC_CACHE = `st-static-${VERSION}`;
const PAGES_CACHE = `st-pages-${VERSION}`;
const OFFLINE_URL = "/offline";
const LOCAL = ["localhost", "127.0.0.1"].includes(self.location.hostname);

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(PAGES_CACHE)
      .then((cache) => cache.add(new Request(OFFLINE_URL, { cache: "reload" })))
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k.startsWith("st-") && !k.endsWith(VERSION)).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Pages: always from the network, so lists are never stale. Offline page as a fallback.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() => caches.match(OFFLINE_URL).then((r) => r || Response.error())),
    );
    return;
  }

  // Built assets have content hashes in their names, so a cached copy stays correct.
  // In local development they don't, so skip the cache there.
  if (!LOCAL && (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/"))) {
    event.respondWith(
      caches.open(STATIC_CACHE).then((cache) =>
        cache.match(request).then(
          (hit) =>
            hit ||
            fetch(request).then((response) => {
              if (response.ok) cache.put(request, response.clone());
              return response;
            }),
        ),
      ),
    );
  }
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "Super To-Do", body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "Super To-Do";
  const options = {
    body: data.body || "",
    tag: data.tag || undefined,
    renotify: Boolean(data.tag),
    icon: "/icons/icon-192.png",
    badge: "/icons/badge-96.png",
    timestamp: Date.now(),
    data: { url: data.url || "/today", token: data.token || null },
    actions: data.token
      ? [
          { action: "done", title: "Done" },
          { action: "snooze", title: "Snooze 1h" },
        ]
      : [],
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

async function openApp(path) {
  const target = new URL(path || "/today", self.location.origin).href;
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  for (const client of windows) {
    if (new URL(client.url).origin === self.location.origin && "focus" in client) {
      await client.focus();
      if ("navigate" in client && client.url !== target) {
        try {
          await client.navigate(target);
        } catch {
          // Some browsers refuse navigate() for uncontrolled clients.
        }
      }
      return;
    }
  }
  await self.clients.openWindow(target);
}

async function tellOpenWindows() {
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  for (const client of windows) client.postMessage({ type: "tasks-changed" });
}

async function runAction(action, data) {
  try {
    const response = await fetch("/api/reminders/action", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ token: data.token, action }),
    });
    if (!response.ok) throw new Error(String(response.status));
    await tellOpenWindows();
  } catch {
    // The button didn't work (offline, or the reminder expired): open the task instead.
    await openApp(data.url);
  }
}

self.addEventListener("notificationclick", (event) => {
  const notification = event.notification;
  const data = notification.data || {};
  notification.close();
  if ((event.action === "done" || event.action === "snooze") && data.token) {
    event.waitUntil(runAction(event.action, data));
    return;
  }
  event.waitUntil(openApp(data.url));
});
