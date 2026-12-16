/* Service worker PWA Laptop Bengkulu: hanya meng-cache file statis aplikasi (offline).
 * Request ke Gemini / Groq / domain lain TIDAK pernah di-cache.
 * Strategi "jaringan dulu": saat online selalu memuat versi terbaru (aman untuk hosting apa pun, mis. Cloudflare Workers
 * atau GitHub Pages, tanpa langkah build), cache hanya dipakai saat offline. */
const VERSION = 'lb-__BUILD__';
// daftar file opsional diisi otomatis oleh workflow pages.yml saat deploy (pra-cache); tanpa itu file di-cache saat dibuka
const ASSETS = ['./', 'index.html' /*__ASSETS__*/];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS)).catch(() => null).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // API AI & domain luar: langsung ke jaringan, tidak disentuh
  if (/^\/(k\/?$|katalog|u\/|api\/|img\/ph_)/.test(url.pathname)) return; // katalog online: selalu dari server
  e.respondWith(
    fetch(req).then((res) => {
      if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true })
      .then((hit) => hit || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error())))
  );
});
