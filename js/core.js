/* Lists, saved data and the rules for every order. There is no screen code in this file. */
import { item, isOvd, pw, cy, full, brief, product, sampleNo, readLenses, setBoxes, setExtra, oldId } from './items.js';

/* ---------- Setup lists for the demo. The office app gets names and customers from its own private Sheet. ---------- */
export const FIRST_STAFF = {
  sales: ['Sales 1', 'Sales 2', 'Sales 3', 'Sales 4', 'Sales 5'],
  office: ['Office 1', 'Office 2', 'Office 3'],
  delivery: ['Delivery 1', 'Delivery 2', 'Delivery 3'],
};
export let STAFF = FIRST_STAFF;                 // names set on this phone, or sent by the office Sheet, replace these
export const setStaff = (v) => { STAFF = v; };
export const FIRST_PIN = '1234';                // demo only: everyone starts with this, then changes it
export const ROLE = { sales: 'Sales', office: 'Office', delivery: 'Delivery' };
const DEMO_CUST = [['', 'Demo Eye Hospital', 'Chennai', ''], ['', 'Sample Eye Care', 'Tambaram', ''], ['', 'Test Eye Centre', 'Pondicherry', ''], ['', 'Trial Vision Hospital', 'Trichy', ''], ['', 'Model Eye Clinic', 'Salem', ''], ['', 'Pilot Eye Centre', 'Madurai', '']];
export const customers = () => (OFFICE ? S.lists?.cust || [] : DEMO_CUST).map(([code, name, city, by]) => ({ code, name, city, by }));
export const TYPES = { commercial: 'Commercial', sample: 'Sample', consignment: 'Consignment' };
export const HOLD = ['Lens not available', 'Waiting for stock transfer', 'Waiting for approval', 'Other'];
const NO_SBY = 'Standby lens not available';
export const REJECT = ['Customer not in list', 'Lens not available, no date', 'Wrong power or model', 'SRH number not valid', 'Payment pending', 'Duplicate order', 'Other'];
export const STOP = ['Hospital cancelled', 'Wrong order', 'Wrong bill', 'Other'];
export const RETURN = ['Not used', 'Wrong power or model', 'Surgery cancelled', 'Short expiry', 'Other'];
export const WAYS = { collect: 'Delivery person', self: 'Salesperson', courier: 'Courier' };   // how a billed lens comes back
export const METHODS = { hand: 'By hand', bus: 'By bus', courier: 'By courier' };
/* Days. cons: a consignment must be finished this many days after dispatch. soon: warn when so many days are left. ask: from this day on it is a task for the salesperson.
   pay: an invoice must be paid until this day, and the invoice date is day 1. letter: a sample needs its feedback letter so many days after dispatch. near: these two are a task when so many days are left.
   keep: finished orders stay on the phones of the office for so long. Older ones are still in the Sheet, and the search finds them. */
export const LIMIT = { remind: 1, manager: 3, cons: 15, soon: 5, ask: 5, pay: 70, letter: 30, near: 10, keep: 30 };
export const STEPS = [
  ['ordered', 'Ordered'], ['confirmed', 'Confirmed'], ['invoiced', 'Invoiced'],
  ['dispatched', 'Packed and dispatched'], ['delivered', 'Delivered'], ['closed', 'Closed'],
];
export const EV = {
  ...Object.fromEntries(STEPS), packed: 'Packed and handed over', assigned: 'Delivery person changed', hold: 'On hold',
  rejected: 'Rejected', cancelled: 'Cancelled', unconfirmed: 'Confirm undone', wrong: 'Wrong box stopped', informed: 'Salesperson informed',
  used: 'Used', notused: 'Not used', later: 'Not ready yet', sentback: 'Sent back by hospital', collected: 'Collected from hospital',
  pay: 'Payment sent to office', payok: 'Payment accepted', payno: 'Payment still open', letter: 'Feedback submitted', allowed: 'Urgent order allowed',
  retask: 'Return asked', retpic: 'Photo of the damaged lens', retok: 'Return accepted', retno: 'Return not accepted', retsent: 'Return sent', credit: 'Return settled', repl: 'Replacement ordered',
  sbyask: 'No standby in stock', sbyans: 'Answer about standby', usedbill: 'Used lens billed', back: 'Back in office',
};
/* A consignment leaves with a challan. The invoice comes later, only for the used lenses. */
export const evName = (o, k) => k === 'invoiced' && o.type === 'consignment' ? 'Challan made' : EV[k];
export const docKind = (o) => o.type === 'consignment' ? 'Challan' : 'Invoice';

/* ---------- Helpers ---------- */
export const DAY = 864e5, KEYS = { demo: 'lenstrack-demo-1', office: 'lenstrack-office-1' };
export let OFFICE = false;                      // false: demo with sample orders, true: the real office app
export const KEY = () => OFFICE ? KEYS.office : KEYS.demo;
export const setOffice = (v) => { OFFICE = v; };
export const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let T = null, AS = null;                        // time and people while sample data is made, or a step is repeated
export let S = null;                            // everything the app saves
export const now = () => T ?? Date.now() + S.skew;
export const me = () => S.me?.name || '';
export const role = () => S.me?.role || '';
export const when = (t) => new Date(t).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
export const day = (s) => new Date(typeof s === 'number' ? s : s + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
export const iso = (t) => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
export const days = (t) => Math.floor((now() - t) / DAY);
export const nDays = (n) => n < 1 ? 'today' : n === 1 ? '1 day' : n + ' days';
export const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : /[sx]$/.test(w) ? 'es' : 's');
export const and = (l) => l.join(', ').replace(/, (?=[^,]*$)/, ' and ');
export const span = (ms) => { const m = Math.max(0, Math.floor(ms / 6e4)); return m < 1 ? 'less than a minute' : m < 60 ? m + ' min' : m < 1440 ? plural(Math.floor(m / 60), 'hour') : plural(Math.floor(m / 1440), 'day'); };
export const ini = (n) => /\d+$/.exec(n)?.[0] || n[0];
export const srhT = (v) => /^SRH/.test(v) ? v : 'SRH ' + v;
export const no = (o) => o.id || 'New order';   // the office Sheet gives the number a moment after the order is placed
export const place = (c) => [c.name, c.city].filter(Boolean).join(', ');
export const rupees = (v) => '₹' + (+v).toLocaleString('en-IN', { maximumFractionDigits: 2 });
export const find = (id) => S.orders.find((o) => o.uid === id);
export const pieces = (l) => l.n || 1;          // an OVD line stands for many pieces, a lens is always one
export const allLenses = () => S.orders.flatMap((o) => o.lenses.map((l) => ({ o, l })));
const log = (o, k, r, note, photo) => o.events.push({ k, role: r, who: AS ? AS[r] || AS.name : me(), t: now(), note: note || '', photo: photo || '' });
const put = (l, state) => { l.state = state; l.since = now(); };
const at = (o, sn, ...st) => o.lenses.find((l) => l.sn === sn && st.includes(l.state));
/* Is this the scanned box? The serial number decides, and two product numbers must not differ. */
export const isBox = (l, p) => !!p.serial && l.sn === p.serial && !(l.gtin && p.gtin && l.gtin !== p.gtin);

/* ---------- 15 days for a consignment, counted from the day of dispatch ---------- */
export const isCons = (o) => o.type === 'consignment';
const midnight = (t) => new Date(iso(t) + 'T00:00').getTime();
export const daysOut = (o) => Math.round((midnight(now()) - midnight(o.ship.t)) / DAY);
export const daysLeft = (o) => LIMIT.cons - daysOut(o);
export const finishBy = (o) => midnight(o.ship.t) + LIMIT.cons * DAY + 432e5;
export const leftText = (o) => { const n = daysLeft(o); return n < 0 ? plural(-n, 'day') + ' over' : n === 0 ? 'last day' : plural(n, 'day') + ' left'; };
export const consOut = (o) => isCons(o) && !!o.ship && !['closed', 'cancelled'].includes(o.status) && o.lenses.some((l) => l.state !== 'closed' && !l.ret);

