/* Lists, saved data and the rules for every order. There is no screen code in this file. */
import { MODELS, readLenses, product, sampleNo, full, cy } from './lenslist.js';

/* ---------- Setup lists: change these for the real office ---------- */
export const FIRST_STAFF = {
  sales: ['Sales 1', 'Sales 2', 'Sales 3', 'Sales 4', 'Sales 5'],
  office: ['Office 1', 'Office 2', 'Office 3'],
  delivery: ['Delivery 1', 'Delivery 2', 'Delivery 3'],
};
export let STAFF = FIRST_STAFF;                 // names set on this phone replace these
export const setStaff = (v) => { STAFF = v; };
export const FIRST_PIN = '1234';                // everyone starts with this, then changes it
export const ROLE = { sales: 'Sales', office: 'Office', delivery: 'Delivery' };
export const HOSPITALS = [
  ['Demo Eye Hospital, Chennai', 'local'], ['Sample Eye Care, Tambaram', 'local'],
  ['Test Eye Centre, Pondicherry', 'out'], ['Trial Vision Hospital, Trichy', 'out'], ['Model Eye Clinic, Salem', 'out'],
];
export const TYPES = { commercial: 'Commercial', sample: 'Sample', consignment: 'Consignment' };
export const HOLD = ['Lens not available', 'Standby lens not available', 'Waiting for stock transfer', 'Waiting for approval', 'Other'];
export const REJECT = ['Customer not in list', 'Lens not available, no date', 'Wrong power or model', 'SRH number not valid', 'Payment pending', 'Duplicate order', 'Other'];
export const METHODS = { hand: 'By hand', bus: 'By bus', courier: 'By courier' };
export const LIMIT = { remind: 1, manager: 3, consignment: 30 };   // days
export const STEPS = [
  ['ordered', 'Ordered'], ['confirmed', 'Confirmed'], ['invoiced', 'Invoiced'],
  ['dispatched', 'Packed and dispatched'], ['delivered', 'Delivered'], ['closed', 'Closed'],
];
export const EV = {
  ...Object.fromEntries(STEPS), packed: 'Packed and handed over', assigned: 'Delivery person changed', hold: 'On hold',
  rejected: 'Rejected', cancelled: 'Cancelled', unconfirmed: 'Confirm undone', wrong: 'Wrong lens stopped', informed: 'Salesperson informed',
  used: 'Lens used', notused: 'Not used', later: 'Not ready yet', sentback: 'Sent back by hospital', collected: 'Collected from hospital',
  usedbill: 'Used lens invoiced', back: 'Lens back in office',
};

/* ---------- Helpers ---------- */
export const DAY = 864e5, KEY = 'lenstrack-demo-1';
export const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const pw = (v) => IOLParser.fmtPower(v);
let T = null, AS = null;                        // time and people while sample data is made
export let S = null;                            // everything the app saves
export const now = () => T ?? Date.now() + S.skew;
export const me = () => S.me?.name || '';
export const role = () => S.me?.role || '';
export const when = (t) => new Date(t).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
export const day = (s) => new Date(s + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
export const iso = (t) => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
export const days = (t) => Math.floor((now() - t) / DAY);
export const nDays = (n) => n < 1 ? 'today' : n === 1 ? '1 day' : n + ' days';
export const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : /[sx]$/.test(w) ? 'es' : 's');
export const span = (ms) => { const m = Math.max(0, Math.floor(ms / 6e4)); return m < 1 ? 'less than a minute' : m < 60 ? m + ' min' : m < 1440 ? plural(Math.floor(m / 60), 'hour') : plural(Math.floor(m / 1440), 'day'); };
export const ini = (n) => /\d+$/.exec(n)?.[0] || n[0];
export const srhT = (o) => /^SRH/.test(o.srh) ? o.srh : 'SRH ' + o.srh;
export const find = (id) => S.orders.find((o) => o.id === id);
export const allLenses = () => S.orders.flatMap((o) => o.lenses.map((l) => ({ o, l })));
export const log = (o, k, r, note, photo) => o.events.push({ k, role: r, who: AS ? AS[r] : me(), t: now(), note: note || '', photo: photo || '' });
const put = (l, state) => { l.state = state; l.since = now(); };
/* Is this the scanned box? The serial number decides, and two product numbers must not differ. */
export const isBox = (l, p) => !!p.serial && l.sn === p.serial && !(l.gtin && p.gtin && l.gtin !== p.gtin);

