// Offline support: always try the network first so updates show right away,
// fall back to the cached copy when offline.
// Also shows one daily notification for Critical tasks and meeting follow-ups.
const CACHE = "todo-calendar-v37";
const ALARM_SOUND = "./seven-o-clock-sharp.mp3";
const DATA = "todo-data"; // written by the page: alert settings + open daily reminders
const ASSETS = ["./", "./index.html", "./manifest.json", "./meetings.js", "./meetings.css", "./minutes.js", "./minute-documents.js", "./leaflet.js", "./leaflet.css", "./icon-192.png?v=16", "./icon-512.png?v=16", "./maskable-512.png?v=16", "./badge-96.png?v=16", ALARM_SOUND];
const DATA_URL = new URL("__alerts.json", self.location.href).href;
const LAST_URL = new URL("__alerts-last.json", self.location.href).href;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((url) => new Request(url, {cache:"reload"})))));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => /^todo-calendar-v[0-9]+$/.test(k) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  if (new URL(e.request.url).origin !== self.location.origin) return;
  // Start the alarm immediately on a slow connection or when offline.
  if (e.request.url === new URL(ALARM_SOUND, self.location.href).href){
    e.respondWith(caches.open(CACHE).then((c) => c.match(e.request)).then((r) => r || fetch(e.request)));
    return;
  }
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() =>
        caches.match(e.request, { ignoreSearch: true })
          .then((r) => r || (e.request.mode === "navigate" ? caches.match("./index.html") : undefined))
      )
  );
});

// ---------- Critical alerts ----------
const pad = (n) => String(n).padStart(2, "0");
const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

async function checkCritical() {
  const cache = await caches.open(DATA);
  const res = await cache.match(DATA_URL);
  if (!res) return;
  const s = await res.json();
  if (!s.enabled || !Array.isArray(s.tasks)) return;

  const now = new Date();
  const today = keyOf(now);
  const [h, m] = String(s.time || "08:00").split(":").map(Number);
  if (now.getHours() * 60 + now.getMinutes() < h * 60 + m) return; // not time yet

  const last = await cache.match(LAST_URL);
  if (last && (await last.text()) === today) return; // already reminded today

  const ids = new Set();
  const due = s.tasks.filter((t) => {
    if (t.date > today || (t.id && ids.has(t.id))) return false;
    if (t.id) ids.add(t.id);
    return true;
  });
  if (!due.length) return;

  const lines = due.slice(0, 4).map((t) => (t.date < today ? "Overdue: " : "• ") + t.text);
  if (due.length > 4) lines.push(`+${due.length - 4} more`);
  await self.registration.showNotification(
    due.some(t => t.followUp)
      ? `Ballecer Planner · ${due.length} item${due.length === 1 ? "" : "s"} due`
      : `Ballecer Planner · ${due.length} critical task${due.length === 1 ? "" : "s"} unfinished`,
    { body: lines.join("\n"), icon: "icon-192.png?v=16", badge: "badge-96.png?v=16", tag: "critical-daily", renotify: true, data: { url: "./" } }
  );
  await cache.put(LAST_URL, new Response(today));
}

// run checks one at a time so two triggers can't both notify
let queue = Promise.resolve();
const queuedCheck = () => (queue = queue.then(checkCritical).catch(() => {}));

// background check (installed app, Chrome decides how often)
self.addEventListener("periodicsync", (e) => {
  if (e.tag === "critical-check") e.waitUntil(queuedCheck());
});
// check requested by the open page
self.addEventListener("message", (e) => {
  if (e.data === "check-critical") e.waitUntil(queuedCheck());
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) if (c.url.startsWith(self.registration.scope) && "focus" in c) return c.focus();
      return self.clients.openWindow("./");
    })
  );
});