/* ---------- Lens out: the payment comes in, or the lens comes in. For a sample the feedback letter comes in. ----------
   o.inv: the invoices that must be paid: {no, d: date, used: 1 for a lens that was billed later, p: {g, ref, photo} waits for the office, why: what is still open, paid}
   l.ret: a billed lens that comes back: {k: return or damage, why, how, was: how it was closed before, set: credit or replace, no, rep: 1 = replacement not ordered yet} */
const gone = (l) => l.state === 'closed' && ['returned', 'not sent'].includes(l.how) && (!l.ret || l.ret.set === 'credit');
export const toCredit = (l) => !!l.ret && l.state === 'closed' && l.how === 'returned' && !l.ret.set;
export const toReplace = (l) => l.ret?.rep === 1;
export const canReturn = (l) => !!l.sn && l.state === 'closed' && ['sold', 'invoiced', 'sample given'].includes(l.how);
const isSample = (o, l) => (l.as || (o.type === 'sample' ? 'sample' : '')) === 'sample';
/* Orders that were billed before the app knew payments have no list yet. Their invoices are found in the history. */
export const invs = (o) => {
  if (o.inv) return o.inv; const on = (f) => iso((o.events.find(f) || o.events.at(-1)).t), out = [];
  if (o.type === 'commercial' && o.doc && !o.rep) out.push({ no: o.doc.no, d: on((e) => e.k === 'invoiced') });
  o.lenses.forEach((l) => { if (l.inv && l.as !== 'sample' && !out.some((e) => e.no === l.inv)) out.push({ no: l.inv, d: on((e) => e.k === 'usedbill' && e.note.includes(l.inv)), used: 1 }); }); return out;
};
const billedOn = (o, e) => o.lenses.filter((l) => e.used ? l.inv === e.no : l.kind === 'order' && !l.inv);
export const payable = (o) => ['rejected', 'cancelled'].includes(o.status) ? [] : invs(o).filter((e) => !e.paid && billedOn(o, e).some((l) => !gone(l)));
export const payBy = (e) => midnight(new Date(e.d + 'T00:00').getTime()) + (LIMIT.pay - 1) * DAY + 432e5;
export const payLeft = (e) => LIMIT.pay - 1 - Math.round((midnight(now()) - new Date(e.d + 'T00:00').getTime()) / DAY);
export const payWorst = (o) => Math.min(...payable(o).map(payLeft));   // no invoice open: Infinity
export const letterOpen = (o) => o.type === 'sample' && !!o.ship && !o.letter && !['closed', 'cancelled'].includes(o.status) && o.lenses.some((l) => l.kind === 'order' && !gone(l));
export const letterLeft = (o) => LIMIT.letter - daysOut(o);
export const letterBy = (o) => midnight(o.ship.t) + LIMIT.letter * DAY + 432e5;
export const nLeft = (n) => n < 0 ? plural(-n, 'day') + ' over' : n === 0 ? 'last day' : plural(n, 'day') + ' left';
/* Every lens is finished, only the money, the letter or a credit note is missing */
export const settling = (o) => o.status === 'delivered' && o.lenses.every((l) => l.state === 'closed');
export const sameCust = (a, b) => a.hospital.toLowerCase() === b.hospital.toLowerCase() || (!!a.cust?.code && a.cust.code === b.cust?.code);
/* The oldest unpaid invoice of this customer when it is over the limit. It stops every new order for this customer, from every salesperson. */
export const payLock = (c) => S.orders.filter((o) => sameCust(o, c)).flatMap((o) => payable(o).map((e) => ({ o, e, n: -payLeft(e) }))).filter((x) => x.n > 0).sort((a, b) => b.n - a.n)[0];
/* A late feedback letter stops every new sample of this salesperson */
export const letterLock = (n) => S.orders.filter((o) => o.owner === n && letterOpen(o) && letterLeft(o) < 0).sort((a, b) => letterLeft(a) - letterLeft(b))[0];
export const blocked = (o) => !!o.lock && !o.lock.ok && !!payLock(o);   // an urgent order that the office has not allowed yet

/* ---------- Saving on this phone ---------- */
let saved = '';                                 // the text this window last saw in storage
const alarms = new Map(); let onAlarm = () => {};
export const watchAlarm = (f) => { onAlarm = f; };
export const alarm = (id, text) => { text ? alarms.set(id, text) : alarms.delete(id); onAlarm([...alarms.values()][0] || ''); };
/* The app can be open twice, as the installed app and in Chrome. Steps are only ever added to an order,
   so for each order the copy with more steps, or with the newer number from the office, is the newer one. */
function merge(mine, theirs) {
  const m = new Map(theirs.orders.map((o) => [o.uid, o]));
  mine.orders.forEach((o) => { const t = m.get(o.uid); if (!t || (o.rev || 0) > (t.rev || 0) || ((o.rev || 0) === (t.rev || 0) && o.events.length >= t.events.length)) m.set(o.uid, o); });
  mine.orders = [...m.values()].sort((a, b) => b.events[0].t - a.events[0].t);
  mine.seq = Math.max(mine.seq || 0, theirs.seq || 0);
  if (OFFICE) { for (const k in theirs.q) if (!mine.q[k] || theirs.q[k].acts.length > mine.q[k].acts.length) mine.q[k] = theirs.q[k]; theirs.up.forEach((u) => { if (!mine.up.some((x) => x.id === u.id && x.uid === u.uid)) mine.up.push(u); }); mine.ver = Math.min(mine.ver, theirs.ver); }
}
export function save() {
  let j = JSON.stringify(S);
  if (j === saved) return;
  try {
    const cur = localStorage.getItem(KEY());
    if (saved && cur && cur !== saved) { merge(S, JSON.parse(cur)); j = JSON.stringify(S); }
    localStorage.setItem(KEY(), j); saved = j; alarm('orders', '');
  } catch {
    alarm('orders', 'Orders are not being saved. This phone has no space left for the app, or the browser blocks saving. Do not close this page. Free some space, then try again.');
  }
}
/* Takes over what another window saved. Who is logged in here, and which screen is open, stays as it is.
   So two windows can show two people at the same time. Returns true if something changed. */
export function refresh() {
  let cur = null; try { cur = localStorage.getItem(KEY()); } catch { /* storage is blocked */ }
  if (!cur || cur === saved) return false;
  const { me: who, tab, filter, group, draft } = S;
  try { S = Object.assign(JSON.parse(cur), { me: OFFICE ? JSON.parse(cur).me : who, tab, filter, group, draft }); } catch { return false; }
  saved = cur; useLists(); checkMe(); return true;
}
const checkMe = () => { if (!OFFICE && S.me && !STAFF[S.me.role]?.includes(S.me.name)) S.me = null; };
export function useLists() { STAFF = (OFFICE ? S.lists?.staff : S.staff) || FIRST_STAFF; if (OFFICE) { setBoxes(S.lists?.boxes || []); setExtra(S.lists?.items || []); } }
const EMPTY = () => ({ v: 5, orders: [], me: null, tab: 'todo', filter: 'run', group: 'person', skew: 0, draft: null, q: {}, up: [], ver: 0, lv: 0, e: 0, lists: null, recent: {} });
export function load() {
  let raw = null; try { raw = localStorage.getItem(KEY()); S = JSON.parse(raw); } catch { S = null; }
  if (!OFFICE) { readLenses(); setExtra([]); }
  if (!S || !Array.isArray(S.orders)) { S = null; saved = ''; if (OFFICE) { S = EMPTY(); save(); } else seed(); useLists(); return; }
  saved = raw; if (OFFICE) S.orders = S.orders.filter((o) => S.q[o.uid] || !DONE.includes(o.status) || o.events.at(-1).t > now() - LIMIT.keep * DAY); else upgrade(); useLists(); checkMe();
}
/* The office Sheet was started new: nothing of the old orders may stay on this phone */
export const wipe = () => { const { me: who, camOk, zoom, recent } = S; S = { ...EMPTY(), me: who, camOk, zoom, recent }; };

