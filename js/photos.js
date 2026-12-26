/* Photos: big pictures live in the phone's IndexedDB, orders keep only the photo id. */
import { $, S, OFFICE, DAY, esc, plural, alarm } from './core.js';

export const PHOTO = { side: 1600, quality: .75 };
let dbP = null; const urls = new Map();
const idb = () => dbP ||= new Promise((ok, no) => {
  const q = indexedDB.open(OFFICE ? 'lenstrack-office' : 'lenstrack-photos', 1);   // the demo must never delete a photo of the office
  q.onupgradeneeded = () => q.result.createObjectStore('p');
  q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); q.onblocked = () => no(new Error('blocked'));
}).catch((e) => { dbP = null; throw e; });
const tx = async (mode, f) => {
  const d = await idb();
  return new Promise((ok, no) => { const t = d.transaction('p', mode), q = f(t.objectStore('p')); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error || new Error('not saved')); });
};
export const resize = (src, w, h, max) => {
  const k = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); return c;
};
/* Saves one picture and returns its id. Throws if there is no space, so the person is always told. */
export async function keepPhoto(canvas) {
  const blob = await new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', PHOTO.quality)); if (!blob) throw new Error('no picture');
  const id = 'p:' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
  try { await tx('readwrite', (o) => o.put(blob, id)); }
  catch (e) { if (e?.name === 'QuotaExceededError') alarm('photos', 'Photo not saved. The storage on this phone is full.'); throw e; }
  alarm('photos', ''); navigator.storage?.persist?.().catch(() => {}); return id;
}
export const readPhoto = (id) => tx('readonly', (o) => o.get(id));
let remote = async () => null; export const setRemote = (f) => { remote = f; };   // the office app gets photos of other phones
const asked = new Map();
/* A photo from another phone is fetched once and then kept here */
const fetchPhoto = (id) => { if (!asked.has(id)) asked.set(id, remote(id).then(async (b) => { if (b) await tx('readwrite', (o) => o.put(b, id)).catch(() => {}); else asked.delete(id); return b; }, (e) => { asked.delete(id); throw e; })); return asked.get(id); };
async function photoUrl(ref) {
  if (ref.startsWith('data:image/')) return ref;                    // photos saved by the first demo version
  if (urls.has(ref)) return urls.get(ref);
  const b = ref === 'sample' ? await new Promise((ok) => samplePhoto().toBlob(ok, 'image/jpeg', .85)) : await readPhoto(ref).catch(() => null) || await fetchPhoto(ref);
  if (!b) return ''; const u = URL.createObjectURL(b); urls.set(ref, u); return u;
}
export const noPhoto = () => OFFICE ? 'The photo is still on the other phone. It comes when that phone is online.' : 'Photo is no longer on this phone';
export const thumb = (ref, name) => ref ? `<button type="button" class="thumb" data-a="photo" data-id="${esc(ref)}" data-name="${esc(name)}" aria-label="Open photo ${esc(name)}"><img alt="" data-ref="${esc(ref)}"></button>` : '';
export const fillPhotos = (root) => root.querySelectorAll('img[data-ref]').forEach(async (i) => {
  let u = ''; try { u = await photoUrl(i.dataset.ref); } catch { /* shown as missing below */ }
  if (u) i.src = u; else i.closest('button')?.replaceWith(Object.assign(document.createElement('span'), { className: 'sm mut', textContent: noPhoto() }));
});
const refs = () => { const s = new Set(); S.orders.forEach((o) => { o.events.forEach((e) => s.add(e.photo)); o.lenses.forEach((l) => s.add(l.photo)); }); return s; };
/* Removes pictures that belong to no order, such as from a form that was closed. Waits a day so an open form is safe.
   In the office app every photo is also in the Drive folder, so after a week only the ones that are not sent yet stay here. */
export async function tidyPhotos(all) {
  try {
    const keep = all ? new Set() : OFFICE ? new Set(S.up.map((u) => u.id)) : refs(), age = OFFICE ? 7 * DAY : DAY, ids = await tx('readonly', (o) => o.getAllKeys());
    const old = ids.filter((i) => !keep.has(i) && (all || Date.now() - +i.slice(2).split('-')[0] > age));
    if (old.length) await tx('readwrite', (o) => { old.forEach((i) => o.delete(i)); });
  } catch { /* no photo store here */ }
}
const size = (b) => b >= 1e9 ? (b / 1e9).toFixed(b < 1e10 ? 1 : 0) + ' GB' : b >= 1e6 ? (b / 1e6).toFixed(1) + ' MB' : Math.max(b ? 1 : 0, Math.round(b / 1e3)) + ' KB';
export async function usage() {
  let n = 0, used = 0, quota = 0;
  try { const b = await tx('readonly', (o) => o.getAll()); n = b.length; used = b.reduce((a, x) => a + x.size, 0); } catch { return 'Photo storage is not available in this browser.'; }
  try { const e = await navigator.storage.estimate(); quota = Math.max(0, e.quota - e.usage); } catch { /* the browser does not tell */ }
  return plural(n, 'photo') + ', ' + size(used) + ' used.' + (quota ? ' About ' + size(quota) + ' more is allowed, if the phone has free space.' : '');
}