/* ---------- Saving on this phone ---------- */
let saved = '';                                 // the text this window last saw in storage
const alarms = new Map(); let onAlarm = () => {};
export const watchAlarm = (f) => { onAlarm = f; };
export const alarm = (id, text) => { text ? alarms.set(id, text) : alarms.delete(id); onAlarm([...alarms.values()][0] || ''); };
/* The app can be open twice, as the installed app and in Chrome. Steps are only ever added to an order,
   so for each order the copy with more steps is the newer one. */
function merge(mine, theirs) {
  const m = new Map(theirs.orders.map((o) => [o.id, o]));
  mine.orders.forEach((o) => { const t = m.get(o.id); if (!t || o.events.length >= t.events.length) m.set(o.id, o); });
  mine.orders = [...m.values()].sort((a, b) => b.events[0].t - a.events[0].t);
  mine.seq = Math.max(mine.seq, theirs.seq);
}
export function save() {
  let j = JSON.stringify(S);
  if (j === saved) return;
  try {
    const cur = localStorage.getItem(KEY);
    if (saved && cur && cur !== saved) { merge(S, JSON.parse(cur)); j = JSON.stringify(S); }
    localStorage.setItem(KEY, j); saved = j; alarm('orders', '');
  } catch {
    alarm('orders', 'Orders are not being saved. This phone has no space left for the app, or the browser blocks saving. Do not close this page. Free some space, then try again.');
  }
}
/* Takes over what another window saved. Who is logged in here, and which screen is open, stays as it is.
   So two windows can show two people at the same time. Returns true if something changed. */
export function refresh() {
  let cur = null; try { cur = localStorage.getItem(KEY); } catch { /* storage is blocked */ }
  if (!cur || cur === saved) return false;
  const { me: who, tab, filter, group, draft } = S;
  try { S = Object.assign(JSON.parse(cur), { me: who, tab, filter, group, draft }); } catch { return false; }
  saved = cur; STAFF = S.staff || FIRST_STAFF; checkMe(); return true;
}
const checkMe = () => { if (S.me && !STAFF[S.me.role]?.includes(S.me.name)) S.me = null; };
export function load() {
  readLenses(); let raw = null; try { raw = localStorage.getItem(KEY); S = JSON.parse(raw); } catch { S = null; }
  if (!S || !Array.isArray(S.orders)) { S = null; seed(); return; }
  saved = raw; STAFF = S.staff || FIRST_STAFF; upgrade();
  checkMe();
}