/* ---------- Checks a scanned box against an order: name, power and cylinder must all be right ----------
   eye: what a person read on the box, when its front code cannot be read. Returns {ok, text, warn, k: place in the order, same},
   or {ask}: 'new' = this product number is not in the lens list yet, 'eye' = this code has no lens name. */
export function look(o, p, eye) {
  if (!p.serial) return { text: p.lot ? 'This box has no serial number. An OVD is counted, not scanned.' : 'No serial number found. Scan the square code on the front of the box.' };
  const dup = allLenses().find((x) => isBox(x.l, p) && !(x.l.state === 'closed' && ['returned', 'not sent'].includes(x.l.how)));
  if (dup && dup.o === o) return { ok: true, warn: true, same: true, text: 'This box is already scanned. Take the next box.' };
  if (dup) return { text: 'Serial ' + p.serial + ' is already in ' + no(dup.o) + ', ' + dup.o.hospital + '.' };
  const life = IOLParser.expiryStatus(p.expiry, new Date(now())); if (life === 'expired') return { text: 'This lens expired in ' + p.expiry + '. Do not send it.' };
  const free = o.lenses.filter((l) => !l.sn && !isOvd(l)); if (!free.length) return { text: 'All lenses for this order are already scanned.' };
  const need = ' The order needs ' + [...new Set(free.map(full))].join(' or ') + '.', box = eye || product(p.gtin), power = box?.power ?? p.power;
  if (!box && p.gtin) return { ask: 'new', ok: true, warn: true, text: 'This product number is new. Which lens is it?' };
  if (!box && p.power != null && !free.some((l) => Math.abs(l.power) === Math.abs(p.power))) return { text: 'Wrong power. This box is ' + pw(p.power) + '.' + need };
  if (!box) return { ask: 'eye', ok: true, warn: true, text: 'This code has no lens name. Scan the square code on the FRONT of the box.' };
  // The LOT of a minus lens can show its power without the minus sign
  if (box.power != null && p.power != null && Math.abs(box.power) !== Math.abs(p.power)) return { ask: 'eye', text: 'STOP. The lens list says ' + pw(box.power) + ', but the code on the box says ' + pw(p.power) + '. Check the lens list.' };
  const name = item(box.i).name, named = free.filter((l) => l.i === box.i), right = named.filter((l) => power == null || l.power === power), c = box.cyl || 0;
  if (!named.length) return { text: 'Wrong lens. This is ' + full({ ...box, power: null }) + '.' + need };
  if (!right.length) return { text: 'Wrong power. This box is ' + pw(power) + '.' + need };
  const size = right.filter((l) => !l.size || !box.size || l.size === box.size); if (!size.length) return { text: 'Wrong size. This box is ' + box.size + '.' + need };
  const axis = size.filter((l) => !l.axis || !box.axis || l.axis === box.axis); if (!axis.length) return { text: 'Wrong axis. This box is ' + box.axis + '.' + need };
  const l = axis.find((x) => (x.cyl || 0) === c) || axis.find((x) => !x.cyl);
  if (!l) return { text: 'Wrong cylinder. This box ' + (c ? 'is ' + cy(c) : 'has no cylinder') + '.' + need };
  const old = c && !l.cyl, warn = [power == null && 'The power was not read. Check that the box says ' + pw(l.power) + '.', old && 'The order had no cylinder. This box is ' + cy(c) + ', so ask ' + o.owner + '.', life === 'short' && 'It expires soon, in ' + p.expiry + '.'].filter(Boolean).join(' ');
  return { ok: true, k: o.lenses.indexOf(l), name, set: old ? { cyl: c, oldCyl: true } : {}, warn: !!warn, text: 'Right lens. Serial ' + p.serial + (l.kind === 'standby' ? ' is the STANDBY. Mark this box as standby.' : ' is saved.') + (warn && ' ' + warn) };
}

/* ---------- Rules: every change to an order is one of these steps ----------
   no(order, x): why this step is not possible now, or nothing. go(order, x): does it. x has plain values only,
   so a step can be repeated on a newer copy of the order that another phone has changed. */
