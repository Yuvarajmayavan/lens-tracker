/* Starts the app: taps, typing, the back button, saving between windows, the office connection and updates. */
import { $, S, KEY, DAY, OFFICE, setOffice, find, role, run, canUnconfirm, save, load, refresh, seed, wipe, watchAlarm, alarm } from './core.js';
import { keepPhoto, resize, tidyPhotos, openPhoto, noPhoto, zoomBy, startViewer, PHOTO } from './photos.js';
import { warmUp, startCam, zoomCam, flipTorch, closeCam, closeScan, resumeCam, typed, gotCode, answer, photoCode } from './scan.js';
import { LKEY, readLenses } from './items.js';
import { btn, form, mark, leave, stay, touched, finish, startSheet, startToast, toast, hideToast, runToast, vt, dialogOpen, later } from './ui.js';
import { render, drawList, drawNet, pressKey, loadNames, countTasks, view, wide, L, extra } from './views.js';
import { drawPick, picked, pickMore, pickFirst } from './pick.js';
import { link, net, saveLink, readJoin, startSync, sync, touch, watchNet, unsent, ask, addCustomer } from './sync.js';
import { alertsOn, alertsOff, alertsGone, checkAlerts } from './alerts.js';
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
/* Shortcuts on the app icon: #new, #orders, #open. An alert opens #order=…, and the office link is #join=… */
function shortcut() {
  if (join(location.href)) return; const h = location.hash.slice(1); if (!h || !S.me) return; history.replaceState(history.state, '', location.pathname);   // before login the wish stays in the address
  if (dialogOpen()) return; if (h === 'new' && role() === 'sales') sh.newOrder(); else if (TABS.includes(h)) goTab(h); else if (h.startsWith('order=')) openOrder(h.slice(6));
}
/* From an alert: the order may still be on its way to this phone, so it opens after the next answer of the Sheet */
let want = '';
const openWant = () => { const uid = want; if (!uid || !S.me || dialogOpen() || !find(uid)) return false; want = ''; render(); sh.detail(uid); return true; };
function openOrder(uid) { if (!S.me || dialogOpen()) return; want = uid; if (!OFFICE) return openWant(); touch(); sync(); setTimeout(openWant, 4000); }
addEventListener('hashchange', shortcut);

/* ---------- Demo or office app. The change starts the page new, so nothing of one gets into the other. ---------- */
const restart = () => { location.hash = ''; history.replaceState(null, '', location.pathname); location.reload(); };
function join(txt) {
  const j = readJoin(txt); if (!j) return false; const same = link?.id === j.id && link.k === j.k;
  saveLink(same ? { ...link, off: 0 } : { ...j, t: link?.id === j.id ? link.t : '' }); restart(); return true;
}
sh.app.join = join;
const toMode = (off) => { saveLink({ ...link, off }); restart(); };

/* ---------- Person in, person out ---------- */
function enter(who) {
  if (OFFICE && S.who && S.who !== who.name && unsent()) { const n = S.who; saveLink({ ...link, t: '' }); render(); return toast(n + ' has steps on this phone that are not sent yet. ' + n + ' must log in first', { label: 'OK', stay: true }); }
  S.me = who; S.tab = 'todo'; S.filter = 'run'; S.mine = role() === 'sales'; view.q = ''; if (OFFICE) S.who = who.name; for (const k in pos) delete pos[k]; save();
  vt('in', () => { render(); scrollTo(0, 0); $('head').focus({ preventScroll: true }); });
  if (OFFICE) sync(); if (role() !== 'sales') later(warmUp); shortcut();
}
/* Orders, customers and photos do not stay on a phone that is logged out. They come back with the next login. */
const leavePhone = () => { if (!OFFICE || unsent()) return; wipe(); S.recent = {}; tidyPhotos(true); };
async function logout() {
  if (OFFICE) {
    if (unsent()) { await sync(); if (unsent()) return toast('Some steps are not sent yet. Connect to the internet, then log out', { label: 'OK', stay: true }); }
    ask({ a: 'bye' }).catch(() => {}); alertsGone(); saveLink({ ...link, t: '' }); leavePhone();
  }
  L.role = role(); L.name = L.pin = L.one = ''; S.me = null; save(); touched(false); $('sheet').close(); hideToast();
  if (history.state?.tab) history.back(); vt('in', () => { render(); scrollTo(0, 0); }); if (OFFICE) loadNames();
}
const pickName = (name) => { if (L.busy) return; Object.assign(L, { name, pin: '', one: '' }); vt('pin', () => { render(); scrollTo(0, 0); $(name ? 'pinT' : 'namesT').focus({ preventScroll: true }); }); };

