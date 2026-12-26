/* Keeps the app on the phone, so it opens at once and without internet.
   release.sh writes a new VERSION, and that makes every phone fetch the new files. */
const VERSION = '2026.12.26-efdd64', CACHE = 'lenstrack-' + VERSION;
const FILES = [
  './', 'app.css', 'parser.js', 'barcode-ponyfill.js', 'zxing_reader.wasm', 'manifest.webmanifest',
  'js/app.js', 'js/core.js', 'js/items.js', 'js/photos.js', 'js/pick.js', 'js/scan.js', 'js/scan-worker.js', 'js/sheets.js', 'js/sync.js', 'js/ui.js', 'js/views.js',
  'fonts/hanken-grotesk.woff2', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png',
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