/* ---------- Rules: every change to an order goes through here ---------- */
export const act = {
  create(d) {
    const o = {
      id: 'LT-' + String(S.seq++).padStart(4, '0'), type: d.type, srh: d.type === 'sample' ? d.srh : '', owner: AS ? AS.sales : me(),
      hospital: d.hospital, area: d.area, isNew: !!d.isNew, note: d.note || '', pack: '', deliv: '', status: 'ordered', lenses: [], events: [],
    };
    d.items.forEach((i) => { for (let n = 0; n < i.qty; n++) o.lenses.push({ kind: 'order', model: i.model, power: i.power, cyl: i.cyl || null, state: 'slot' }); });
    if (d.standby && d.type !== 'consignment') o.lenses.push({ kind: 'standby', model: d.items[0].model, power: d.standbyPower ?? d.items[0].power, cyl: d.standbyCyl || d.items[0].cyl || null, state: 'slot' });
    log(o, 'ordered', 'sales', [o.srh && srhT(o), d.note].filter(Boolean).join('. ')); S.orders.unshift(o); return o;
  },
  confirm(o) { o.status = 'confirmed'; o.hold = null; log(o, 'confirmed', 'office'); },
  canUnconfirm: (o) => o.status === 'confirmed' && !o.lenses.some((l) => l.sn),
  unconfirm(o) { o.status = 'ordered'; log(o, 'unconfirmed', 'office', 'Back in new orders'); },
  hold(o, reason, date, rem) { o.status = 'hold'; o.hold = { reason, date }; log(o, 'hold', 'office', reason + ', expected ' + day(date) + (rem ? '. ' + rem : '')); },
  reject(o, reason, rem) { o.status = 'rejected'; o.reason = reason; o.seen = false; log(o, 'rejected', 'office', reason + (rem ? '. ' + rem : '')); },
  cancel(o) { o.status = 'cancelled'; o.lenses.forEach((l) => { l.sn = ''; put(l, 'slot'); }); log(o, 'cancelled', 'sales'); },
  /* Puts a scanned box in the right place of the order: name, power and cylinder must all be right.
     eye: what a person read on the box, when its front code cannot be read. Returns {ok, text, warn, lens},
     or {ask}: 'new' = this product number is not in the lens list yet, 'eye' = this code has no lens name. */
  fill(o, p, eye) {
    if (!p.serial) return { text: 'No serial number found. Scan the square code on the front of the box.' };
    const dup = allLenses().find((x) => isBox(x.l, p) && !(x.l.state === 'closed' && x.l.how === 'returned'));
    if (dup && dup.o === o) return { ok: true, warn: true, text: 'This box is already scanned. Take the next box.' };
    if (dup) return { text: 'Serial ' + p.serial + ' is already in ' + dup.o.id + ', ' + dup.o.hospital + '.' };
    if (IOLParser.expiryStatus(p.expiry, new Date(now())) === 'expired') return { text: 'This lens expired in ' + p.expiry + '. Do not send it.' };
    const free = o.lenses.filter((l) => !l.sn); if (!free.length) return { text: 'All lenses for this order are already scanned.' };
    const need = ' The order needs ' + [...new Set(free.map(full))].join(' or ') + '.', box = eye || product(p.gtin), power = box?.power ?? p.power;
    if (!box && p.gtin) return { ask: 'new', ok: true, warn: true, text: 'This product number is new. Which lens is it?' };
    if (!box && p.power != null && !free.some((l) => l.power === p.power)) return { text: 'Wrong power. This box is ' + pw(p.power) + '.' + need };
    if (!box) return { ask: 'eye', ok: true, warn: true, text: 'This code has no lens name. Scan the square code on the FRONT of the box.' };
    if (box.power != null && p.power != null && box.power !== p.power) return { ask: 'eye', text: 'STOP. The lens list says ' + pw(box.power) + ', but the code on the box says ' + pw(p.power) + '. Check the lens list.' };
    const named = free.filter((l) => l.model === box.model), right = named.filter((l) => power == null || l.power === power), c = box.cyl || 0;
    if (!named.length) return { text: 'Wrong lens. This is ' + box.model + '.' + need };
    if (!right.length) return { text: 'Wrong power. This box is ' + pw(power) + '.' + need };
    const l = right.find((x) => (x.cyl || 0) === c) || right.find((x) => !x.cyl);
    if (!l) return { text: 'Wrong cylinder. This box ' + (c ? 'is ' + cy(c) : 'has no cylinder') + '.' + need };
    const old = c && !l.cyl;                    // an order from before the app asked for the cylinder
    Object.assign(l, { sn: p.serial, expiry: p.expiry, lot: p.lot, gtin: p.gtin || '', eye: !!eye, photo: '' }, old && { cyl: c, oldCyl: true }); put(l, 'packed');
    const more = [power == null && 'The power was not read. Check that the box says ' + pw(l.power) + '.', old && 'The order had no cylinder. This box is ' + cy(c) + ', so ask ' + o.owner + '.'].filter(Boolean).join(' ');
    return { ok: true, lens: l, warn: !!more, text: 'Right lens. Serial ' + p.serial + (l.kind === 'standby' ? ' is the STANDBY. Mark this box as standby.' : ' is saved.') + (more && ' ' + more) };
  },
  unscan(l) { Object.assign(l, { sn: '', expiry: '', lot: '', gtin: '', eye: false, photo: '' }, l.oldCyl && { cyl: null, oldCyl: false }); put(l, 'slot'); },
  docUsed: (no) => S.orders.some((o) => (o.doc && o.doc.no.toLowerCase() === no.toLowerCase()) || o.lenses.some((l) => l.inv && l.inv.toLowerCase() === no.toLowerCase())),
  srhUsed: (o) => o.srh && S.orders.find((x) => x !== o && x.srh === o.srh && !['rejected', 'cancelled'].includes(x.status)),
  bill(o, kind, no, pack, deliv) {
    o.status = 'invoiced'; o.doc = { kind, no }; o.pack = pack; o.deliv = deliv || pack;
    log(o, 'invoiced', 'office', kind + ' ' + no + '. Serial ' + o.lenses.map((l) => l.sn + (l.kind === 'standby' ? ' (standby)' : '') + (l.eye ? ' (checked by eye)' : '')).join(', ') + '. ' + act.team(o));
  },
  team: (o) => o.pack === o.deliv ? 'Packing and delivery by ' + o.pack : 'Packing by ' + o.pack + ', delivery by ' + o.deliv,
  canAssign: (o) => ['invoiced', 'packed'].includes(o.status) || (o.status === 'dispatched' && o.ship.method === 'hand'),
  assign(o, pack, deliv) { o.pack = pack; o.deliv = deliv || pack; log(o, 'assigned', 'office', act.team(o)); },
  packed(o) { o.status = 'packed'; o.lenses.forEach((l) => { l.since = now(); }); log(o, 'packed', 'delivery', plural(o.lenses.length, 'box') + ' given to ' + o.deliv); },
  dispatch(o, m) {
    o.status = 'dispatched'; o.ship = m; o.lenses.forEach((l) => put(l, 'transit'));
    const d = m.method === 'hand' ? 'Carried by ' + o.deliv : m.method === 'bus' ? m.bus + ', contact ' + m.contact + ', arrives ' + when(new Date(m.arrive)) : m.courier + ', POD ' + m.pod;
    log(o, 'dispatched', 'delivery', METHODS[m.method] + '. ' + d, m.photo);
  },
  deliver(o, by, photo) {
    o.status = 'delivered'; log(o, 'delivered', o.ship.method === 'hand' ? 'delivery' : 'sales', 'Received by ' + by, photo);
    o.lenses.forEach((l) => { if (l.kind === 'order' && o.type !== 'consignment') { put(l, 'closed'); l.how = o.type === 'sample' ? 'sample given' : 'sold'; } else put(l, 'at'); });
    act.tidy(o);
  },
  inform(o) { o.lenses.forEach((l) => { if (l.state === 'at' && l.kind === 'standby') { l.informed = true; l.since = now(); } }); log(o, 'informed', 'office', o.owner + ' to ask the hospital'); },
  reply(o, ls, kind, x) {
    const sn = 'Serial ' + ls.map((l) => l.sn).join(', ');
    ls.forEach((l) => {
      l.follow = '';
      if (kind === 'used') put(l, 'used');
      if (kind === 'collect') { put(l, 'collect'); l.collector = x; }
      if (kind === 'sent') { put(l, 'returning'); l.ref = x; }
      if (kind === 'later') { l.follow = x; l.informed = true; l.since = now(); }
    });
    log(o, { used: 'used', collect: 'notused', sent: 'sentback', later: 'later' }[kind], 'sales', sn + (kind === 'collect' ? '. ' + x + ' to collect' : kind === 'sent' ? '. ' + x : kind === 'later' ? '. Follow up on ' + day(x) : ''));
  },
  invoiceUsed(o, ls, no) { ls.forEach((l) => { put(l, 'closed'); l.how = 'invoiced'; l.inv = no; }); log(o, 'usedbill', 'office', 'Invoice ' + no + '. Serial ' + ls.map((l) => l.sn).join(', ')); act.tidy(o); },
  collect(o, l) { put(l, 'collected'); log(o, 'collected', 'delivery', 'Serial ' + l.sn); },
  back(o, l) { put(l, 'closed'); l.how = 'returned'; log(o, 'back', 'office', 'Serial ' + l.sn); act.tidy(o); },
  tidy(o) { if (o.status === 'delivered' && o.lenses.every((l) => l.state === 'closed')) { o.status = 'closed'; o.events.push({ k: 'closed', t: now() + 1, who: '', note: 'Every lens is invoiced, given or returned' }); } },
};