export const CHANGED = 'Another person changed this order. Please check it again';
const need = (o, ...s) => s.includes(o.status) ? '' : CHANGED;
const list = (o) => o.lenses.filter((l) => l.sn).map((l) => l.sn + (l.kind === 'standby' ? ' (standby)' : '') + (l.eye ? ' (checked by eye)' : '') + (l.gal ? ' (photo from gallery)' : '')).join(', ');
const serials = (ls) => 'Serial ' + ls.map((l) => l.sn).join(', ');
const tidy = (o) => {
  if (!['delivered', 'dispatched'].includes(o.status) || !o.lenses.every((l) => l.state === 'closed') || payable(o).length || letterOpen(o) || o.lenses.some((l) => toCredit(l) || toReplace(l))) return;
  const early = o.status === 'dispatched'; o.status = 'closed'; o.events.push({ k: 'closed', t: now() + 1, who: '', note: early ? 'Came back without delivery' : 'Nothing is open any more' });
};
export const team = (o) => o.pack === o.deliv ? 'Packing and delivery by ' + o.pack : 'Packing by ' + o.pack + ', delivery by ' + o.deliv;
export const canAssign = (o) => ['invoiced', 'packed'].includes(o.status) || (o.status === 'dispatched' && o.ship.method === 'hand');
export const canUnconfirm = (o) => o.status === 'confirmed' && !o.lenses.some((l) => l.sn || l.ok);
/* Boxes with a serial number that are already on the way come back by scanning them. OVDs have none, so the office closes such an order here. */
export const canStop = (o) => ['invoiced', 'packed'].includes(o.status) || (o.status === 'dispatched' && o.lenses.every(isOvd));
export const ready = (l) => !!(l.sn || l.ok);   // scanned, or counted for an OVD
export const noSby = (l) => !!l && l.kind === 'standby' && !l.sn && !l.miss, missing = (o) => o.lenses.filter((l) => l.miss);
export const STEP = {
  /* The main lens is there, but a standby lens is not. The office asks, and the salesperson decides. from: where the order goes on after the answer */
  sbyask: { no: (o, x) => need(o, 'ordered', 'confirmed') || (x.k.length && x.k.every((k) => noSby(o.lenses[k])) ? '' : CHANGED), go(o, x) {
    o.was ||= o.lenses.map(({ kind, i, power, cyl, size, axis, n }) => ({ kind, i, power, cyl, size, axis, n }));   // the history still shows what was ordered
    const ls = x.k.map((k) => o.lenses[k]); ls.forEach((l) => { l.miss = 1; }); o.sby = '';
    o.hold = { reason: NO_SBY, date: x.date || iso(now()), exp: x.date || '', ask: 1, from: o.status }; o.status = 'hold'; log(o, 'sbyask', 'office', 'Standby ' + and(ls.map(brief)) + (x.date ? ', expected ' + day(x.date) : ''));
  } },
  sbyans: { no: (o) => need(o, 'hold') || (missing(o).length ? '' : CHANGED), go(o, x) {
    const ls = missing(o); let t;
    if (x.a === 'wait') { o.hold = { ...o.hold, ask: 0, date: x.date }; return log(o, 'sbyans', 'sales', 'Wait for the standby until ' + day(x.date)); }
    if (x.a === 'without') { o.lenses = o.lenses.filter((l) => !l.miss); t = ls.length > 1 ? `Send without these ${ls.length} standby lenses` : o.lenses.some((l) => l.kind === 'standby') ? 'Send without this standby lens' : 'Send without standby'; }
    else { ls.forEach((l, i) => { [l.power, l.cyl] = x.p[i]; delete l.miss; }); t = 'Send this standby: ' + and(ls.map(brief)); }
    o.status = o.hold.from; o.hold = null; o.sby = t; log(o, 'sbyans', 'sales', t);
  } },
  confirm: { no: (o, x) => need(o, 'ordered', 'hold') || (o.hold?.ask && !x.found ? CHANGED : blocked(o) ? 'This customer is locked. Allow the urgent order first.' : ''), go(o) { o.status = 'confirmed'; o.hold = null; missing(o).forEach((l) => { delete l.miss; }); log(o, 'confirmed', 'office'); } },
  unconfirm: { no: (o) => canUnconfirm(o) ? '' : 'Boxes are already scanned, so this cannot be undone', go(o) { o.status = 'ordered'; log(o, 'unconfirmed', 'office', 'Back in new orders'); } },
  hold: { no: (o) => need(o, 'ordered', 'hold'), go(o, x) { o.status = 'hold'; o.hold = { reason: x.reason, date: x.date }; log(o, 'hold', 'office', x.reason + ', expected ' + day(x.date) + (x.rem ? '. ' + x.rem : '')); } },
  reject: { no: (o) => need(o, 'ordered', 'hold'), go(o, x) { o.status = 'rejected'; o.reason = x.reason; o.seen = false; o.lenses.forEach((l) => { delete l.miss; if (l.sn) clear(l); }); log(o, 'rejected', 'office', x.reason + (x.rem ? '. ' + x.rem : '')); } },
  seen: { no: (o) => need(o, 'rejected'), go(o) { o.seen = true; } },
  cancel: { no: (o) => need(o, 'ordered', 'hold', 'confirmed'), go(o) { o.status = 'cancelled'; o.lenses.forEach((l) => { if (l.sn) clear(l); }); log(o, 'cancelled', 'sales'); } },
  /* The office stops an order that is billed but has not left yet */
  stop: { no: (o) => canStop(o) ? '' : CHANGED, go(o, x) { o.status = 'cancelled'; o.lenses.forEach((l) => { put(l, 'closed'); l.how = 'not sent'; }); log(o, 'cancelled', 'office', x.reason + (x.rem ? '. ' + x.rem : '') + '. The boxes go back to stock'); } },
  fill: { no: (o, x) => { const s = need(o, 'confirmed'); if (s) return s; const r = look(o, x.p, x.eye); return r.ok && !r.ask ? '' : r.text; }, go(o, x) {
    const r = look(o, x.p, x.eye); if (r.same) return; const l = o.lenses[r.k], p = x.p;
    Object.assign(l, { sn: p.serial, expiry: p.expiry || '', lot: p.lot || '', gtin: p.gtin || '', eye: !!x.eye, photo: '', ...(x.gal && { gal: 1 }) }, r.set); put(l, 'packed');
  } },
  label: { no: () => '', go(o, x) { const l = o.lenses.find((y) => y.sn === x.sn); if (l) l.photo = x.photo; } },
  unscan: { no: (o) => need(o, 'confirmed'), go(o, x) { const l = at(o, x.sn, 'packed'); if (l) clear(l); } },
  count: { no: (o) => need(o, 'confirmed'), go(o, x) { const l = o.lenses[x.k]; if (!l) return; l.ok = x.on; l.lot = x.lot || ''; put(l, x.on ? 'packed' : 'slot'); } },
  bill: { no: (o, x) => need(o, 'confirmed') || (o.lenses.every(ready) ? billUsed(x.no, o) : CHANGED), go(o, x) {
    o.status = 'invoiced'; o.doc = { kind: docKind(o), no: x.no }; o.pack = x.pack; o.deliv = x.deliv || x.pack; if (o.type === 'commercial') o.inv = o.rep ? [] : [{ no: x.no, d: x.d || iso(now()) }];
    log(o, 'invoiced', 'office', [o.doc.kind + ' ' + x.no + (x.d && x.d !== iso(now()) ? ' of ' + day(x.d) : ''), list(o) && 'Serial ' + list(o), team(o)].filter(Boolean).join('. '));
  } },
  assign: { no: (o) => canAssign(o) ? '' : CHANGED, go(o, x) { o.pack = x.pack; o.deliv = x.deliv || x.pack; log(o, 'assigned', 'office', team(o)); } },
  wrong: { no: (o) => need(o, 'invoiced'), go(o, x) { log(o, 'wrong', 'delivery', 'Serial ' + (x.sn || 'not read') + ' does not belong to this order'); } },
  packed: { no: (o) => need(o, 'invoiced'), go(o) { o.status = 'packed'; o.lenses.forEach((l) => { l.since = now(); }); log(o, 'packed', 'delivery', boxes(o) + ' given to ' + o.deliv); } },
  dispatch: { no: (o) => need(o, 'invoiced', 'packed'), go(o, x) {
    const m = x.m; o.status = 'dispatched'; o.ship = { ...m, t: now() }; o.lenses.forEach((l) => put(l, 'transit'));
    log(o, 'dispatched', 'delivery', METHODS[m.method] + '. ' + (m.method === 'hand' ? 'Carried by ' + o.deliv : m.method === 'bus' ? m.bus + ', contact ' + m.contact + ', arrives ' + when(new Date(m.arrive)) : m.courier + ', POD ' + m.pod), m.photo);
  } },
  deliver: { no: (o) => need(o, 'dispatched'), go(o, x) {
    o.status = 'delivered'; log(o, 'delivered', o.ship.method === 'hand' ? 'delivery' : 'sales', 'Received by ' + x.by, x.photo);
    o.lenses.forEach((l) => { if (l.state === 'closed') return; if (l.kind === 'order' && !isCons(o)) { put(l, 'closed'); l.how = o.type === 'sample' ? 'sample given' : 'sold'; } else put(l, 'at'); }); tidy(o);
  } },
  inform: { no: (o) => o.lenses.some((l) => l.state === 'at' && l.kind === 'standby' && !l.informed) ? '' : CHANGED, go(o) { o.lenses.forEach((l) => { if (l.state === 'at' && l.kind === 'standby') { l.informed = true; l.since = now(); } }); log(o, 'informed', 'office', o.owner + ' to ask the hospital'); } },
  /* What the hospital says. used, back: serial numbers. as: how a used lens is billed. how: collect or sent. */
  reply: { no: (o, x) => [...x.used, ...x.back].every((sn) => at(o, sn, 'at')) ? '' : CHANGED, go(o, x) {
    const r = AS?.role || role() || 'sales', used = x.used.map((sn) => at(o, sn, 'at')), back = x.back.map((sn) => at(o, sn, 'at'));
    used.forEach((l) => { l.follow = ''; put(l, 'used'); l.as = x.as; l.srh = x.as === 'sample' ? x.srh : ''; l.price = x.as === 'sample' ? null : x.price ?? null; l.gst = l.price != null && !!x.gst; });
    back.forEach((l) => { l.follow = ''; if (x.how === 'collect') { put(l, 'collect'); l.collector = x.who; } else { put(l, 'returning'); l.ref = x.ref; } });
    if (used.length) log(o, 'used', r, serials(used) + '. To bill as ' + (x.as === 'sample' ? 'sample, ' + srhT(x.srh) : 'commercial'));
    if (back.length) log(o, x.how === 'collect' ? 'notused' : 'sentback', r, serials(back) + '. ' + (x.how === 'collect' ? x.who + ' to collect' : x.ref));
  } },
  later: { no: (o, x) => x.sn.every((sn) => at(o, sn, 'at')) ? '' : CHANGED, go(o, x) { const ls = x.sn.map((sn) => at(o, sn, 'at')); ls.forEach((l) => { l.follow = x.date; l.informed = true; l.since = now(); }); log(o, 'later', AS?.role || role() || 'sales', serials(ls) + '. Ask again on ' + day(x.date)); } },
  usedbill: { no: (o, x) => x.sn.every((sn) => at(o, sn, 'used')) ? billUsed(x.no, o) : CHANGED, go(o, x) {
    const ls = x.sn.map((sn) => at(o, sn, 'used')), sample = ls[0].as === 'sample', was = invs(o); if (!sample && !was.some((e) => e.no === x.no)) o.inv = [...was, { no: x.no, d: x.d || iso(now()), used: 1 }]; ls.forEach((l) => { put(l, 'closed'); l.how = sample ? 'sample given' : 'invoiced'; l.inv = x.no; });
    log(o, 'usedbill', 'office', (sample ? 'Sample invoice ' : 'Invoice ') + x.no + '. ' + serials(ls)); tidy(o);
  } },
  collect: { no: (o, x) => at(o, x.sn, 'collect') ? '' : 'This lens is already collected.', go(o, x) { put(at(o, x.sn, 'collect'), 'collected'); log(o, 'collected', 'delivery', 'Serial ' + x.sn); } },
  back: { no: (o, x) => at(o, x.sn, ...CAN) ? '' : CHANGED, go(o, x) { const l = at(o, x.sn, ...CAN); put(l, 'closed'); l.how = 'returned'; if (l.ret && (isSample(o, l) || o.rep)) l.ret.set = 'credit'; log(o, 'back', 'office', 'Serial ' + x.sn); if (o.lenses.every((y) => y.state === 'closed' || isOvd(y))) o.lenses.forEach((y) => { if (y.state === 'transit') { put(y, 'closed'); y.how = 'returned'; } }); tidy(o); } },

  /* Payment. The salesperson sends the proof, the office looks at it, and only then the invoice is paid. One payment (g) can cover invoices of several orders. */
  pay: { no: (o, x) => x.no.every((n) => payable(o).some((e) => e.no === n && !e.p)) ? '' : CHANGED, go(o, x) {
    o.inv = invs(o).map((e) => x.no.includes(e.no) ? { ...e, why: '', p: { g: x.g, ref: x.ref, photo: x.photo } } : e); log(o, 'pay', 'sales', x.no.join(', ') + '. Reference ' + x.ref, x.photo);
  } },
  payok: { no: (o, x) => [...x.yes, ...x.not].every((n) => payable(o).some((e) => e.no === n)) ? '' : CHANGED, go(o, x) {
    o.inv = invs(o).map((e) => x.yes.includes(e.no) ? { ...e, p: null, why: '', paid: 1 } : x.not.includes(e.no) ? { ...e, p: null, why: x.why } : e);
    if (x.yes.length) log(o, 'payok', 'office', x.yes.join(', ')); if (x.not.length) log(o, 'payno', 'office', x.not.join(', ')); tidy(o);
  } },
  letter: { no: (o) => letterOpen(o) ? '' : CHANGED, go(o, x) { o.letter = now(); log(o, 'letter', 'office', '', x.photo); tidy(o); } },
  allow: { no: (o) => need(o, 'ordered', 'hold') || (o.lock && !o.lock.ok ? '' : CHANGED), go(o, x) { o.lock = { ...o.lock, ok: 1 }; log(o, 'allowed', 'office', 'Only this one order. ' + x.why); } },

  /* A billed lens comes back. The salesperson asks, the office accepts, and the box scan proves that it is here. */
  retask: { no: (o, x) => ['delivered', 'closed'].includes(o.status) && x.sn.every((sn) => canReturn(o.lenses.find((l) => l.sn === sn) || {})) ? '' : CHANGED, go(o, x) {
    const ls = x.sn.map((sn) => at(o, sn, 'closed')); o.status = 'delivered'; ls.forEach((l) => { l.ret = { k: x.k, why: x.why, how: x.how, was: l.how, set: '' }; l.no = ''; put(l, 'rask'); });
    log(o, 'retask', 'sales', (x.k === 'damage' ? 'Damage: ' : '') + x.why + '. ' + serials(ls) + '. ' + WAYS[x.how], x.photo); if (x.photo2) log(o, 'retpic', 'sales', '', x.photo2);
  } },
  retok: { no: (o, x) => x.sn.every((sn) => at(o, sn, 'rask')) ? '' : CHANGED, go(o, x) {
    const ls = x.sn.map((sn) => at(o, sn, 'rask')); ls.forEach((l) => { l.ret.how = x.how; if (x.how === 'collect') { put(l, 'collect'); l.collector = x.who; } else put(l, x.how === 'self' ? 'returning' : 'rsend'); });
    log(o, 'retok', 'office', serials(ls) + '. ' + (x.how === 'collect' ? x.who + ' to collect' : x.how === 'self' ? o.owner + ' to bring it' : o.owner + ' to send it by courier'));
  } },
  retno: { no: (o, x) => x.sn.every((sn) => at(o, sn, 'rask')) ? '' : CHANGED, go(o, x) { const ls = x.sn.map((sn) => at(o, sn, 'rask')); ls.forEach((l) => { put(l, 'closed'); l.how = l.ret.was; delete l.ret; l.no = x.why; }); log(o, 'retno', 'office', x.why + '. ' + serials(ls)); tidy(o); } },
  retseen: { no: () => '', go(o) { o.lenses.forEach((l) => { delete l.no; }); } },
  retsent: { no: (o, x) => x.sn.every((sn) => at(o, sn, 'rsend')) ? '' : CHANGED, go(o, x) { const ls = x.sn.map((sn) => at(o, sn, 'rsend')); ls.forEach((l) => { put(l, 'returning'); l.ref = x.ref; }); log(o, 'retsent', 'sales', x.ref + '. ' + serials(ls), x.photo); } },
  credit: { no: (o, x) => x.sn.every((sn) => o.lenses.some((l) => l.sn === sn && toCredit(l))) ? '' : CHANGED, go(o, x) {
    const ls = x.sn.map((sn) => o.lenses.find((l) => l.sn === sn && toCredit(l))); ls.forEach((l) => { Object.assign(l.ret, { set: x.as, no: x.cn || '' }, x.as === 'replace' && { rep: 1 }); });
    log(o, 'credit', 'office', (x.as === 'replace' ? 'Replacement lens. The invoice stays' : 'Credit note ' + x.cn) + '. ' + serials(ls)); tidy(o);
  } },
  repl: { no: (o, x) => x.sn.every((sn) => o.lenses.some((l) => l.sn === sn && toReplace(l))) ? '' : CHANGED, go(o, x) { o.lenses.forEach((l) => { if (x.sn.includes(l.sn) && toReplace(l)) l.ret.rep = 2; }); log(o, 'repl', 'sales', 'As a new order, without payment'); tidy(o); } },
};
export const CAN = ['transit', 'at', 'collect', 'collected', 'returning', 'rsend'];   // a lens in one of these states can come back
const clear = (l) => { Object.assign(l, { sn: '', expiry: '', lot: '', gtin: '', eye: false, photo: '', gal: 0 }, l.oldCyl && { cyl: null, oldCyl: false }); put(l, 'slot'); };
export const boxes = (o) => { const n = o.lenses.reduce((a, l) => a + pieces(l), 0); return o.lenses.some(isOvd) ? plural(n, 'piece') : plural(n, 'box'); };
/* One invoice may cover two orders of the same hospital, but never two hospitals */
export const billUsed = (v, o) => {
  const same = (x) => !!x && x.toLowerCase() === v.toLowerCase(), hit = S.orders.find((x) => x.hospital !== o.hospital && (same(x.doc?.no) || x.lenses.some((l) => same(l.inv))));
  return hit ? 'This number is already used for ' + hit.hospital + ', ' + no(hit) + '.' : o.doc && same(o.doc.no) ? 'This is the challan number of this order. Enter the invoice number.' : '';
};
export const srhUsed = (o) => o.srh && S.orders.find((x) => x !== o && x.srh === o.srh && !['rejected', 'cancelled'].includes(x.status));
/* The same lens for the same hospital, ordered twice within two days: maybe a mistake */
export const twin = (o) => S.orders.find((x) => x !== o && x.hospital === o.hospital && x.type === o.type && !['rejected', 'cancelled'].includes(x.status) && x.events[0].t < o.events[0].t && o.events[0].t - x.events[0].t < 2 * DAY && x.lenses.some((a) => o.lenses.some((b) => a.kind === 'order' && b.kind === 'order' && !isOvd(a) && full(a) === full(b))));

