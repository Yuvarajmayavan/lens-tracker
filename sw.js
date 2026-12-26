/* Keeps the app on the phone, so it opens at once and without internet.
   release.sh writes a new VERSION, and that makes every phone fetch the new files. */
const VERSION = '2026.12.26-8920dc', CACHE = 'lenstrack-' + VERSION;
const FILES = [
  './', 'app.css', 'parser.js', 'barcode-ponyfill.js', 'zxing_reader.wasm', 'manifest.webmanifest',
  'js/alerts.js', 'js/app.js', 'js/core.js', 'js/items.js', 'js/photos.js', 'js/pick.js', 'js/scan.js', 'js/scan-worker.js', 'js/sheets.js', 'js/sync.js', 'js/ui.js', 'js/views.js',
  'fonts/hanken-grotesk.woff2', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png', 'icons/badge.png',
];
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    // cache: 'reload' skips the browser's own copy, so old and new files are never mixed
    await (await caches.open(CACHE)).addAll(FILES.map((f) => new Request(f, { cache: 'reload' })));
    if (await caches.has('lenstrack-v1')) await self.skipWaiting();   // the first demo version cannot ask for the update
  })());
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('lenstrack-') && x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim()));
});
self.addEventListener('message', (e) => { if (e.data === 'new') self.skipWaiting(); });
self.addEventListener('fetch', (e) => {
  const { request: r } = e, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(new URL('./', location).pathname)) return;
  // One saved set of files answers everything; the network is only for what is not in it
  e.respondWith(caches.open(CACHE).then((c) => c.match(r.mode === 'navigate' ? './' : r, { ignoreSearch: true })).then((x) => x || fetch(r)));
});

/* ---------- Alerts: the office Sheet wakes this phone when there is new work ---------- */
const windows = () => self.clients.matchAll({ type: 'window', includeUncontrolled: true });
self.addEventListener('push', (e) => { e.waitUntil(wake()); });
async function wake() {
  const open = await windows(); open.forEach((c) => c.postMessage('news')); if (open.some((c) => c.visibilityState === 'visible')) return;   // the open app shows it itself
  let news = [], box = null, from = 0;
  try {
    box = await caches.open('lt-link'); const { id, t } = await (await box.match('link')).json();
    const r = await fetch('https://script.google.com/macros/s/' + id + '/exec', { method: 'POST', body: JSON.stringify({ a: 'news', t }), credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(15000) });
    news = (await r.json()).news || [];
    // Counts what came after the last alert, or after the first one that is still on the screen
    from = (await self.registration.getNotifications?.({ tag: 'work' }))?.[0]?.data?.from ?? (+await (await box.match('seen'))?.text() || 0);
  } catch { /* the alert then has no details */ }
  const x = news.at(-1), n = news.filter((y) => y.t > from).length - 1; if (x) await box.put('seen', new Response(String(x.t)));
  await self.registration.showNotification(x ? x.title : 'New work for you', { body: x ? x.text + (n > 0 ? '\nand ' + n + ' more' : '') : 'Open Lens tracking to see it.', tag: 'work', renotify: true, icon: 'icons/icon-192.png', badge: 'icons/badge.png', vibrate: [80, 60, 80], data: { uid: n > 0 ? '' : x?.uid || '', from } });
}
self.addEventListener('notificationclick', (e) => {
  e.notification.close(); const uid = e.notification.data?.uid || '';
  e.waitUntil(windows().then(async (l) => { const c = l.find((x) => x.url.startsWith(self.registration.scope)); if (c) { c.postMessage({ open: uid }); return c.focus(); } return self.clients.openWindow('./' + (uid ? '#order=' + uid : '')); }));
});
