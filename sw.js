// Service worker dell'app: prima la rete (così gli aggiornamenti arrivano subito), poi la copia salvata se non c'è connessione.
const CACHE = "adlg-v207";
const SHELL = ["./", "index.html", "css/app.css", "js/freedeploy.js", "js/app.js", "js/i18n.js", "js/engine.js", "js/sim.js", "js/battle.js", "js/sfida.js", "js/campaign-maps.js", "js/campaign-homes.js", "js/campaign-maps-img.js", "img/campaign/roman.jpg", "img/campaign/punic.jpg", "img/campaign/europe1066.jpg", "js/campaign-plus.js", "js/campaign-tour.js", "js/campaign.js", "js/push.js", "js/coach.js", "js/counters.js", "js/glyphs.js", "js/banners.js", "js/kinds.js", "js/armyart.js", "js/tourney.js", "js/config.js", "js/guide.js",
  "js/vendor/supabase.js", "js/vendor/leaflet/leaflet.js", "js/vendor/leaflet/leaflet.css", "js/vendor/qrcode.js", "js/tourxls.js", "js/xlsxexport.js", "js/xlsximport.js", "data/lists.json", "data/catalog.json", "data/unit_names.json", "img/logo-adlg.png", "img/logo-fiw.png", "img/icon-192.png", "manifest.webmanifest", "fonts/fonts.css", "fonts/ibm-plex-sans-latin-400-normal.woff2", "fonts/ibm-plex-sans-latin-500-normal.woff2", "fonts/ibm-plex-sans-latin-600-normal.woff2", "fonts/ibm-plex-sans-latin-ext-400-normal.woff2", "fonts/ibm-plex-sans-latin-ext-500-normal.woff2", "fonts/ibm-plex-sans-latin-ext-600-normal.woff2", "fonts/marcellus-latin-400-normal.woff2", "fonts/marcellus-latin-ext-400-normal.woff2"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => {})))).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const r = e.request; if (r.method !== "GET") return;
  const u = new URL(r.url); if (u.origin !== location.origin) return; // Supabase e servizi esterni: sempre dalla rete
  e.respondWith(fetch(r).then((res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(r, copy)); } return res; })
    .catch(() => caches.match(r, { ignoreSearch: true }).then((m) => m || caches.match("index.html"))));
});
self.addEventListener("push", (e) => {
  let d = {}; try { d = e.data.json(); } catch (x) {}
  e.waitUntil(self.registration.showNotification(d.title || "ADLG Armylist", { body: d.body || "", tag: d.tag || "adlg", renotify: true, icon: "img/icon-192.png", badge: "img/icon-192.png", data: { url: /^#/.test(d.url || "") ? d.url : "#home" } }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close(); const url = (e.notification.data && e.notification.data.url) || "";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((ws) => { const w = ws.find((x) => "focus" in x); if (!w) return self.clients.openWindow("./" + (url || "#tournaments")); if (url) w.postMessage({ adlgOpen: url }); return w.focus(); }));
});