let onStep = () => {};
export const watchStep = (f) => { onStep = f; };
const newId = () => crypto.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
/* Does one step. Returns why it was not possible, or ''. */
export function run(o, a, x = {}) {
  const why = STEP[a].no(o, x); if (why) return why;
  const act = { n: newId().slice(0, 8), a, x, t: now(), name: me(), role: role() };
  STEP[a].go(o, x); mark(o, act);
  if (OFFICE) {
    (S.q[o.uid] ||= { base: o.rev || 0, acts: [] }).acts.push(act); const up = (id, what) => { if (id?.startsWith('p:')) S.up.push({ id, uid: o.uid, what }); };
    up(x.photo || x.m?.photo, { label: 'Label ' + x.sn, deliver: 'Signed copy', pay: 'Payment', letter: 'Feedback letter', retask: 'Customer letter', retsent: 'Return slip' }[a] || (x.m?.method === 'bus' ? 'Bus slip' : 'POD')); up(x.photo2, 'Damaged lens');
    onStep();
  }
  return '';
}
const mark = (o, act) => { o.n = [...(o.n || []), act.n].slice(-40); };   // the last steps in this copy, so none is done twice
/* Repeats a step that was already done on an older copy of this order. Time and person stay as they were. */
export function repeat(o, act) {
  if (o.n?.includes(act.n)) return ''; T = act.t; AS = { name: act.name, role: act.role };
  try { const why = STEP[act.a].no(o, act.x); if (!why) { STEP[act.a].go(o, act.x); mark(o, act); } return why; } finally { T = AS = null; }
}
/* d: {type, srh, cust, isNew, note, gst: the prices are with GST, items: [{i, power, cyl, size, axis, qty, price, sb: number of standby lenses, sp, sc: their power and cylinder if not the same}]}
   The sample orders use standby: true, which is one standby of the first lens. */
