/* Starts the app: taps, typing, the back button, saving between windows and updates. */
import { $, S, KEY, DAY, find, role, act, save, load, refresh, seed, watchAlarm, alarm } from './core.js';
import { keepPhoto, resize, tidyPhotos, openPhoto, zoomBy, startViewer, PHOTO } from './photos.js';
import { warmUp, startCam, zoomCam, flipTorch, closeCam, closeScan, resumeCam, typed, gotCode, answer, photoCode } from './scan.js';
import { LKEY, readLenses } from './lenslist.js';
import { btn, form, mark, leave, stay, touched, finish, startSheet, startToast, toast, hideToast, runToast, vt, dialogOpen, later } from './ui.js';
import { render, drawList, pressKey, view, L, extra } from './views.js';
import * as sh from './sheets.js';

/* ---------- Moving between screens. The back button returns to My tasks. ---------- */
const TABS = ['todo', 'orders', 'open'], pos = {};
function show(tab) {
  const from = S.tab; if (tab === from) { scrollTo({ top: 0, behavior: 'smooth' }); return; }
  pos[from] = scrollY; S.tab = tab; save(); document.documentElement.toggleAttribute('data-far', scrollY > 60 || pos[tab] > 60);
  vt(TABS.indexOf(tab) > TABS.indexOf(from) ? 'next' : 'prev', () => { render(); scrollTo(0, pos[tab] || 0); });
}
function goTab(tab) {
  if (!S.me) return;
  if (tab === 'todo' && history.state?.tab) return history.back();       // popstate shows the screen
  if (tab !== 'todo' && tab !== S.tab) history[history.state?.tab ? 'replaceState' : 'pushState']({ tab }, '');
  show(tab);
}
addEventListener('popstate', (e) => {
  const d = [...document.querySelectorAll('dialog[open]')].pop();        // older phones: back closes what is on top
  if (d) { history.pushState({ tab: S.tab }, ''); return d.id === 'sheet' ? leave() : d.id === 'scan' ? closeScan() : d.close(); }
  if (S.me) show(TABS.includes(e.state?.tab) ? e.state.tab : 'todo');
});
/* Shortcuts on the app icon: #new, #orders, #open */
function shortcut() {
  const h = location.hash.slice(1); if (!h || !S.me) return; history.replaceState(history.state, '', location.pathname);   // before login the wish stays in the address
  if (dialogOpen()) return; if (h === 'new' && role() === 'sales') sh.newOrder(); else if (TABS.includes(h)) goTab(h);
}
addEventListener('hashchange', shortcut);

/* ---------- Person in, person out ---------- */
function enter(who) {
  S.me = who; S.tab = 'todo'; S.filter = 'mine'; view.q = ''; for (const k in pos) delete pos[k]; save();
  vt('in', () => { render(); scrollTo(0, 0); $('head').focus({ preventScroll: true }); });
  if (role() !== 'sales') later(warmUp); shortcut();
}
function logout() {
  L.role = role(); L.name = ''; L.pin = ''; S.me = null; save(); touched(false); $('sheet').close(); hideToast();
  if (history.state?.tab) history.back(); vt('in', () => { render(); scrollTo(0, 0); });
}
const pickName = (name) => { Object.assign(L, { name, pin: '' }); vt('pin', () => { render(); scrollTo(0, 0); $(name ? 'pinT' : 'namesT').focus({ preventScroll: true }); }); };