/* Who must act now on a lens that is out, and is it late? late: 0 on time, 1 waiting, 2 late */
export function duty(o, l) {
  const s = l.state, picker = l.collector || o.deliv;
  const [r, who, why] = s === 'packed' ? (o.status === 'invoiced' ? ['delivery', o.pack, 'Pack it'] : o.status === 'packed' ? ['delivery', o.deliv, 'Dispatch it'] : ['office', '', 'Finish billing'])
    : s === 'transit' ? (o.ship.method === 'hand' ? ['delivery', o.deliv, 'Deliver it'] : ['sales', o.owner, 'Confirm delivery'])
    : s === 'at' ? (l.kind === 'standby' && !l.informed ? ['office', '', 'Inform ' + o.owner] : ['sales', o.owner, l.follow ? 'Follow up on ' + day(l.follow) : o.type === 'consignment' ? 'At hospital on consignment' : 'Ask: used or not?'])
    : s === 'used' ? ['office', '', 'Add invoice number'] : s === 'collect' ? ['delivery', picker, 'Collect from hospital'] : s === 'collected' ? ['delivery', picker, 'Hand over to office'] : ['sales', o.owner, 'Sent back, not received yet'];
  const d = days(l.since);
  let late = d >= LIMIT.manager ? 2 : d >= LIMIT.remind ? 1 : 0;
  if (s === 'at' && o.type === 'consignment') late = d >= LIMIT.consignment ? 2 : 0;
  if (l.follow) late = l.follow < iso(now()) ? 2 : l.follow === iso(now()) ? 1 : 0;
  return { role: r, who, name: who || 'Office team', why, d, late };
}
export const isOpen = (l) => l.sn && l.state !== 'closed' && l.state !== 'slot';
export const openLenses = () => allLenses().filter((x) => isOpen(x.l)).map((x) => ({ ...x, u: duty(x.o, x.l) }));
export const stepNo = (o) => { const i = STEPS.findIndex((s) => s[0] === (o.status === 'packed' ? 'invoiced' : o.status)); return i < 0 ? 0 : i; };
/* The one line that says what this order is waiting for */
export function waiting(o) {
  const open = o.lenses.filter(isOpen).length;
  return {
    ordered: 'Office to confirm', hold: () => o.hold.reason + ', expected ' + day(o.hold.date), confirmed: 'Office to scan and bill',
    invoiced: o.pack + (o.pack === o.deliv ? ' to pack and dispatch' : ' to pack'), packed: o.deliv + ' to dispatch',
    dispatched: o.ship?.method === 'hand' ? o.deliv + ' to deliver' : o.owner + ' to confirm delivery',
    delivered: plural(open, 'lens') + ' still open', closed: 'Every lens is closed', rejected: o.reason, cancelled: 'Stopped by ' + o.owner,
  }[o.status];
}
export const waitingText = (o) => { const w = waiting(o); return typeof w === 'function' ? w() : w; };