export function create(d) {
  const o = {
    uid: OFFICE ? newId() : 'LT-' + String(S.seq++).padStart(4, '0'), id: '', rev: 0, type: d.type, srh: d.type === 'sample' ? d.srh : '', owner: AS ? AS.sales : me(),
    hospital: place(d.cust), ...(d.way && { way: d.way }), ...(d.due && { due: d.due }), ...(d.rep && { rep: d.rep }), ...(d.lock && { lock: d.lock }), cust: { code: d.cust.code || '', name: d.cust.name, city: d.cust.city || '' }, isNew: !!d.isNew, note: d.note || '', pack: '', deliv: '', status: 'ordered', lenses: [], events: [],
  };
  if (!OFFICE) o.id = o.uid;
  const one = (kind, i, power, cyl) => ({ kind, i: i.i, power: power ?? null, cyl: cyl || null, ...(i.size && { size: i.size }), ...(i.axis && { axis: i.axis }), state: 'slot' });
  d.items.forEach((i) => {
    const price = d.type === 'commercial' && i.price ? { price: i.price, gst: !!d.gst } : {};
    if (isOvd(i)) o.lenses.push({ ...one('order', i), n: i.qty, ...price }); else for (let n = 0; n < i.qty; n++) o.lenses.push({ ...one('order', i, i.power, i.cyl), ...price });
  });
  const main = d.items.find((i) => !isOvd(i));
  if (!isCons(o)) d.items.forEach((i) => {
    if (isOvd(i)) return; const first = d.standby && i === main;
    for (let n = i.sb ?? (first ? 1 : 0); n > 0; n--) o.lenses.push(one('standby', i, i.sp ?? (first ? d.standbyPower : null) ?? i.power, i.sc || (first && d.standbyCyl) || i.cyl));
  });
  log(o, 'ordered', 'sales', [o.rep && 'Replacement for ' + o.rep, o.lock && 'URGENT, customer is locked: ' + o.lock.why, o.srh && srhT(o.srh), wanted(o), d.note].filter(Boolean).join('. ')); S.orders.unshift(o);
  if (OFFICE) { S.q[o.uid] = { base: 0, acts: [{ n: 'new', a: '', t: now() }] }; onStep(); }
  return o;
}