/* ---------- Taps ---------- */
/* The next button of this order must not stay under the message at the bottom of the screen */
const drawTo = (id) => { render(); if (id) document.querySelector(`#page .card .p[data-id="${id}"]`)?.closest('.acts').scrollIntoView({ block: 'nearest' }); };
/* Saves a step that was tapped in the list, or in an open sheet, and shows what happened */
function done(text, more, id) { save(); if ($('sheet').open) return finish(text, more, id); vt('list', () => drawTo(id)); toast(text, more); }
const is = (o, ...s) => o && s.includes(o.status);
const say = (b, t) => { const x = b.lastChild, old = x.textContent; x.textContent = t; clearTimeout(say.t); say.t = setTimeout(() => { x.textContent = old; }, 2000); };
const count = (i, by) => { const d = sh.draft(), v = Math.min(50, Math.max(1, (+d.items[i].qty || 0) + by)); d.items[i].qty = v; $('q' + i).value = v; mark('q' + i, ''); sh.fitOrder(); };
const on = {
  /* login */
  lrole: (id) => { L.role = id; render(); document.querySelector(`[data-a=lrole][data-id=${id}]`).focus(); }, lname: pickName, lback: () => pickName(''), key: (k) => pressKey(k, enter), names: sh.namesSheet,
  /* frame */
  me: sh.meSheet, logout, tab: goTab, filter: (id) => { S.filter = id; save(); render(); }, group: (id) => { S.group = id; save(); render(); },
  /* sheets */
  open: sh.detail, close: leave, stay, drop: () => { touched(false); $('sheet').close(); }, pinform: sh.pinSheet,
  copy: async (id, b) => { try { await navigator.clipboard.writeText(sh.share.text); say(b, 'Copied'); } catch { say(b, 'Copy is blocked'); } },
  /* salesperson */
  new: sh.newOrder, again: sh.orderAgain, seen: (id) => { find(id).seen = true; done('Removed from your tasks. It stays in Orders'); },
  addline: () => { const d = sh.draft(); d.items.push({ ...d.items.at(-1), power: '', qty: 1 }); sh.drawLines(); $('p' + (d.items.length - 1)).focus({ preventScroll: true }); $('lines').lastElementChild.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); },
  delline: (i) => { sh.draft().items.splice(+i, 1); sh.drawLines(); $('lines').querySelector('select').focus(); }, less: (i) => count(i, -1), more: (i) => count(i, 1),
  cancel: sh.cancelSheet, cancelyes: sh.cancelOrder, reply: sh.replySheet, deliver: sh.deliverSheet,
  /* office */
  confirm: (id) => { const o = find(id); if (!is(o, 'ordered', 'hold')) return render(); act.confirm(o); done('Confirmed. Now scan and bill', { label: 'Undo', go: () => on.unconfirm(id) }, id); },
  unconfirm: (id) => { const o = find(id); if (!act.canUnconfirm(o)) return toast('Boxes are already scanned, so this cannot be undone'); act.unconfirm(o); done('Confirm undone'); },
  hold: (id) => sh.reasonSheet(id, true), reject: (id) => sh.reasonSheet(id, false), assign: sh.assignSheet, inform: sh.informSheet, usedbill: sh.usedSheet, back: sh.scanBack,
  bill: (id) => { sh.billSheet(id); if (!find(id).lenses.some((l) => l.sn)) sh.scanBill(id); }, scanbill: sh.scanBill, unscan: sh.unscan, eye: answer, noask: () => $('ask').close(),
  lenslist: sh.lensListSheet, addlens: sh.addLensSheet, droplens: sh.removeLens, clearlens: sh.clearLensSheet, clearlensyes: sh.clearList,
  /* delivery person */
  dispatch: sh.startDispatch, scandisp: sh.scanDispatch, collect: sh.scanCollect,
  /* scanner and photos */
  closescan: closeScan, startcam: startCam, zoomcam: zoomCam, torch: flipTorch, samplebox: (raw) => gotCode(IOLParser.parse(raw, 'qr_code')), samplephoto: () => { sh.setPhoto('sample'); touched(); },
  photo: async (ref, b) => { if (!await openPhoto(ref, b.dataset.name)) b.replaceWith(Object.assign(document.createElement('span'), { className: 'sm mut', textContent: 'Photo is no longer on this phone' })); },
  closeview: () => $('view').close(), zin: () => zoomBy(1.5), zout: () => zoomBy(1 / 1.5),
  /* messages, app and demo */
  toastgo: runToast, install: () => install(), update: () => update(),
  skip: () => { S.skew += DAY; save(); sh.meSheet(); }, reset: sh.resetSheet, resetyes: () => { seed(); tidyPhotos(true); finish('The sample orders are back'); },
};
/* The second tap of a double tap would land on whatever has moved under the finger, so only keys and + - take it */
document.addEventListener('click', (e) => { if (e.detail > 1 && e.target.closest('button, a, label') && !e.target.closest('.pad, .step, .zooms, #view, .people, .pick, .seg')) { e.preventDefault(); e.stopPropagation(); } }, true);
document.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b) on[b.dataset.a]?.(b.dataset.id, b); });
document.addEventListener('keydown', (e) => {
  if (!S.me && L.name && !e.ctrlKey && !e.metaKey && !e.altKey && !dialogOpen()) { if (/^\d$/.test(e.key)) pressKey(e.key, enter); else if (e.key === 'Backspace') pressKey('del'); }
  // The power list is a grid, so left and right move too
  if (/^Arrow(Left|Right)$/.test(e.key) && e.target.matches?.('.power option')) { const o = [...e.target.closest('select').options], x = o[o.indexOf(e.target) + (e.key === 'ArrowRight' ? 1 : -1)]; if (x) { e.preventDefault(); x.focus(); } }
});
document.addEventListener('submit', (e) => { e.preventDefault(); if (e.target.id === 'typed') { typed($('tsn').value); $('tsn').value = ''; } else if (e.target.id === 'askF') sh.saveAsk(); else form?.submit?.(); });