/* ---------- Taps ---------- */
/* The next button of this order must not stay under the message at the bottom of the screen */
const drawTo = (id) => { render(); if (id) document.querySelector(`#page .card .p[data-id="${CSS.escape(id)}"]`)?.closest('.acts').scrollIntoView({ block: 'nearest' }); };
/* Saves a step that was tapped in the list, or in an open sheet, and shows what happened */
function done(text, more, id) { save(); if ($('sheet').open) return finish(text, more, id); vt('list', () => drawTo(id)); toast(text, more); }
const tap = (id, a, text, more) => { const o = find(id), why = run(o, a, { found: o.status === 'hold' }); if (!why && a === 'confirm' && OFFICE && o.isNew) addCustomer({ ...o.cust, by: o.owner }); done(why || text, why ? undefined : more, id); };
const flash = (b, t) => { const x = b.lastChild, old = x.textContent; x.textContent = t; clearTimeout(flash.t); flash.t = setTimeout(() => { x.textContent = old; }, 2000); };
const count = (i, b, by) => {
  const it = sh.draft().items[i], k = b.dataset.k, id = (k === 'sb' ? 's' : 'q') + i, f = $(id), v = Math.min(k === 'sb' ? +it.qty || 1 : +f.max, Math.max(+f.min, (+it[k] || 0) + by)); it[k] = f.value = v; mark(id, '');
  if (k === 'qty' && +it.sb > v && $('s' + i)) { it.sb = $('s' + i).value = v; mark('s' + i, ''); } sh.fitOrder();   // never more standby than ordered lenses
};
const on = {
  /* login, demo and office */
  lrole: (id) => { L.role = id; render(); document.querySelector(`[data-a=lrole][data-id=${id}]`).focus(); }, lname: pickName, lback: () => pickName(''), key: (k) => pressKey(k, enter), names: sh.namesSheet, names2: loadNames,
  demo: () => toMode(1), office: () => toMode(0), joinform: sh.joinSheet, net: sh.netSheet, invite: sh.inviteSheet, syncnow: async (id, b) => { flash(b, 'Trying…'); await sync(); if ($('sheet').open) sh.netSheet(); drawNet(); },
  pins: sh.pinsSheet, resetpin: async (n, b) => { b.disabled = true; let r; try { r = await ask({ a: 'resetpin', name: n }); } catch { r = {}; } finish(r.ok ? n + ' can choose a new PIN now' : 'Not done. Check the internet, then try again'); },
  /* frame */
  me: sh.meSheet, logout, tab: goTab, filter: (id) => { S.filter = id; view.q = ''; view.n = 40; save(); render(); }, group: (id) => { S.group = id; save(); render(); }, moreorders: () => { view.n += 40; drawList(); },
  older: async (id, b) => { const q = view.q.trim().toLowerCase(); flash(b, 'Searching…'); try { const r = await ask({ a: 'old', q }); view.old = (r.docs || []).filter((d) => !find(d.uid)); view.oldQ = q; if (view.q.trim().toLowerCase() === q) drawList(); } catch { flash(b, 'No connection. Try again'); } },
  /* sheets */
  open: sh.detail, close: leave, stay, drop: () => { touched(false); $('sheet').close(); }, pinform: sh.pinSheet,
  copy: async (id, b) => { try { await navigator.clipboard.writeText(sh.share.text); flash(b, 'Copied'); } catch { flash(b, 'Copy is blocked'); } },
  picked, pickmore: pickMore, nopick: () => $('pick').close(),
  /* salesperson */
  new: sh.newOrder, again: sh.orderAgain, seen: (id) => tap(id, 'seen', 'Removed from your tasks. It stays in the dashboard'), pickhos: sh.pickHospital, pickitem: (i) => sh.pickItem(+i),
  addline: () => { const d = sh.draft(); d.items.push({ i: '', power: '', cyl: '', size: '', axis: '', qty: 1, price: '', sb: 1, sp: '', sc: '' }); sh.drawLines(); sh.pickItem(d.items.length - 1); },
  delline: (i) => { sh.draft().items.splice(+i, 1); sh.drawLines(); $('lines').querySelector('button').focus(); }, less: (i, b) => count(i, b, -1), more: (i, b) => count(i, b, 1),
  pay: sh.paySheet, replace: sh.replace, ret: (id) => find(id) ? sh.retSheet(id) : sh.retOld(id), retpick: sh.pickReturn, retsent: sh.retSent, retseen: (id) => tap(id, 'retseen', 'Removed from your tasks'), cancel: sh.cancelSheet, cancelyes: sh.cancelOrder, reply: sh.replySheet, later: sh.laterSheet, allused: () => sh.allUses('used'), allback: () => sh.allUses('back'), deliver: sh.deliverSheet,
  /* office */
  confirm: (id) => tap(id, 'confirm', 'Confirmed. Now scan and bill', { label: 'Undo', go: () => on.unconfirm(id) }),
  unconfirm: (id) => { if (!canUnconfirm(find(id))) return toast('Boxes are already scanned, so this cannot be undone'); tap(id, 'unconfirm', 'Confirm undone'); },
  hold: (id) => sh.reasonSheet(id, true), reject: (id) => sh.reasonSheet(id, false), stop: sh.stopSheet, sbyask: sh.sbyAsk, sbyans: sh.sbyAns, assign: sh.assignSheet, inform: sh.informSheet, usedbill: sh.usedSheet, back: sh.scanBack,
  bill: (id) => { const o = find(id); sh.billSheet(id); if (!o.lenses.some((l) => l.sn) && o.lenses.some((l) => l.power != null)) sh.scanBill(id); }, scanbill: sh.scanBill, unscan: sh.unscan, count: sh.countOvd, eye: answer, noask: () => $('ask').close(), askitem: sh.askItem,
  paycheck: sh.payCheck, paid: sh.paidSheet, allow: sh.allowSheet, letter: sh.letterSheet, retcheck: sh.retCheck, retno: sh.retNo, credit: sh.creditSheet,
  lenslist: sh.lensListSheet, addlens: sh.addLensSheet, droplens: sh.removeLens,
  /* delivery person */
  dispatch: sh.startDispatch, scandisp: sh.scanDispatch, packovd: sh.packOvd, collect: sh.scanCollect,
  /* scanner and photos */
  closescan: closeScan, startcam: startCam, zoomcam: zoomCam, torch: flipTorch, samplebox: (raw) => gotCode(IOLParser.parse(raw, 'qr_code')), samplephoto: (n) => { sh.setPhoto('sample', n); touched(); },
  photo: async (ref, b) => { if (!await openPhoto(ref, b.dataset.name)) b.replaceWith(Object.assign(document.createElement('span'), { className: 'sm mut', textContent: noPhoto() })); },
  closeview: () => $('view').close(), zin: () => zoomBy(1.5), zout: () => zoomBy(1 / 1.5),
  /* messages, app and demo */
  toastgo: runToast, install: () => install(), update: () => update(),
  alertson: async (id, b) => { b.disabled = true; (b.querySelector('small') || b.lastChild).textContent = 'Turning on…'; const r = await alertsOn(); done({ on: 'Alerts are on. New work shows on this phone', blocked: 'The phone blocks alerts. Allow notifications for this app in its settings', later: 'Alerts are still off', error: 'Alerts could not be turned on. Check the internet, then try again' }[r]); },
  alertslater: () => { saveLink({ ...link, later: 1 }); vt('list', render); toast('You can turn on alerts later. Tap your name at the top'); }, alertsoff: async () => { await alertsOff(); finish('Alerts are off'); },
  skip: () => { S.skew += DAY; save(); sh.meSheet(); }, reset: sh.resetSheet, resetyes: () => { seed(); tidyPhotos(true); finish('The sample orders are back'); },
};
/* The second tap of a double tap would land on whatever has moved under the finger, so only keys and + - take it */
document.addEventListener('click', (e) => { if (e.detail > 1 && e.target.closest('button, a, label') && !e.target.closest('.pad, .step, .zooms, #view, .people, .pick, .seg, .tick')) { e.preventDefault(); e.stopPropagation(); } }, true);
document.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b) { touch(); on[b.dataset.a]?.(b.dataset.id, b); } });
document.addEventListener('keydown', (e) => {
  if (!S.me && L.name && !e.ctrlKey && !e.metaKey && !e.altKey && !dialogOpen()) { if (/^\d$/.test(e.key)) pressKey(e.key, enter); else if (e.key === 'Backspace') pressKey('del'); }
  if (e.key === 'Enter' && e.target.id === 'pickQ') { e.preventDefault(); pickFirst(); }
  // The power list is a grid, so left and right move too
  if (/^Arrow(Left|Right)$/.test(e.key) && e.target.matches?.('.power option')) { const o = [...e.target.closest('select').options], x = o[o.indexOf(e.target) + (e.key === 'ArrowRight' ? 1 : -1)]; if (x) { e.preventDefault(); x.focus(); } }
});
document.addEventListener('submit', (e) => { e.preventDefault(); if (e.target.id === 'typed') { typed($('tsn').value); $('tsn').value = ''; } else if (e.target.id === 'askF') sh.saveAsk(); else form?.submit?.(); });

