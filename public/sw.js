/* Service worker: jaringan diutamakan supaya update langsung terbaca, cache dipakai saat offline */
const V = "alya-anime-v41-genre-jelajahi", SHELL = ["/", "/icons/icon-192.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).catch(() => {})); self.skipWaiting() });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())) });
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/") || u.searchParams.has("_rsc")) return;
  e.respondWith(fetch(r).then(res => { if (res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)) } return res }).catch(() => caches.match(r).then(m => m || caches.match("/"))));
});

/* Web Push: notifikasi dari founder sampai ke HP walau app tertutup */
self.addEventListener("push", e => {
  let d = {}; try { d = e.data ? e.data.json() : {} } catch {}
  const title = String(d.title || "Pengumuman").slice(0, 100), body = String(d.body || "").slice(0, 300);
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => {
    /* app sedang terbuka dan terlihat: kartu di dalam app sudah muncul, jangan dobel */
    if (cs.some(c => c.visibilityState === "visible")) return;
    return self.registration.showNotification(title, { body, icon: "/icons/icon-192.png", badge: "/icons/favicon-48.png", tag: d.tag || "alya-bc", renotify: true, vibrate: [40, 60, 40], data: { url: d.url || "/" } });
  }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "/";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => { for (const c of cs) if ("focus" in c) return c.focus(); return self.clients.openWindow(url) }));
});