/* ---------- Typing and choosing ---------- */
document.addEventListener('input', (e) => {
  const t = e.target, d = sh.draft(); if (t.id === 'find') { view.q = t.value; drawList(); return; }
  if (t.closest('#ask')) { mark(t.closest('fieldset')?.id || t.id, ''); sh.fitAsk(); return; }
  if (!t.closest('#sheet')) return;
  mark(t.closest('fieldset')?.id || t.id, '');
  if (!d) return touched();                     // an order is saved while it is written, so it needs no warning
  if (t.dataset.line) d.items[+t.dataset.line][t.dataset.k] = t.value; else if (['other', 'area', 'note', 'sp', 'sc', 'srh'].includes(t.id)) d[t.id] = t.value;
  sh.fitOrder();
});
document.addEventListener('change', async (e) => {
  const t = e.target, d = sh.draft();
  if (t.name === 'otype') { d.type = t.value; sh.fitOrder(); } if (t.id === 'hos') { d.hospital = t.value; sh.fitOrder(); if (t.value === 'other') $('other').focus(); } if (t.id === 'stby') { d.standby = t.checked; sh.fitOrder(); }
  if (t.name === 'method') sh.fitMethod(t.value); if (t.name === 'rk') sh.fitReply(t.value);
  if (t.id === 'rfile' && t.files[0]) { const f = t.files[0]; t.value = ''; $('rows').value = await f.text(); mark('rows', ''); touched(); }
  if (t.id === 'sfile' && t.files[0]) { const f = t.files[0]; t.value = ''; photoCode(f); }
  if (t.id === 'pfile' && t.files[0]) {
    const f = t.files[0], open = form; t.value = ''; let b;
    try { b = await createImageBitmap(f); } catch { return mark('pfile', 'This photo could not be opened. Try again.'); }
    try { const id = await keepPhoto(resize(b, b.width, b.height, PHOTO.side)); if (open === form) { sh.setPhoto(id); touched(); } }
    catch { mark('pfile', 'The photo was not saved. Storage on this phone is full or blocked.'); }
  }
});

/* ---------- Saving, other windows and time ---------- */
const quiet = () => !dialogOpen() && document.activeElement?.id !== 'find' && !L.name;
const sync = () => { if (refresh() && !dialogOpen()) render(); };
addEventListener('storage', (e) => { if (e.key === KEY) sync(); if (e.key === LKEY) readLenses(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) closeCam(); else { resumeCam(); if (refresh() || quiet()) { if (!dialogOpen()) render(); } sw?.update().catch(() => {}); } });
setInterval(() => { if (!document.hidden && quiet()) render(); }, 60000);
$('scan').addEventListener('close', () => { closeCam(); if (!$('sheet').open) vt('list', render); });
$('sheet').addEventListener('close', sh.endDraft);
startSheet(drawTo); startToast(); startViewer();
watchAlarm((t) => { $('full').textContent = t; $('full').hidden = !t; });
const crash = (e) => { const x = e.reason || e.error; if (!x || /Abort|InvalidState/.test(x.name)) return; alarm('crash', 'Something went wrong on this screen. Your saved orders are safe. Close the app and open it again.'); };
addEventListener('error', crash); addEventListener('unhandledrejection', crash);

/* ---------- Installed app: works without internet and updates itself ---------- */
let sw = null, asked = null, wantNew = false;
const newer = () => { sh.app.update = true; if (!S.me && !L.name && !dialogOpen()) return update(); if (!dialogOpen()) toast('A new version is ready', { label: 'Update', go: update, stay: true }); };
function update() { wantNew = true; if (sw?.waiting) sw.waiting.postMessage('new'); else location.reload(); }
async function install() { if (!asked) return; asked.prompt(); const r = await asked.userChoice; if (r.outcome === 'accepted') asked = null; sh.app.install = asked; if ($('sheet').open) $('sheet').close(); else render(); }
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); asked = sh.app.install = e; if (!S.me && !L.name && !dialogOpen()) render(); });
addEventListener('appinstalled', () => { asked = sh.app.install = null; if (!S.me && !dialogOpen()) render(); });
extra.login = () => asked ? btn('install', 'Install app', '', '', 'install') : '';
async function startWorker() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (wantNew) location.reload(); });
  try {
    sw = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    const watch = (w) => w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller && sw.waiting) newer(); });
    if (sw.waiting && navigator.serviceWorker.controller) newer(); watch(sw.installing); sw.addEventListener('updatefound', () => watch(sw.installing));
  } catch { /* the app still works, only not without internet */ }
}

/* ---------- Start ---------- */
sh.app.version = document.querySelector('meta[name=app-version]').content;
load(); if (!TABS.includes(S.tab)) S.tab = 'todo';
if (S.tab !== 'todo' && !history.state?.tab) history.pushState({ tab: S.tab }, ''); else if (S.tab === 'todo' && history.state?.tab) history.replaceState(null, '');
render(); shortcut(); startWorker(); later(tidyPhotos); if (S.me && role() !== 'sales') later(warmUp);