/* ---------- Typing and choosing ---------- */
const TEXT = ['nn', 'nc', 'note', 'srh', 'dt', 'due', 'uwhy'];
document.addEventListener('input', (e) => {
  const t = e.target, d = sh.draft(); if (t.id === 'find') { view.q = t.value; view.n = 40; drawList(); return; }
  if (t.id === 'pickQ') return drawPick();
  if (t.closest('#ask')) { mark(t.closest('fieldset')?.id || t.id, ''); return; }
  if (!t.closest('#sheet')) return;
  mark(t.closest('fieldset')?.id || t.id, '');
  if (!d) return touched();                     // an order is saved while it is written, so it needs no warning
  if (t.dataset.line) d.items[+t.dataset.line][t.dataset.k] = t.value; else if (TEXT.includes(t.id)) d[t.id] = t.value;
  sh.fitOrder();
});
document.addEventListener('change', async (e) => {
  const t = e.target, d = sh.draft();
  if (t.id === 'mine') { S.mine = t.checked; save(); render(); }
  if (t.name === 'oway') { d.way = t.value; sh.fitOrder(); } if (t.id === 'due') { d.due = t.value; sh.fitOrder(); if (t.value === 'pick') $('dt').focus(); }
  if (t.name === 'otype') { d.type = t.value; d.items.forEach((x, i) => mark('m' + i, '')); sh.fitOrder(); } if (t.name === 'oprice') { d.price = t.value; sh.fitOrder(); if (t.value === 'custom') $('customF').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } if (t.name === 'ogst') { d.gst = t.value === 'with'; sh.fitOrder(); }
  if (t.id === 'urgent') { d.urgent = t.checked; sh.fitOrder(); if (t.checked) $('uwhy').focus(); }
  if (/^pv-/.test(t.name)) return sh.fitPay(); if (t.name === 'rk' || t.id === 'rwhy') sh.fitRet(); if (t.name === 'cas') sh.fitCredit(t.value); if (t.name === 'rhow' && $('rcol')) $('rcol').hidden = t.value !== 'collect';
  if (t.name === 'sby') sh.fitSby(t.value); if (t.name === 'method') sh.fitMethod(t.value); if (t.closest('#uses') || ['as', 'uprice', 'how'].includes(t.name)) sh.fitReply();
  if (t.id === 'rfile' && t.files[0]) { const f = t.files[0]; t.value = ''; $('rows').value = await f.text(); mark('rows', ''); touched(); }
  if (t.id === 'sfile' && t.files[0]) { const f = t.files[0]; t.value = ''; photoCode(f); }
  if (t.id === 'gfile' && t.files[0]) { const f = t.files[0]; t.value = ''; photoCode(f, true); }
  if (/^p(file|gal)2?$/.test(t.id) && t.files[0]) {
    const f = t.files[0], open = form, n = t.id.endsWith('2') ? '2' : ''; t.value = ''; let b;
    try { b = await createImageBitmap(f); } catch { return mark('pfile' + n, 'This photo could not be opened. Try again.'); }
    try { const id = await keepPhoto(resize(b, b.width, b.height, PHOTO.side)); if (open === form) { sh.setPhoto(id, n); touched(); } }
    catch { mark('pfile' + n, 'The photo was not saved. Storage on this phone is full or blocked.'); }
  }
});