/* ---------- Who must act now on a lens that is out, and is it late? late: 0 on time, 1 soon, 2 late ---------- */
export function duty(o, l) {
  const s = l.state, picker = l.collector || o.deliv, cons = isCons(o) && !l.ret;
  const [r, who, why] = s === 'rask' ? ['office', '', 'Check the return'] : s === 'rsend' ? ['sales', o.owner, 'Send it by courier'] : s === 'returning' && l.ret?.how === 'self' ? ['sales', o.owner, 'Bring it to the office'] : s === 'packed' ? (o.status === 'hold' ? o.hold.ask ? ['sales', o.owner, 'Decide about the standby'] : ['office', '', 'Waits for the standby'] : o.status === 'invoiced' ? ['delivery', o.pack, 'Pack it'] : o.status === 'packed' ? ['delivery', o.deliv, 'Dispatch it'] : ['office', '', 'Finish billing'])
    : s === 'transit' ? (o.ship.method === 'hand' ? ['delivery', o.deliv, 'Deliver it'] : ['sales', o.owner, 'Confirm delivery'])
    : s === 'at' ? (l.kind === 'standby' && !l.informed ? ['office', '', 'Inform ' + o.owner] : ['sales', o.owner, l.follow ? 'Ask again on ' + day(l.follow) : 'Ask: used or not?'])
    : s === 'used' ? ['office', '', 'Bill it as ' + (l.as || 'commercial')] : s === 'collect' ? ['delivery', picker, 'Collect from hospital'] : s === 'collected' ? ['delivery', picker, 'Hand over to office'] : ['sales', o.owner, 'Sent back, not received yet'];
  const d = days(l.since); let late = d >= LIMIT.manager ? 2 : d >= LIMIT.remind ? 1 : 0;
  if (l.follow) late = l.follow < iso(now()) ? 2 : l.follow === iso(now()) ? 1 : 0;
  if (dueLate(o)) late = 2;
  if (cons && o.ship) { const left = daysLeft(o); late = left < 0 ? 2 : left <= LIMIT.soon ? 1 : 0; }
  return { role: r, who, name: who || 'Office team', why, d, late, left: cons && o.ship ? leftText(o) : '' };
}
export const isOpen = (l) => l.state !== 'closed' && l.state !== 'slot';
export const openLenses = () => allLenses().filter((x) => isOpen(x.l)).map((x) => ({ ...x, u: duty(x.o, x.l) }));
export const DONE = ['closed', 'rejected', 'cancelled'];
/* Is the whole order late? It waits too long at one step, or one of its lenses is late. */
/* The salesperson may ask for a way (hand, bus, courier) and for a time. The time counts until the hospital has the order. */
const AHEAD = ['ordered', 'hold', 'confirmed', 'invoiced', 'packed', 'dispatched'], hour = (t) => new Date(t).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).replace(':00', '');
export const dueOn = (o) => !!o.due && AHEAD.includes(o.status);
export const dueLate = (o) => dueOn(o) && now() > o.due;
export const byDue = (a, b) => (dueOn(a) ? a.due : 9e15) - (dueOn(b) ? b.due : 9e15);
const dueText = (t) => { const d = iso(t); return (d === iso(now()) ? 'today' : d === iso(now() + DAY) ? 'tomorrow' : day(t)) + ', ' + hour(t); };
/* [text, colour] for the cards, or nothing */
export function wish(o) {
  const way = o.way && !o.ship && AHEAD.includes(o.status) ? METHODS[o.way].toLowerCase() : '';
  if (dueOn(o)) return [`Deliver before ${dueText(o.due)}${way && ', ' + way}`, dueLate(o) ? 'r' : o.due - now() < 3 * 36e5 ? 'a' : ''];
  return way ? ['Send ' + way, ''] : null;
}
/* The same with the full date, for the history and for WhatsApp */
export const wanted = (o) => [o.due && 'Deliver before ' + when(o.due), o.way && METHODS[o.way]].filter(Boolean).join(', ');
export const isLate = (o) => !DONE.includes(o.status) && (dueLate(o) || payWorst(o) < 0 || (letterOpen(o) && letterLeft(o) < 0) || (o.status === 'hold' ? o.hold.date < iso(now()) : o.lenses.some((l) => isOpen(l) && duty(o, l).late === 2) || (['ordered', 'confirmed', 'invoiced', 'packed', 'dispatched'].includes(o.status) && !consOut(o) && days(o.events.at(-1).t) >= LIMIT.manager)));
/* What is still missing when every lens is finished */
export const payText = (o) => { const e = payable(o).filter((x) => !x.p).sort((a, b) => payLeft(a) - payLeft(b))[0]; return e ? 'Payment by ' + day(payBy(e)) + ', ' + nLeft(payLeft(e)) : 'Office to check the payment'; };
export const letterText = (o) => 'Feedback letter by ' + day(letterBy(o)) + ', ' + nLeft(letterLeft(o));
export function owing(o) {
  return o.lenses.some(toCredit) ? 'Office to make the credit note' : o.lenses.some(toReplace) ? o.owner + ' to order the replacement' : payable(o).length ? payText(o) : letterOpen(o) ? letterText(o) : 'Nothing is open';
}
export const stepNo = (o) => { const i = STEPS.findIndex((s) => s[0] === (o.status === 'packed' ? 'invoiced' : o.status)); return i < 0 ? 0 : i; };
/* The one line that says what this order is waiting for */
export function waiting(o) {
  const open = o.lenses.filter(isOpen).length;
  return ({
    ordered: () => blocked(o) ? 'Office to allow this urgent order' : 'Office to confirm', hold: () => o.hold.ask ? o.owner + ' to decide: no standby in stock' : o.hold.reason + ', expected ' + day(o.hold.date), confirmed: () => 'Office to scan and bill',
    invoiced: () => o.pack + (o.pack === o.deliv ? ' to pack and dispatch' : ' to pack'), packed: () => o.deliv + ' to dispatch',
    dispatched: () => o.ship.method === 'hand' ? o.deliv + ' to deliver' : o.owner + ' to confirm delivery',
    delivered: () => settling(o) ? owing(o) : plural(open, 'lens') + ' still open' + (isCons(o) ? ', ' + leftText(o) : ''), closed: () => 'Nothing is open', rejected: () => o.reason, cancelled: () => 'Stopped by ' + o.events.at(-1).who,
  })[o.status]();
}

