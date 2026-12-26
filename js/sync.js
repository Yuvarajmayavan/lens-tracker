/* The office app: sends the steps of this phone to the private Sheet and brings the steps of the others.
   Every step is saved on the phone first. So the app is fast, and it also works without internet. */
import { S, OFFICE, TYPES, METHODS, find, save, repeat, useLists, wipe, watchStep, waiting, no } from './core.js';
import { shareBoxes } from './items.js';
import { lensText, statusText } from './ui.js';
import { readPhoto, setRemote } from './photos.js';

/* ---------- The link to the office: {id: address of the Sheet script, k: office key, t: login of this phone, off: 1 while the demo is open} ---------- */
const PLACE = 'lenstrack-link';
export let link = null; try { link = JSON.parse(localStorage.getItem(PLACE)); } catch { /* storage is blocked */ }
export function saveLink(v) { link = v; try { v ? localStorage.setItem(PLACE, JSON.stringify(v)) : localStorage.removeItem(PLACE); } catch { /* the person has to open the link again next time */ } }
/* The part after # stays on the phone: browsers do not send it to any website */
export const readJoin = (txt) => { const m = /#join=([\w-]{20,})\.([\w-]{16,})/.exec(txt); return m && { id: m[1], k: m[2] }; };
export async function call(q, ms = 40000) {
  const r = await fetch('https://script.google.com/macros/s/' + link.id + '/exec', { method: 'POST', body: JSON.stringify(q), credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(ms) });
  return JSON.parse(await r.text());            // when Google is busy it answers with a page, and that is not JSON
}
export const hello = () => call({ a: 'hello', k: link.k });
export const login = (name, pin, first) => call({ a: 'login', k: link.k, name, pin, first });
export const ask = (q) => call({ ...q, t: link.t });

/* ---------- What the top bar shows ---------- */
export const net = { off: false, busy: false, last: 0 };
export const unsent = () => OFFICE ? Object.keys(S.q).length + S.up.length : 0;
let onNet = () => {}, onNews = () => {}, onProblem = () => {}, onOut = () => {};
export const watchNet = (o) => { ({ onNet, onNews, onProblem, onOut } = o); };

/* ---------- Send and receive ---------- */
let busy = false, again = false, fails = 0, timer = 0, sending = false, active = Date.now(), pause = 0;
const words = (o) => ({ type: TYPES[o.type], items: lensText(o.lenses, '; '), status: statusText(o), wait: waiting(o), sent: o.ship ? METHODS[o.ship.method] : '', ref: o.ship?.pod || o.ship?.bus || '' });
export async function sync() {
  if (!OFFICE || !link?.t) return;
  if (busy) { again = true; return; }
  busy = true; again = false; clearTimeout(timer); clearTimeout(pause);
  const sent = {}, push = Object.entries(S.q).slice(0, 15).flatMap(([uid, q]) => { const o = find(uid); if (!o) { delete S.q[uid]; return []; } sent[uid] = q.acts.length; return [{ uid, base: q.base, doc: o, row: words(o) }]; });
  const bx = [...(S.bx || [])], cu = [...(S.cu || [])], t0 = Date.now(); net.busy = push.length > 0; onNet();
  try {
    const r = await ask({ a: 'sync', e: S.e, v: S.ver, lv: S.lv, push, boxes: bx, cust: cu });
    if (r.error) throw Object.assign(new Error(r.text || r.error), { code: r.error });
    S.bx = (S.bx || []).slice(bx.length); S.cu = (S.cu || []).slice(cu.length);
    const news = take(r, sent, t0); fails = 0; net.off = false; net.last = Date.now(); save(); onNews(news); if (S.up.length) photos();
  } catch (e) {
    if (e.code === 'login') { saveLink({ ...link, t: '' }); busy = false; net.busy = false; return onOut(); }
    fails++; if (fails > 1 || !navigator.onLine || e.name === 'TypeError') net.off = true;
  }
  busy = false; net.busy = false; onNet(); plan();
}
/* While somebody works with the app it asks often, later less often, and not at all when the app is in the background */
function plan() {
  clearTimeout(timer); if (document.hidden && !Object.keys(S.q).length) return;
  const s = again || (!fails && Object.keys(S.q).length) ? .05 : fails ? Math.min(60, 2 ** fails) : Date.now() - active < 18e4 ? 12 : 30;
  timer = setTimeout(sync, s * 1000);
}
/* Waits a moment, so several quick steps go in one message */
const soon = () => { active = Date.now(); onNet(); clearTimeout(pause); pause = setTimeout(sync, 250); };
export const touch = () => { active = Date.now(); };
export function startSync() {
  watchStep(soon); shareBoxes((more) => { S.bx = [...(S.bx || []), ...Object.entries(more).map(([n, x]) => x ? [n, x.i, x.p, x.c, x.s, x.x, x.by, x.t, x.ask] : [n, ''])]; save(); soon(); });
  addEventListener('online', () => { fails = 0; sync(); }); addEventListener('offline', () => { net.off = true; onNet(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { fails = 0; touch(); sync(); } }); sync();
}
export const addCustomer = (c) => { if (S.lists.cust.some((x) => x[1] === c.name && x[2] === c.city)) return; const x = [c.code || '', c.name, c.city, c.by || '']; S.lists.cust.push(x); S.cu = [...(S.cu || []), x]; };

function take(r, sent, t0) {
  const mid = (t0 + Date.now()) / 2, gap = r.now - mid; S.skew = Math.abs(gap) > 4000 ? Math.round(gap) : 0;   // the clock of this phone may be wrong
  const fresh = r.e !== S.e, news = []; if (fresh) { const had = S.orders.length; wipe(); S.e = r.e; if (had) news.fresh = true; }
  if (r.lists) { S.lists = r.lists; (S.bx || []).forEach(([n, ...x]) => { S.lists.boxes = S.lists.boxes.filter((b) => b[0] !== n); if (x[0]) S.lists.boxes.push([n, ...x]); }); useLists(); news.lists = true; }
  (r.push || []).forEach((p) => {
    const q = S.q[p.uid], o = find(p.uid); if (!q || !o) return;
    if (p.rev) { if (!o.id) news.numbered = p.uid; o.id = p.id; o.rev = p.rev; q.base = p.rev; q.acts.splice(0, sent[p.uid]); if (!q.acts.length) delete S.q[p.uid]; news.own = true; }
    else if (p.clash) { put(p.doc); news.push(p.doc); }
    else { delete S.q[p.uid]; if (p.doc) put(p.doc); else S.orders = S.orders.filter((x) => x !== o); news.push(p.doc || o); onProblem((o.id || o.hospital) + ': your last step was not saved. ' + p.no); }
  });
  (r.docs || []).forEach((d) => { put(d); news.push(d); });
  if (r.docs || r.push) S.orders.sort((a, b) => b.events[0].t - a.events[0].t);
  S.ver = r.v; S.lv = r.lv; news.first = fresh; return news;
}
/* Takes over a newer copy of an order. Steps from this phone that are not in it yet are repeated on it. */
function put(doc) {
  const q = S.q[doc.uid], i = S.orders.findIndex((o) => o.uid === doc.uid); i < 0 ? S.orders.push(doc) : S.orders[i] = doc; if (!q) return;
  const left = q.acts.filter((act) => {
    if (act.n === 'new' || doc.n?.includes(act.n)) return false;
    const why = repeat(doc, act); if (why) onProblem(no(doc) + ', ' + doc.hospital + ': your step was not saved. ' + why); return !why;
  });
  if (left.length) S.q[doc.uid] = { base: doc.rev, acts: left }; else delete S.q[doc.uid];
}

/* ---------- Photos go one by one, after the steps ---------- */
const b64 = (blob) => new Promise((ok, bad) => { const f = new FileReader(); f.onload = () => ok(f.result.slice(f.result.indexOf(',') + 1)); f.onerror = () => bad(f.error); f.readAsDataURL(blob); });
async function photos() {
  if (sending) return; sending = true; const sent = new Set();   // one payment slip can belong to several orders
  try {
    for (const u of [...S.up]) {
      const o = find(u.uid); if (o && !o.id) continue; const b = o && await readPhoto(u.id).catch(() => null);
      if (b) { const r = await ask({ a: 'photoadd', id: u.id, order: o.id, name: o.id + ' ' + u.what, data: sent.has(u.id) ? '' : await b64(b) }, 120000); if (r.error && r.error !== 'bad') throw new Error(r.error); }
      sent.add(u.id); S.up = S.up.filter((x) => x.id !== u.id || x.uid !== u.uid); save(); onNet();
    }
  } catch { /* tried again with the next message */ }
  sending = false; onNet();
}
setRemote(async (id) => {
  if (!OFFICE || !link?.t) return null; const r = await ask({ a: 'photo', id }); if (!r.data) return null;
  const t = atob(r.data), a = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); return new Blob([a], { type: 'image/jpeg' });
});