/* ---------- Sample data, made with the same rules ---------- */
export function seed() {
  const keep = S || {}, any = (l) => new Proxy(l, { get: (t, i) => t[+i % t.length] }), D1 = any(STAFF.sales), O1 = any(STAFF.office), V = any(STAFF.delivery);
  S = { v: 4, orders: [], seq: 97, me: keep.me || null, staff: keep.staff || null, pins: keep.pins || {}, camOk: keep.camOk, zoom: keep.zoom, tab: 'todo', skew: 0, group: 'person', filter: 'mine' };
  const base = Date.now(), H = 36e5; let team;
  const at = (d, h, f) => { T = base - d * DAY + h * H; AS = team; const r = f(); T = AS = null; return r; };
  let sn = 900010210;
  const exp = (new Date().getFullYear() + 3) + '/06';
  const box = (o) => o.lenses.forEach((l) => act.fill(o, { serial: String(sn += 7), power: l.power, expiry: exp, lot: '', gtin: sampleNo(l.model, l.power, l.cyl) }));
  const mk = (d, h, s, off, type, hos, items, standby, srh) => {
    team = { sales: D1[s], office: O1[off], delivery: '' };
    return at(d, h, () => act.create({ type, srh, hospital: HOSPITALS[hos][0], area: HOSPITALS[hos][1], items: items.map(([model, power, qty = 1, cyl]) => ({ model: MODELS[model], power, qty, cyl })), standby }));
  };
  const bill = (o, d, h, kind, no, p, v = p) => { at(d, h, () => act.confirm(o)); at(d, h + .6, () => { box(o); act.bill(o, kind, no, V[p], V[v]); }); team.delivery = V[p]; };
  const hand = { method: 'hand' }, cour = (pod) => ({ method: 'courier', courier: 'Demo Courier', pod, link: '', photo: 'sample' });

  let o = mk(13, 0, 4, 2, 'consignment', 3, [[0, 21], [0, 22, 2], [1, 23, 3]]);
  bill(o, 13, .5, 'Delivery challan', 'DC-D/0311', 1); at(13, 3, () => act.dispatch(o, cour('DEMO551201'))); at(12, 0, () => act.deliver(o, 'Store in-charge'));
  at(8, 0, () => act.reply(o, o.lenses.slice(0, 2), 'used')); at(7.5, 0, () => act.invoiceUsed(o, o.lenses.slice(0, 2), 'INV-D/2204'));
  at(6, 0, () => act.reply(o, [o.lenses[2]], 'sent', 'Demo Courier, POD DEMO551377')); at(4, 0, () => act.back(o, o.lenses[2]));
  at(1.3, 0, () => act.reply(o, [o.lenses[3]], 'used'));
  o = mk(9, 0, 3, 1, 'commercial', 0, [[0, 22.5]], true); bill(o, 9, .4, 'Invoice', 'INV-D/2198', 0); at(9, 2, () => act.dispatch(o, hand)); at(9, 4, () => act.deliver(o, 'OT nurse', 'sample'));
  at(8, 1, () => act.inform(o)); at(8, 3, () => act.reply(o, [o.lenses[1]], 'collect', V[0])); at(7, 0, () => act.collect(o, o.lenses[1])); at(7, 3, () => act.back(o, o.lenses[1]));
  o = mk(6, 0, 1, 1, 'commercial', 2, [[0, 23]], true); bill(o, 6, .5, 'Invoice', 'INV-D/2210', 1); at(6, 3, () => act.dispatch(o, cour('DEMO551340'))); at(5, 0, () => act.deliver(o, 'Pharmacy')); at(4, 0, () => act.inform(o));
  o = mk(4, 0, 0, 2, 'commercial', 1, [[1, 20.5]], true); bill(o, 4, .5, 'Invoice', 'INV-D/2216', 2); at(4, 2, () => act.dispatch(o, hand)); at(4, 4, () => act.deliver(o, 'OT nurse', 'sample')); at(3, 0, () => act.inform(o)); at(1.2, 0, () => act.reply(o, [o.lenses[1]], 'collect', V[2]));
  o = mk(2.3, 0, 2, 0, 'commercial', 0, [[0, 21.5]], true); bill(o, 2.3, .3, 'Invoice', 'INV-D/2225', 0); at(2.2, 1, () => act.dispatch(o, hand)); at(2, 1, () => act.deliver(o, 'OT nurse', 'sample'));
  o = mk(1.4, 0, 3, 0, 'sample', 4, [[4, 22]], false, 'SRH-DEMO-041'); at(1.4, 1, () => act.reject(o, 'Customer not in list', 'Send customer details first'));
  o = mk(1.3, 0, 0, 1, 'commercial', 3, [[0, 24]]); bill(o, 1.3, .5, 'Invoice', 'INV-D/2231', 1); at(1.1, 0, () => act.dispatch(o, cour('DEMO551402')));
  o = mk(.3, 0, 1, 1, 'commercial', 0, [[0, 22]], true); bill(o, .3, .5, 'Invoice', 'INV-D/2236', 0, 1);
  o = mk(.25, 0, 3, 2, 'commercial', 1, [[1, 21]], true); bill(o, .25, .4, 'Invoice', 'INV-D/2239', 1, 2); at(.22, .9, () => act.packed(o));
  o = mk(.2, 0, 2, 0, 'commercial', 1, [[1, 20], [1, 22.5]]); at(.2, .5, () => act.confirm(o));
  o = mk(.15, 0, 4, 1, 'sample', 0, [[2, 21.5, 1, 2.25]], false, 'SRH-DEMO-044'); at(.15, .5, () => act.hold(o, HOLD[0], iso(base + 2 * DAY)));
  mk(.02, 0, 1, 1, 'commercial', 2, [[0, 23]], true);
  saved = ''; save();
}
/* Orders saved by the first demo versions: add the new fields and swap the old sample names */
function upgrade() {
  if (S.v >= 4) return;
  if (S.v === 3) { S.v = 4; save(); return; }   // lenses may have no cylinder yet, and every screen allows that
  const at = (r, i) => STAFF[r][i] || STAFF[r][0], A = at('sales', 1), C = at('delivery', 0), swap = { Ravi: A, Selvam: at('office', 1), Murugan: C };
  S.orders.forEach((o) => {
    o.owner ??= A; o.srh ??= '';
    const out = !['ordered', 'confirmed', 'hold', 'rejected', 'cancelled'].includes(o.status); o.pack ??= out ? C : ''; o.deliv ??= o.pack;
    o.events.forEach((e) => { e.who = swap[e.who] || e.who; e.note = String(e.note || '').replace(/\b(Ravi|Selvam|Murugan)\b/g, (m) => swap[m]); });
  });
  Object.assign(S, { v: 4, me: null, pins: S.pins || {}, filter: 'mine', tab: 'todo', draft: null }); save();
}