/* ---------- Saving, other windows and time ---------- */
const quiet = () => !dialogOpen() && !['find', 'mine'].includes(document.activeElement?.id) && !L.name;
const fromWindow = () => { if (refresh() && !dialogOpen()) render(); };
addEventListener('storage', (e) => { if (e.key === KEY()) fromWindow(); if (e.key === LKEY && !OFFICE) readLenses(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) closeCam(); else { resumeCam(); if (refresh() || quiet()) { if (!dialogOpen()) render(); } sw?.update().catch(() => {}); } });
setInterval(() => { if (!document.hidden && quiet() && S.me) render(); }, 60000);
wide.addEventListener('change', () => { if (S.me && S.tab === 'orders') drawList(); });
$('scan').addEventListener('close', () => { closeCam(); if (!$('sheet').open) vt('list', render); });
$('sheet').addEventListener('close', sh.endDraft);
startSheet(drawTo); startToast(); startViewer();
watchAlarm((t) => { $('full').textContent = t; $('full').hidden = !t; });
const crash = (e) => { const x = e.reason || e.error; if (!x || /Abort|InvalidState|Timeout/.test(x.name)) return; alarm('crash', 'Something went wrong on this screen. Your saved orders are safe. Close the app and open it again.'); };
addEventListener('error', crash); addEventListener('unhandledrejection', crash);