/* ---------- Sample data, made with the same rules ---------- */
export function seed() {
  const keep = S || {}, any = (l) => new Proxy(l, { get: (t, i) => t[+i % t.length] }), D1 = any(STAFF.sales), O1 = any(STAFF.office), V = any(STAFF.delivery);
  S = { ...EMPTY(), seq: 92, me: keep.me || null, staff: keep.staff || null, pins: keep.pins || {}, camOk: keep.camOk, zoom: keep.zoom };
  const base = Date.now(), H = 36e5; let t0;
  const on = (d, h, f) => { T = base - d * DAY + h * H; AS = t0; const r = f(); T = AS = null; return r; }, step = (o, d, h, a, x) => on(d, h, () => { AS = { ...t0, role: a === 'reply' || a === 'later' ? 'sales' : '' }; const why = STEP[a].no(o, x || {}); if (why) throw new Error(a + ': ' + why); STEP[a].go(o, x || {}); });
  let sn = 900010210;
  const exp = (new Date().getFullYear() + 3) + '/06';
  const mk = (d, h, s, off, type, hos, list1, standby, srh) => {
    t0 = { sales: D1[s], office: O1[off], delivery: '' }; const [, name, city] = DEMO_CUST[hos];
    return on(d, h, () => create({ type, srh, cust: { name, city }, items: list1.map(([i, power, qty = 1, cyl, price]) => ({ i, power, qty, cyl, price })), standby }));
  };
  const bill = (o, d, h, nr, p, v = p) => {
    step(o, d, h, 'confirm'); o.lenses.forEach((l, k) => { if (isOvd(l)) step(o, d, h + .6, 'count', { k, on: true, lot: 'BH26K014' }); else step(o, d, h + .6, 'fill', { p: { serial: String(sn += 7), power: l.power, expiry: exp, lot: '', gtin: sampleNo(l) } }); });
    step(o, d, h + .6, 'bill', { no: nr, pack: V[p], deliv: V[v] }); t0.delivery = V[p];
  };
  const hand = { m: { method: 'hand', photo: '' } }, cour = (pod) => ({ m: { method: 'courier', courier: 'Demo Courier', pod, link: '', photo: 'sample' } }), nurse = { by: 'OT nurse', photo: 'sample' };

  /* Older orders: one invoice over 70 days, one payment to check, one that is paid, and two samples that need a letter */
  let o = mk(76, 0, 0, 0, 'commercial', 5, [['ASHFY600', 21, 2]]); bill(o, 76, .5, 'INV-D/1804', 0); step(o, 76, 2, 'dispatch', hand); step(o, 76, 4, 'deliver', nurse);
  o = mk(64, 0, 1, 1, 'commercial', 3, [['PLHFD6', 22]]); bill(o, 64, .5, 'INV-D/1862', 1); step(o, 64, 2, 'dispatch', cour('DEMO550812')); step(o, 63, 0, 'deliver', { by: 'Pharmacy', photo: '' }); step(o, .4, 0, 'pay', { no: ['INV-D/1862'], g: 'demo1', ref: 'NEFT DEMO77120', photo: 'sample' });
  o = mk(45, 0, 0, 1, 'commercial', 1, [['ASHFY600', 22]]); bill(o, 45, .5, 'INV-D/1977', 2); step(o, 45, 2, 'dispatch', hand); step(o, 45, 4, 'deliver', nurse); step(o, 12, 0, 'pay', { no: ['INV-D/1977'], g: 'demo2', ref: 'CHEQUE DEMO00451', photo: 'sample' }); step(o, 11, 0, 'payok', { yes: ['INV-D/1977'], not: [] });
  o = mk(34, 0, 4, 0, 'sample', 2, [['PLHFD6', 21]], false, 'SRH-DEMO-021'); bill(o, 34, .5, 'INV-D/2040', 0); step(o, 34, 2, 'dispatch', cour('DEMO551020')); step(o, 33, 0, 'deliver', { by: 'Pharmacy', photo: '' });
  o = mk(24, 0, 0, 2, 'sample', 1, [['DIHFY600', 20.5]], false, 'SRH-DEMO-030'); bill(o, 24, .5, 'INV-D/2099', 1); step(o, 24, 2, 'dispatch', hand); step(o, 24, 4, 'deliver', nurse);
  o = mk(12, 0, 4, 2, 'consignment', 3, [['PLHFD6', 21], ['HFYD', 22, 2, 1.5], ['ASHFY600', 23, 2]]);
  bill(o, 12, .5, 'DC-D/0311', 1); step(o, 12, 3, 'dispatch', cour('DEMO551201')); step(o, 11, 0, 'deliver', { by: 'Store in-charge', photo: '' });
  step(o, 7, 0, 'reply', { used: [o.lenses[0].sn], back: [], as: 'commercial', price: null }); step(o, 6.5, 0, 'usedbill', { sn: [o.lenses[0].sn], no: 'INV-D/2204' });
  step(o, 5, 0, 'reply', { used: [], back: [o.lenses[3].sn], how: 'sent', ref: 'Demo Courier, POD DEMO551377' }); step(o, 3, 0, 'back', { sn: o.lenses[3].sn });
  step(o, 1.3, 0, 'reply', { used: [o.lenses[1].sn], back: [], as: 'sample', srh: 'SRH-DEMO-039' });
  o = mk(9, 0, 3, 1, 'commercial', 0, [['PLHFD6', 22.5]], true); bill(o, 9, .4, 'INV-D/2198', 0); step(o, 9, 2, 'dispatch', hand); step(o, 9, 4, 'deliver', nurse);
  step(o, 8, 1, 'inform'); step(o, 8, 3, 'reply', { used: [], back: [o.lenses[1].sn], how: 'collect', who: V[0] }); step(o, 7, 0, 'collect', { sn: o.lenses[1].sn }); step(o, 7, 3, 'back', { sn: o.lenses[1].sn });
  o = mk(6, 0, 1, 1, 'commercial', 2, [['HFY', 23, 1, 2.25]], true); bill(o, 6, .5, 'INV-D/2210', 1); step(o, 6, 3, 'dispatch', cour('DEMO551340')); step(o, 5, 0, 'deliver', { by: 'Pharmacy', photo: '' }); step(o, 4, 0, 'inform');
  o = mk(4, 0, 0, 2, 'commercial', 1, [['ASHFY600', 20.5]], true); bill(o, 4, .5, 'INV-D/2216', 2); step(o, 4, 2, 'dispatch', hand); step(o, 4, 4, 'deliver', nurse); step(o, 3, 0, 'inform'); step(o, 1.2, 0, 'reply', { used: [], back: [o.lenses[1].sn], how: 'collect', who: V[2] });
  o = mk(3, 0, 1, 0, 'consignment', 2, [['DIHFY600', 21.5], ['DIHFY600', 22]]); bill(o, 3, .3, 'DC-D/0318', 0); step(o, 3, 2, 'dispatch', cour('DEMO551388')); step(o, 2, 1, 'deliver', { by: 'Store in-charge', photo: '' });
  o = mk(2.3, 0, 2, 0, 'commercial', 0, [['MFA6', 21.5]], true); bill(o, 2.3, .3, 'INV-D/2225', 0); step(o, 2.2, 1, 'dispatch', hand); step(o, 2, 1, 'deliver', nurse);
  o = mk(1.4, 0, 3, 0, 'sample', 4, [['LMF20E', 22]], false, 'SRH-DEMO-041'); step(o, 1.4, 1, 'reject', { reason: 'Customer not in list', rem: 'Send customer details first' });
  o = mk(1.3, 0, 0, 1, 'commercial', 3, [['PLHFD6', 24]]); bill(o, 1.3, .5, 'INV-D/2231', 1); step(o, 1.1, 0, 'dispatch', cour('DEMO551402'));
  o = mk(.3, 0, 1, 1, 'commercial', 0, [['HFYD', 22, 1, 1.5]], true); bill(o, .3, .5, 'INV-D/2236', 0, 1);
  o = mk(.25, 0, 3, 2, 'commercial', 1, [['ASHFY600', 21, 2], ['BH14', null, 10]], true); bill(o, .25, .4, 'INV-D/2239', 1, 2); step(o, .22, .9, 'packed');
  o = mk(.2, 0, 2, 0, 'commercial', 1, [['HSAS600', 20], ['HSAS600', 22.5]]); step(o, .2, .5, 'confirm');
  o = mk(.15, 0, 4, 1, 'sample', 0, [['3FLA6T', 21.5, 1, 2.25]], false, 'SRH-DEMO-044'); step(o, .15, .5, 'hold', { reason: HOLD[0], date: iso(base + 2 * DAY) });
  mk(.02, 0, 1, 1, 'commercial', 2, [['PLHFD6', 23, 1, null, 7600]], true);
  saved = ''; save();
}
/* Orders saved by the first demo versions: add the new fields and swap the old sample names */
function upgrade() {
  if (S.v >= 5) return;
  const pick = (r, i) => (S.staff || FIRST_STAFF)[r][i] || (S.staff || FIRST_STAFF)[r][0], A = pick('sales', 1), C = pick('delivery', 0), swap = { Ravi: A, Selvam: pick('office', 1), Murugan: C }, first = S.v < 3 || !S.v;
  S.orders.forEach((o) => {
    if (first) {
      o.owner ??= A; o.srh ??= ''; const out = !['ordered', 'confirmed', 'hold', 'rejected', 'cancelled'].includes(o.status); o.pack ??= out ? C : ''; o.deliv ??= o.pack;
      o.events.forEach((e) => { e.who = swap[e.who] || e.who; e.note = String(e.note || '').replace(/\b(Ravi|Selvam|Murugan)\b/g, (m) => swap[m]); });
    }
    o.uid = o.id; o.rev = 0; const cut = o.hospital.lastIndexOf(', '); o.cust = { code: '', name: cut > 0 ? o.hospital.slice(0, cut) : o.hospital, city: cut > 0 ? o.hospital.slice(cut + 2) : '' };
    o.lenses.forEach((l) => { l.i = oldId(l.model); if (l.state === 'used') l.as ??= 'commercial'; });
    if (o.ship) o.ship.t ??= o.events.find((e) => e.k === 'dispatched')?.t || o.events[0].t;
  });
  S = { ...EMPTY(), ...S, v: 5, pins: S.pins || {}, filter: 'run', tab: 'todo', draft: null, q: {}, up: [] }; if (first) S.me = null; save();
}

/* ---------- Staff names of the demo: they live only on this phone. A changed name is changed in every saved order too. ---------- */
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
  const busy = gone.find((n) => S.orders.some((o) => !DONE.includes(o.status) && (o.owner === n || o.pack === n || o.deliv === n || o.lenses.some((l) => l.collector === n))));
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