/* A clearly marked sample slip, so the demo works without a camera */
function samplePhoto() {
  const c = document.createElement('canvas'); c.width = c.height = 960; const g = c.getContext('2d');
  g.fillStyle = '#cfd6e6'; g.fillRect(0, 0, 960, 960); g.translate(480, 480); g.rotate(-.05); g.fillStyle = '#fff'; g.fillRect(-330, -410, 660, 820);
  g.fillStyle = '#1238d6'; g.fillRect(-330, -410, 660, 110); g.fillStyle = '#fff'; g.font = '700 46px "Hanken Grotesk", sans-serif'; g.fillText('SAMPLE SLIP', -290, -338);
  g.fillStyle = '#0f1526'; g.font = '32px "Hanken Grotesk", sans-serif';
  ['Sample photo for the demo', 'Lens box: 1 no', 'Standby box: 1 no', 'Received in good condition', 'Name: Demo receiver'].forEach((t, i) => g.fillText(t, -290, -230 + i * 66));
  g.lineWidth = 7; g.strokeStyle = '#1238d6'; g.beginPath(); g.moveTo(-250, 260); g.bezierCurveTo(-130, 80, -90, 370, 10, 220); g.bezierCurveTo(70, 130, 90, 330, 230, 200); g.stroke(); return c;
}

/* ---------- Full-screen photo with zoom ---------- */
let zoom = 1, pinch = 0;
export function setZoom(z, cx, cy) {
  const b = $('vbox'), i = $('vimg'), old = zoom; if (!i.naturalWidth) return; zoom = Math.min(6, Math.max(1, z));
  const r = b.getBoundingClientRect(), x = (cx ?? r.left + r.width / 2) - r.left, y = (cy ?? r.top + r.height / 2) - r.top, k = zoom / old;
  const fit = Math.min(b.clientWidth / i.naturalWidth, b.clientHeight / i.naturalHeight), sx = b.scrollLeft, sy = b.scrollTop;
  i.style.width = i.naturalWidth * fit * zoom + 'px'; i.style.height = i.naturalHeight * fit * zoom + 'px'; $('vz').textContent = Math.round(zoom * 100) + '%';
  b.scrollLeft = (sx + x) * k - x; b.scrollTop = (sy + y) * k - y;
}
export const zoomBy = (k) => setZoom(zoom * k);
/* Returns false if the photo is no longer on this phone */
export async function openPhoto(ref, name) {
  let u = ''; try { u = await photoUrl(ref); } catch { /* handled below */ } if (!u) return false;
  $('vname').textContent = name; const i = $('vimg'); i.removeAttribute('style'); zoom = 1; i.onload = () => setZoom(1); i.alt = name; i.src = u;
  if (!$('view').open) $('view').showModal(); if (i.complete) setZoom(1); return true;
}
export function startViewer() {
  const b = $('vbox'), gap = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  b.addEventListener('dblclick', (e) => setZoom(zoom > 1.1 ? 1 : 3, e.clientX, e.clientY));
  b.addEventListener('wheel', (e) => { if (e.ctrlKey) { e.preventDefault(); setZoom(zoom * (e.deltaY < 0 ? 1.15 : .87), e.clientX, e.clientY); } }, { passive: false });
  b.addEventListener('touchstart', (e) => { if (e.touches.length === 2) pinch = gap(e.touches) / zoom; }, { passive: true });
  b.addEventListener('touchmove', (e) => { if (e.touches.length === 2 && pinch) { e.preventDefault(); setZoom(gap(e.touches) / pinch, (e.touches[0].clientX + e.touches[1].clientX) / 2, (e.touches[0].clientY + e.touches[1].clientY) / 2); } }, { passive: false });
  b.addEventListener('touchend', () => { pinch = 0; });
  addEventListener('resize', () => { if ($('view').open) setZoom(zoom); });
}