/* ---------- News from the office ---------- */
let tasksNow = 0, waiting = false;
function news(n) {
  const s = $('placed'); if (s && $('sheet').open && n.numbered === s.dataset.id) sh.placed(s.dataset.id);
  if (openWant()) { tasksNow = countTasks(role(), S.me.name); return; }
  if (!S.me || (!n.length && !n.lists && !n.own && !n.fresh && !n.first)) return; const now = countTasks(role(), S.me.name), more = now - tasksNow, had = tasksNow; tasksNow = now;
  if (dialogOpen() || document.activeElement?.id === 'find') { waiting = true; return; }
  if (n.length || n.fresh || n.first) vt('list', render); else render();
  if (n.length && !n.first && more > 0 && had >= 0) { const o = n.find((x) => x.status === 'ordered') || n[0]; toast((role() === 'office' && o.status === 'ordered' ? 'New order from ' + o.owner + ', ' : 'New task, ') + o.hospital, { label: 'Open', top: true, go: () => sh.detail(o.uid) }); try { navigator.vibrate?.([80, 60, 80]); } catch { /* no vibration */ } }
}
/* What came while a sheet was open is drawn when it closes */
document.addEventListener('close', () => { if (waiting && !dialogOpen()) { waiting = false; setTimeout(() => { if (!dialogOpen()) render(); }, 300); } }, true);
let wasOff = net.off;
/* The sheet "Order placed" says when the internet goes away, or comes back */
const netNow = () => { drawNet(); if (net.off === wasOff) return; wasOff = net.off; const s = $('placed'); if (s && $('sheet').open && !find(s.dataset.id)?.id) sh.placed(s.dataset.id); };
watchNet({
  onNet: netNow, onNews: news, onProblem: (t) => { toast(t, { label: 'OK', stay: true }); },
  onOut: () => { alertsGone(); leavePhone(); S.me = null; L.name = L.pin = L.one = ''; save(); if ($('sheet').open) { touched(false); $('sheet').close(); } render(); loadNames(); toast('Please log in again', { label: 'OK', stay: true }); },
});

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
  navigator.serviceWorker.addEventListener('message', (e) => { if (!OFFICE) return; if (e.data === 'news') { touch(); sync(); } else if (e.data?.open !== undefined) { if (e.data.open) openOrder(e.data.open); else goTab('todo'); } });
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (wantNew) location.reload(); });
  try {
    sw = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    const watch = (w) => w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller && sw.waiting) newer(); });
    if (sw.waiting && navigator.serviceWorker.controller) newer(); watch(sw.installing); sw.addEventListener('updatefound', () => watch(sw.installing));
  } catch { /* the app still works, only not without internet */ }
}

/* ---------- Start ---------- */
sh.app.version = document.querySelector('meta[name=app-version]').content;
if (!join(location.href)) {
  setOffice(!!link && !link.off); load(); if (!TABS.includes(S.tab)) S.tab = 'todo'; if (OFFICE && !link.t) S.me = null;
  if (S.tab !== 'todo' && !history.state?.tab) history.pushState({ tab: S.tab }, ''); else if (S.tab === 'todo' && history.state?.tab) history.replaceState(null, '');
  if (OFFICE) { tasksNow = S.me && S.e ? countTasks(role(), S.me.name) : -1; startSync(); }
  render(); if (OFFICE && !S.me) loadNames(); shortcut(); startWorker().then(() => { if (OFFICE) checkAlerts(); }); later(tidyPhotos); if (S.me && role() !== 'sales') later(warmUp);
}