/* ---------- Staff names: they live only on this phone. A changed name is changed in every saved order too. ---------- */
const NAME = /^[\p{L}][\p{L}\p{N} .]{0,19}$/u;
export function readNames(txt) {
  const out = {};
  for (const line of txt.split(/\n+/)) {
    const m = line.match(/^\s*(sales|office|delivery)\s*[:\-]\s*(.*)$/i);
    if (m) out[m[1].toLowerCase()] = m[2].split(/[,;]/).map((x) => x.trim().replace(/\s+/g, ' ')).filter(Boolean);
    else if (line.trim()) return { bad: 'Start each line with Sales:, Office: or Delivery:' };
  }
  for (const r of Object.keys(ROLE)) if (!out[r]?.length) return { bad: 'Add at least one name for ' + ROLE[r] + '.' };
  const all = Object.values(out).flat(), odd = all.find((n) => !NAME.test(n)), twice = all.find((n, i) => all.findIndex((x) => x.toLowerCase() === n.toLowerCase()) !== i);
  return odd ? { bad: '"' + odd + '" is not a usable name. Use letters only, up to 20.' } : twice ? { bad: twice + ' is written twice. Every name must be different.' } : { out };
}
export function useNames(next) {
  const swap = {}, gone = [];
  for (const r of Object.keys(ROLE)) STAFF[r].forEach((old, i) => { if (next[r].includes(old)) return; const n = next[r][i]; if (n && !STAFF[r].includes(n)) swap[old] = n; else gone.push(old); });
  const busy = gone.find((n) => S.orders.some((o) => !['closed', 'rejected', 'cancelled'].includes(o.status) && (o.owner === n || o.pack === n || o.deliv === n || o.lenses.some((l) => l.collector === n))));
  if (busy) return busy + ' still has open orders. Keep the name until they are finished.';
  const keys = Object.keys(swap);
  if (keys.length) {
    const re = new RegExp('(?<![\\p{L}\\p{N}])(' + keys.map((k) => k.replace(/[.]/g, '\\.')).sort((a, b) => b.length - a.length).join('|') + ')(?![\\p{L}\\p{N}])', 'gu'), to = (n) => swap[n] || n;
    S.orders.forEach((o) => { o.owner = to(o.owner); o.pack = to(o.pack); o.deliv = to(o.deliv); o.lenses.forEach((l) => { if (l.collector) l.collector = to(l.collector); }); o.events.forEach((e) => { e.who = to(e.who); e.note = e.note.replace(re, to); }); });
    keys.forEach((k) => { delete S.pins[k]; });
  }
  S.staff = STAFF = next; S.draft = null; return '';
}
export const hash = async (n, p) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('lens-track|' + n + '|' + p)))].map((b) => b.toString(16).padStart(2, '0')).join('');
