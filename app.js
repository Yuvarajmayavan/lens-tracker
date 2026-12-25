{
'use strict';
/* ---------- Setup lists: change these for the real office ---------- */
const FIRST_STAFF = { sales: ['Sales 1', 'Sales 2', 'Sales 3', 'Sales 4', 'Sales 5'], office: ['Office 1', 'Office 2', 'Office 3'], delivery: ['Delivery 1', 'Delivery 2', 'Delivery 3'] };
let STAFF = FIRST_STAFF;                                            // names set on this phone replace these
const FIRST_PIN = '1234';                                          // everyone starts with this, then changes it
const ROLE = { sales: 'Sales', office: 'Office', delivery: 'Delivery' };
const HOSPITALS = [['Demo Eye Hospital, Chennai', 'local'], ['Sample Eye Care, Tambaram', 'local'], ['Test Eye Centre, Pondicherry', 'out'], ['Trial Vision Hospital, Trichy', 'out'], ['Model Eye Clinic, Salem', 'out']];
const MODELS = ['Eyecryl SERT', 'Eyecryl Plus', 'Eyecryl Toric', 'Eyecryl ACTV', 'Optiflex Xtense Plus'];
const TYPES = { commercial: 'Commercial', sample: 'Sample', consignment: 'Consignment' };
const HOLD = ['Lens not available', 'Standby lens not available', 'Waiting for stock transfer', 'Waiting for approval', 'Other'];
const REJECT = ['Customer not in list', 'Lens not available, no date', 'Wrong power or model', 'SRH number not valid', 'Payment pending', 'Duplicate order', 'Other'];
const METHODS = { hand: 'By hand', bus: 'By bus', courier: 'By courier' };
const LIMIT = { remind: 1, manager: 3, consignment: 30 };           // days
const STEPS = [['ordered', 'Ordered'], ['confirmed', 'Confirmed'], ['invoiced', 'Invoiced'], ['dispatched', 'Packed and dispatched'], ['delivered', 'Delivered'], ['closed', 'Closed']];
const EV = { ...Object.fromEntries(STEPS), packed: 'Packed and handed over', assigned: 'Delivery person changed', hold: 'On hold', rejected: 'Rejected', cancelled: 'Cancelled', wrong: 'Wrong lens stopped', informed: 'Salesperson informed', used: 'Lens used', notused: 'Not used', later: 'Not ready yet', sentback: 'Sent back by hospital', collected: 'Collected from hospital', usedbill: 'Used lens invoiced', back: 'Lens back in office' };

/* ---------- Helpers ---------- */
const $ = (i) => document.getElementById(i), DAY = 864e5, KEY = 'lenstrack-demo-1';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pw = (v) => IOLParser.fmtPower(v);
let S, T = null, AS = null;                                        // T and AS: time and people while sample data is made
const now = () => T ?? Date.now() + S.skew;
const me = () => S.me?.name || '', role = () => S.me?.role || '';
const when = (t) => new Date(t).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
const day = (s) => new Date(s + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const iso = (t) => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const days = (t) => Math.floor((now() - t) / DAY);
const nDays = (n) => n < 1 ? 'today' : n === 1 ? '1 day' : n + ' days';
const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : /[sx]$/.test(w) ? 'es' : 's');
const ini = (n) => /\d+$/.exec(n)?.[0] || n[0];
const srhT = (o) => /^SRH/.test(o.srh) ? o.srh : 'SRH ' + o.srh;
const find = (id) => S.orders.find((o) => o.id === id);
const allLenses = () => S.orders.flatMap((o) => o.lenses.map((l) => ({ o, l })));
const ev = (o, k, r, note, photo) => o.events.push({ k, role: r, who: AS ? AS[r] : me(), t: now(), note: note || '', photo: photo || '' });
const put = (l, state) => { l.state = state; l.since = now(); };

let full = '';
const banner = () => { $('full').hidden = !full; $('full').textContent = full; };
const save = () => {
  try { localStorage.setItem(KEY, JSON.stringify(S)); if (full.startsWith('Orders')) full = ''; }
  catch (e) { full = 'Orders are not being saved. This phone has no space left for the app, or the browser blocks saving. Do not close this page. Free some space, then try again.'; }
  banner();
};

/* ---------- Photo store: big photos live in the phone's IndexedDB, orders keep only the photo id ---------- */
const PHOTO = { side: 1600, quality: .75 };
let dbP = null; const urls = new Map();
const idb = () => dbP ||= new Promise((ok, no) => { const q = indexedDB.open('lenstrack-photos', 1); q.onupgradeneeded = () => q.result.createObjectStore('p'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); q.onblocked = () => no(new Error('blocked')); }).catch((e) => { dbP = null; throw e; });
const tx = async (mode, f) => { const d = await idb(); return new Promise((ok, no) => { const t = d.transaction('p', mode), q = f(t.objectStore('p')); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error || new Error('not saved')); }); };
const resize = (src, w, h, max) => { const k = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); return c; };
/* Saves one picture and returns its id. Throws if there is no space, so the person is always told. */
async function keepPhoto(canvas) {
  const blob = await new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', PHOTO.quality)); if (!blob) throw new Error('no picture');
  const id = 'p:' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
  try { await tx('readwrite', (o) => o.put(blob, id)); }
  catch (e) { if (e?.name === 'QuotaExceededError') { full = 'Photo not saved. The storage on this phone is full.'; banner(); } throw e; }
  if (full.startsWith('Photo')) { full = ''; banner(); }
  navigator.storage?.persist?.().catch(() => {}); usage(); return id;
}
async function photoUrl(ref) {
  if (ref.startsWith('data:image/')) return ref;                    // photos saved by the first demo version
  if (urls.has(ref)) return urls.get(ref);
  const b = ref === 'sample' ? await new Promise((ok) => samplePhoto().toBlob(ok, 'image/jpeg', .85)) : await tx('readonly', (o) => o.get(ref));
  if (!b) return ''; const u = URL.createObjectURL(b); urls.set(ref, u); return u;
}
const thumb = (ref, name) => ref ? `<button type="button" class="phb" data-a="photo" data-id="${esc(ref)}" data-name="${esc(name)}" aria-label="Open photo ${esc(name)}"><img class="ph" alt="" data-ref="${esc(ref)}"></button>` : '';
const fillPhotos = (root) => root.querySelectorAll('img[data-ref]').forEach(async (i) => { let u = ''; try { u = await photoUrl(i.dataset.ref); } catch (e) { /* shown as missing below */ } if (u) i.src = u; else i.closest('button').outerHTML = '<span class="sm mut">Photo is no longer on this phone</span>'; });
const refs = () => { const s = new Set(); S.orders.forEach((o) => { o.events.forEach((e) => s.add(e.photo)); o.lenses.forEach((l) => s.add(l.photo)); }); return s; };
/* Removes pictures that belong to no order, such as from a form that was closed. Waits a day so an open form is safe. */
async function tidyPhotos(all) { try { const keep = all ? new Set() : refs(), ids = await tx('readonly', (o) => o.getAllKeys()), old = ids.filter((i) => !keep.has(i) && (all || Date.now() - +i.slice(2).split('-')[0] > DAY)); if (old.length) await tx('readwrite', (o) => { old.forEach((i) => o.delete(i)); }); } catch (e) { /* no photo store here */ } usage(); }
const size = (b) => b >= 1e9 ? (b / 1e9).toFixed(b < 1e10 ? 1 : 0) + ' GB' : b >= 1e6 ? (b / 1e6).toFixed(1) + ' MB' : Math.max(b ? 1 : 0, Math.round(b / 1e3)) + ' KB';
async function usage() {
  let n = 0, used = 0, quota = 0;
  try { const b = await tx('readonly', (o) => o.getAll()); n = b.length; used = b.reduce((a, x) => a + x.size, 0); } catch (e) { $('space').textContent = 'Photo storage is not available in this browser.'; return; }
  try { const e = await navigator.storage.estimate(); quota = Math.max(0, e.quota - e.usage); } catch (e) { /* the browser does not tell */ }
  $('space').textContent = plural(n, 'photo') + ' saved on this phone, ' + size(used) + ' used.' + (quota ? ' The browser allows about ' + size(quota) + ' more, if the phone has free space.' : '');
}
const stamp = (o, k, t) => o.id + '_' + k + '_' + new Date(t).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ /g, '-');
const PNAME = { invoiced: 'Label', delivered: 'Signed-copy' };

/* ---------- Rules: every change to an order goes through here ---------- */
const act = {
  create(d) {
    const o = { id: 'LT-' + String(S.seq++).padStart(4, '0'), type: d.type, srh: d.type === 'sample' ? d.srh : '', owner: AS ? AS.sales : me(), hospital: d.hospital, area: d.area, isNew: !!d.isNew, note: d.note || '', pack: '', deliv: '', status: 'ordered', lenses: [], events: [] };
    d.items.forEach((i) => { for (let n = 0; n < i.qty; n++) o.lenses.push({ kind: 'order', model: i.model, power: i.power, state: 'slot' }); });
    if (d.standby && d.type !== 'consignment') o.lenses.push({ kind: 'standby', model: d.items[0].model, power: d.standbyPower ?? d.items[0].power, state: 'slot' });
    ev(o, 'ordered', 'sales', [o.srh && srhT(o), d.note].filter(Boolean).join('. ')); S.orders.unshift(o); return o;
  },
  confirm(o) { o.status = 'confirmed'; o.hold = null; ev(o, 'confirmed', 'office'); },
  hold(o, reason, date, rem) { o.status = 'hold'; o.hold = { reason, date }; ev(o, 'hold', 'office', reason + ', expected ' + day(date) + (rem ? '. ' + rem : '')); },
  reject(o, reason, rem) { o.status = 'rejected'; o.reason = reason; o.seen = false; ev(o, 'rejected', 'office', reason + (rem ? '. ' + rem : '')); },
  cancel(o) { o.status = 'cancelled'; o.lenses.forEach((l) => { l.sn = ''; put(l, 'slot'); }); ev(o, 'cancelled', 'sales'); },
  /* Returns {ok, text, warn}. Puts a scanned box in the right place of the order. */
  fill(o, p) {
    if (!p.serial) return { text: 'No serial number found. Scan the square code on the box.' };
    const dup = allLenses().find((x) => x.l.sn === p.serial && !(x.l.state === 'closed' && x.l.how === 'returned'));
    if (dup && dup.o === o) return { ok: true, warn: true, text: 'This box is already scanned. Take the next box.' };
    if (dup) return { text: 'Serial ' + p.serial + ' is already in ' + dup.o.id + ', ' + dup.o.hospital + '.' };
    if (IOLParser.expiryStatus(p.expiry, new Date(now())) === 'expired') return { text: 'This lens expired in ' + p.expiry + '. Do not send it.' };
    const free = o.lenses.filter((l) => !l.sn);
    if (!free.length) return { text: 'All lenses for this order are already scanned.' };
    const l = p.power == null ? free[0] : free.find((x) => x.power === p.power);
    if (!l) return { text: 'Wrong power. This box is ' + pw(p.power) + '. Still needed: ' + [...new Set(free.map((x) => pw(x.power)))].join(', ') + '.' };
    Object.assign(l, { sn: p.serial, expiry: p.expiry, lot: p.lot, photo: '' }); put(l, 'packed');
    return { ok: true, lens: l, warn: p.power == null, text: 'Serial ' + p.serial + ' saved as ' + (l.kind === 'standby' ? 'STANDBY. Mark this box as standby.' : 'order lens.') + (p.power == null ? ' Power was not read. Check that the box says ' + pw(l.power) + '.' : '') };
  },
  docUsed: (no) => S.orders.some((o) => (o.doc && o.doc.no.toLowerCase() === no.toLowerCase()) || o.lenses.some((l) => l.inv && l.inv.toLowerCase() === no.toLowerCase())),
  srhUsed: (o) => o.srh && S.orders.find((x) => x !== o && x.srh === o.srh && !['rejected', 'cancelled'].includes(x.status)),
  bill(o, kind, no, pack, deliv) {
    o.status = 'invoiced'; o.doc = { kind, no }; o.pack = pack; o.deliv = deliv || pack;
    ev(o, 'invoiced', 'office', kind + ' ' + no + '. Serial ' + o.lenses.map((l) => l.sn + (l.kind === 'standby' ? ' (standby)' : '')).join(', ') + '. ' + act.team(o));
  },
  team: (o) => o.pack === o.deliv ? 'Packing and delivery by ' + o.pack : 'Packing by ' + o.pack + ', delivery by ' + o.deliv,
  assign(o, pack, deliv) { o.pack = pack; o.deliv = deliv || pack; ev(o, 'assigned', 'office', act.team(o)); },
  packed(o) { o.status = 'packed'; o.lenses.forEach((l) => { l.since = now(); }); ev(o, 'packed', 'delivery', plural(o.lenses.length, 'box') + ' given to ' + o.deliv); },
  dispatch(o, m) {
    o.status = 'dispatched'; o.ship = m; o.lenses.forEach((l) => put(l, 'transit'));
    const d = m.method === 'hand' ? 'Carried by ' + o.deliv : m.method === 'bus' ? m.bus + ', contact ' + m.contact + ', arrives ' + when(new Date(m.arrive)) : m.courier + ', POD ' + m.pod;
    ev(o, 'dispatched', 'delivery', METHODS[m.method] + '. ' + d, m.photo);
  },
  deliver(o, by, photo) {
    o.status = 'delivered'; ev(o, 'delivered', o.ship.method === 'hand' ? 'delivery' : 'sales', 'Received by ' + by, photo);
    o.lenses.forEach((l) => { if (l.kind === 'order' && o.type !== 'consignment') { put(l, 'closed'); l.how = o.type === 'sample' ? 'sample given' : 'sold'; } else put(l, 'at'); });
    act.tidy(o);
  },
  inform(o) { o.lenses.forEach((l) => { if (l.state === 'at' && l.kind === 'standby') { l.informed = true; l.since = now(); } }); ev(o, 'informed', 'office', o.owner + ' to ask the hospital'); },
  reply(o, ls, kind, x) {
    const sn = 'Serial ' + ls.map((l) => l.sn).join(', ');
    ls.forEach((l) => { l.follow = ''; if (kind === 'used') put(l, 'used'); if (kind === 'collect') { put(l, 'collect'); l.collector = x; } if (kind === 'sent') { put(l, 'returning'); l.ref = x; } if (kind === 'later') { l.follow = x; l.informed = true; l.since = now(); } });
    ev(o, { used: 'used', collect: 'notused', sent: 'sentback', later: 'later' }[kind], 'sales', sn + (kind === 'collect' ? '. ' + x + ' to collect' : kind === 'sent' ? '. ' + x : kind === 'later' ? '. Follow up on ' + day(x) : ''));
  },
  invoiceUsed(o, ls, no) { ls.forEach((l) => { put(l, 'closed'); l.how = 'invoiced'; l.inv = no; }); ev(o, 'usedbill', 'office', 'Invoice ' + no + '. Serial ' + ls.map((l) => l.sn).join(', ')); act.tidy(o); },
  collect(o, l) { put(l, 'collected'); ev(o, 'collected', 'delivery', 'Serial ' + l.sn); },
  back(o, l) { put(l, 'closed'); l.how = 'returned'; ev(o, 'back', 'office', 'Serial ' + l.sn); act.tidy(o); },
  tidy(o) { if (o.status === 'delivered' && o.lenses.every((l) => l.state === 'closed')) { o.status = 'closed'; o.events.push({ k: 'closed', t: now() + 1, who: '', note: 'Every lens is invoiced, given or returned' }); } }
};

/* Who must act now on a lens that is out, and is it late? */
function duty(o, l) {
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
const isOpen = (l) => l.sn && l.state !== 'closed' && l.state !== 'slot';
const openLenses = () => allLenses().filter((x) => isOpen(x.l)).map((x) => ({ ...x, u: duty(x.o, x.l) }));

/* ---------- Sample data, made with the same rules ---------- */
function seed() {
  const keep = S || {}, any = (l) => new Proxy(l, { get: (t, i) => t[+i % t.length] }), D1 = any(STAFF.sales), O1 = any(STAFF.office), V = any(STAFF.delivery);
  S = { v: 3, orders: [], seq: 97, me: keep.me || null, staff: keep.staff || null, pins: keep.pins || {}, camOk: keep.camOk, zoom: keep.zoom, tab: 'todo', skew: 0, group: 'person', filter: 'mine' };
  const base = Date.now(), H = 36e5; let team;
  const at = (d, h, f) => { T = base - d * DAY + h * H; AS = team; const r = f(); T = AS = null; return r; };
  let sn = 900010210;
  const exp = (new Date().getFullYear() + 3) + '/06';
  const box = (o) => o.lenses.forEach((l) => act.fill(o, { serial: String(sn += 7), power: l.power, expiry: exp, lot: '' }));
  const mk = (d, h, s, off, type, hos, items, standby, srh) => { team = { sales: D1[s], office: O1[off], delivery: '' }; return at(d, h, () => act.create({ type, srh, hospital: HOSPITALS[hos][0], area: HOSPITALS[hos][1], items: items.map(([model, power, qty = 1]) => ({ model: MODELS[model], power, qty })), standby })); };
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
  o = mk(.15, 0, 4, 1, 'sample', 0, [[2, 21.5]], false, 'SRH-DEMO-044'); at(.15, .5, () => act.hold(o, HOLD[0], iso(base + 2 * DAY)));
  mk(.02, 0, 1, 1, 'commercial', 2, [[0, 23]], true);
  save();
}
/* Orders saved by the first demo versions: add the new fields and swap the old sample names */
function upgrade() {
  if (S.v >= 3) return; const at = (r, i) => STAFF[r][i] || STAFF[r][0], A = at('sales', 1), C = at('delivery', 0), swap = { Ravi: A, Selvam: at('office', 1), Murugan: C };
  S.orders.forEach((o) => { o.owner ??= A; o.srh ??= ''; const out = !['ordered', 'confirmed', 'hold', 'rejected', 'cancelled'].includes(o.status); o.pack ??= out ? C : ''; o.deliv ??= o.pack; o.events.forEach((e) => { e.who = swap[e.who] || e.who; e.note = String(e.note || '').replace(/\b(Ravi|Selvam|Murugan)\b/g, (m) => swap[m]); }); });
  Object.assign(S, { v: 3, me: null, pins: S.pins || {}, filter: 'mine', tab: 'todo', draft: null });
}

/* ---------- Views ---------- */
const groupLens = (ls) => { const m = new Map(); ls.forEach((l) => { const k = l.model + '|' + l.power + '|' + l.kind, g = m.get(k) || { ...l, n: 0 }; g.n++; m.set(k, g); }); return [...m.values()]; };
const items = (ls) => groupLens(ls).map((g) => g.n + ' × ' + g.model + ' ' + pw(g.power) + (g.kind === 'standby' ? ' standby' : '')).join('\n');
const lensRow = (l, n) => `<span class="lr"><b class="pw">${pw(l.power)}</b><span>${esc(l.model)}${n > 1 ? ` <b>× ${n}</b>` : ''}</span>${l.kind === 'standby' ? '<span class="tag y">Standby</span>' : ''}</span>`;
const itemsH = (ls) => `<span class="lrs">${groupLens(ls).map((g) => lensRow(g, g.n)).join('')}</span>`;
const statusTag = (o) => { const n = { hold: ['On hold', 'a'], rejected: ['Rejected', 'r'], cancelled: ['Cancelled', 'r'], closed: ['Closed', 'g'], dispatched: ['Dispatched', 'i'], packed: ['Packed', 'i'] }[o.status] || [EV[o.status], 'i']; return `<span class="tag ${n[1]}">${n[0]}</span>`; };
const btn = (a, t, id, c = '') => `<button class="b ${c}" data-a="${a}" data-id="${esc(id)}">${t}</button>`;
const more = (o) => `<button class="lnk" data-a="open" data-id="${o.id}">Timeline</button>`;
const card = (o, extra, acts) => `<article class="card"><div class="row sp top"><h3>${esc(o.hospital)}</h3><span class="tag">${TYPES[o.type]}</span></div>${itemsH(o.lenses)}<p class="sm mut">${o.id} by ${esc(o.owner)}, ${when(o.events[0].t)}${o.type === 'sample' ? `<br><b>${o.srh ? esc(srhT(o)) : 'SRH number missing'}</b>` : ''}</p>${extra ? `<p class="sm ex">${extra}</p>` : ''}<div class="acts">${acts}${more(o)}</div></article>`;
const lateTag = (u) => u.late === 2 ? `<span class="tag r">Late, ${nDays(u.d)}</span>` : u.late ? `<span class="tag a">${nDays(u.d)}</span>` : `<span class="tag">${u.d ? nDays(u.d) : 'Today'}</span>`;
const lensCard = (x, acts) => `<article class="card"><div class="row sp top"><h3>${esc(x.o.hospital)}</h3>${lateTag(x.u)}</div><span class="lrs">${lensRow(x.l, 1)}</span><p class="sm mut">Serial ${esc(x.l.sn)}, ${x.o.id} by ${esc(x.o.owner)}</p><div class="acts">${acts}${more(x.o)}</div></article>`;
const group = (title, html) => html.length ? [`<section><h2>${title}</h2>${html.join('')}</section>`, html.length] : ['', 0];

function todo(r, n) {
  const by = (s) => S.orders.filter((o) => o.status === s).reverse(), op = openLenses().sort((a, b) => a.l.since - b.l.since), g = [], w = [];
  let wt = 'On hold';
  if (r === 'sales') {
    const mine = (o) => o.owner === n;
    g.push(group('Rejected by office', by('rejected').filter((o) => mine(o) && !o.seen).map((o) => card(o, `<span class="tag r">Reason</span> ${esc(o.events.at(-1).note)}`, btn('again', 'Correct and order again', o.id, 'p') + btn('seen', 'OK', o.id)))));
    g.push(group('Did it reach the hospital?', by('dispatched').filter((o) => mine(o) && o.ship.method !== 'hand').map((o) => card(o, METHODS[o.ship.method] + '. ' + esc(o.ship.pod ? 'POD ' + o.ship.pod : o.ship.bus), btn('deliver', 'Mark delivered', o.id, 'p')))));
    g.push(group('Standby lens: used or not?', op.filter((x) => mine(x.o) && x.l.state === 'at' && x.l.kind === 'standby' && x.l.informed && (!x.l.follow || x.l.follow <= iso(now()))).map((x) => lensCard(x, btn('reply', 'Reply', x.o.id, 'p')))));
    w.push(...by('hold').filter(mine).map((o) => card(o, `<span class="tag a">On hold</span> ${esc(o.hold.reason)}, expected ${day(o.hold.date)}`, btn('cancel', 'Cancel order', o.id, 'd'))));
  }
  if (r === 'office') {
    g.push(group('New orders to check', by('ordered').map((o) => { const u = act.srhUsed(o); return card(o, [o.isNew && '<span class="tag a">New customer</span>', u && `<span class="tag r">SRH also in ${u.id}</span>`, esc(o.note)].filter(Boolean).join(' '), btn('confirm', 'Confirm', o.id, 'p') + btn('hold', 'Hold', o.id) + btn('reject', 'Reject', o.id, 'd')); })));
    g.push(group('Scan and bill', by('confirmed').map((o) => card(o, o.lenses.filter((l) => l.sn).length + ' of ' + o.lenses.length + ' scanned', btn('bill', 'Scan and bill', o.id, 'p')))));
    const used = op.filter((x) => x.l.state === 'used');
    g.push(group('Used lenses to invoice', [...new Set(used.map((x) => x.o))].map((o) => card(o, 'Used: serial ' + used.filter((x) => x.o === o).map((x) => esc(x.l.sn)).join(', '), btn('usedbill', 'Add invoice number', o.id, 'p')))));
    g.push(group('Tell the salesperson about standby', op.filter((x) => x.u.role === 'office' && x.l.state === 'at' && x.u.d >= LIMIT.remind).map((x) => lensCard(x, btn('inform', 'Inform ' + esc(x.o.owner), x.o.id, 'p')))));
    w.push(...by('hold').map((o) => card(o, `<span class="tag a">On hold</span> ${esc(o.hold.reason)}, expected ${day(o.hold.date)}`, btn('confirm', 'Stock is ready, confirm', o.id, 'p') + btn('reject', 'Reject', o.id, 'd'))));
  }
  if (r === 'delivery') {
    const bills = by('invoiced').filter((o) => o.pack === n), one = (o) => o.deliv === n;
    g.push(group('Check, pack and dispatch', bills.map((o) => card(o, esc(o.doc.kind + ' ' + o.doc.no) + (one(o) ? '' : `<br>After packing, give to <b>${esc(o.deliv)}</b>`), btn('dispatch', one(o) ? 'Scan and dispatch' : 'Scan and pack', o.id, 'p')))));
    g.push(group('Packed and ready for you', by('packed').filter(one).map((o) => card(o, 'Packed by ' + esc(o.pack), btn('dispatch', 'Take and dispatch', o.id, 'p')))));
    g.push(group('Deliver by hand', by('dispatched').filter((o) => one(o) && o.ship.method === 'hand').map((o) => card(o, '', btn('deliver', 'Mark delivered', o.id, 'p')))));
    g.push(group('Collect from hospital', op.filter((x) => x.l.state === 'collect' && x.u.who === n).map((x) => lensCard(x, btn('collect', 'Scan to collect', x.o.id + '/' + x.l.sn, 'p')))));
    wt = 'Coming to you, or with you for the office';
    w.push(...by('invoiced').filter((o) => one(o) && o.pack !== n).map((o) => card(o, esc(o.pack) + ' is packing this now', '')), ...op.filter((x) => x.l.state === 'collected' && x.u.who === n).map((x) => lensCard(x, '<span class="tag a">Give this to the office</span>')));
  }
  return { html: g.map((x) => x[0]).join(''), n: g.reduce((a, x) => a + x[1], 0), wait: w, wt };
}

function vTodo() {
  const t = todo(role(), me()); let h = '';
  if (role() === 'sales') h += `<section><button class="b p w big" data-a="new" id="newOrder">${ICON.plus} New order</button></section>`;
  if (role() === 'office') h += `<section><button class="b w big" data-a="back" id="lensBack">${ICON.scan} Scan a lens that came back</button></section>`;
  h += t.html || `<section class="empty"><b>Nothing to do now</b><br>New work appears here by itself.</section>`;
  if (t.wait.length) h += `<section><h2>${t.wt}</h2>${t.wait.join('')}</section>`;
  return h;
}
const isMine = (o) => o.owner === me() || o.pack === me() || o.deliv === me() || o.lenses.some((l) => l.collector === me());
function vOrders() {
  const F = { ...(role() === 'office' ? {} : { mine: 'Mine' }), all: 'All', run: 'Running', hold: 'On hold', done: 'Finished' };
  if (!F[S.filter]) S.filter = Object.keys(F)[0];
  return `<input class="find" id="find" type="search" placeholder="Hospital, serial, invoice, SRH or POD" aria-label="Search orders by hospital, serial, invoice, SRH or POD number" value="${esc(S.q || '')}"><div class="seg">${Object.entries(F).map(([k, v]) => `<button data-a="filter" data-id="${k}" aria-pressed="${S.filter === k}">${v}</button>`).join('')}</div><div id="list">${orderList()}</div>`;
}
const stepNo = (o) => STEPS.findIndex((s) => s[0] === (o.status === 'packed' ? 'invoiced' : o.status));
function orderList() {
  const q = (S.q || '').trim().toLowerCase(), done = ['closed', 'rejected', 'cancelled'], f = S.filter;
  const l = S.orders.filter((o) => (f === 'all' || (f === 'mine' ? isMine(o) : f === 'hold' ? o.status === 'hold' : f === 'done' ? done.includes(o.status) : !done.includes(o.status) && o.status !== 'hold')) && (!q || [o.id, o.hospital, o.owner, TYPES[o.type], o.srh, o.doc?.no, o.ship?.pod, ...o.lenses.flatMap((x) => [x.sn, x.model, x.inv])].join(' ').toLowerCase().includes(q)));
  return l.map((o) => { const i = stepNo(o), c = { hold: 'wait', rejected: 'stop', cancelled: 'stop' }[o.status];
    return `<button class="card tap" data-a="open" data-id="${o.id}"><span class="row sp top"><b>${esc(o.hospital)}</b>${statusTag(o)}</span>${itemsH(o.lenses)}<span class="sm mut">${o.id} by ${esc(o.owner)}, ${TYPES[o.type].toLowerCase()}<br>Last change ${when(o.events.at(-1).t)}</span><span class="dots" aria-hidden="true">${STEPS.map((s, n) => `<i class="${c ? (n < 2 ? (n ? c : 'on') : '') : n <= i ? 'on' : ''}"></i>`).join('')}</span></button>`; }).join('') || `<p class="empty">${q ? 'No order matches this search' + (f === 'all' ? '.' : ' in this list. Try All.') : 'No orders here.'}</p>`;
}
function vOpen() {
  const person = S.group === 'person', op = openLenses().sort((a, b) => b.u.late - a.u.late || a.l.since - b.l.since), keys = new Map(), myKey = role() === 'office' ? 'Office team' : me();
  op.forEach((x) => { const k = person ? x.u.name : x.o.hospital; keys.set(k, [...(keys.get(k) || []), x]); });
  const cons = person ? '' : [...new Set(S.orders.filter((o) => o.type === 'consignment' && o.ship).map((o) => o.hospital))].map((h) => { const l = S.orders.filter((o) => o.type === 'consignment' && o.ship && o.hospital === h).flatMap((o) => o.lenses), c = (f) => l.filter(f).length;
    return `<section class="card"><h3>Consignment at ${esc(h)}</h3><div class="nums"><div><b>${l.length}</b><span>Sent</span></div><div><b>${c((x) => x.how === 'invoiced')}</b><span>Invoiced</span></div><div><b>${c((x) => x.how === 'returned')}</b><span>Returned</span></div><div><b>${c((x) => x.state !== 'closed')}</b><span>Still open</span></div></div></section>`; }).join('');
  const list = [...keys].sort((a, b) => (b[0] === myKey) - (a[0] === myKey));
  return `<div class="seg"><button data-a="group" data-id="person" aria-pressed="${person}">By person</button><button data-a="group" data-id="hospital" aria-pressed="${!person}">By hospital</button></div>${cons}` + (list.map(([k, l]) => `<section><h2>${esc(k)}${k === me() ? ' (you)' : ''} <span class="mut">${l.length}</span></h2>${l.map((x) => `<div class="lens"><span>${lensRow(x.l, 1)}</span>${lateTag(x.u)}<span class="sm">${esc(person ? x.o.hospital : x.u.name)}<br><span class="mut">Serial ${esc(x.l.sn)}. ${esc(x.u.why)}</span></span>${x.l.state === 'at' && x.o.owner === me() ? btn('reply', 'Reply', x.o.id) : x.l.state === 'at' && x.u.role === 'office' && role() === 'office' ? btn('inform', 'Inform', x.o.id) : btn('open', 'Open', x.o.id)}</div>`).join('')}</section>`).join('') || '<p class="empty">No lens is open. Every lens is invoiced or returned.</p>');
}
const svg = (p, w = 24) => `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const ICON = { todo: svg('<path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 1.6-2M4 12l1 1 1.6-2M4 18l1 1 1.6-2"/>'), orders: svg('<path d="M4 8l8-4 8 4v8l-8 4-8-4z M4 8l8 4 8-4 M12 12v8"/>'), open: svg('<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/>'), plus: svg('<path d="M12 5v14M5 12h14"/>', 22), scan: svg('<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M7 12h10"/>', 22), camera: svg('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.500"/>', 22) };

/* ---------- Login ---------- */
const L = { role: 'sales', name: '', pin: '', bad: {}, until: {}, msg: '' };
const hash = async (n, p) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('lens-track|' + n + '|' + p)))].map((b) => b.toString(16).padStart(2, '0')).join('');
function vLogin() {
  const names = STAFF[L.role];
  return L.name ? `<div class="pinbox"><button class="lnk w" data-a="lback">Back to names</button><div class="av big">${esc(ini(L.name))}</div><h2>${esc(L.name)}</h2><p>${ROLE[L.role]}</p><div class="pins" role="status" aria-label="${L.pin.length} of 4 digits entered">${[0, 1, 2, 3].map((i) => `<i class="${i < L.pin.length ? 'on' : ''}"></i>`).join('')}</div><p class="lm" role="alert">${esc(L.msg) || (S.pins[L.name] ? 'Enter your PIN' : 'First PIN is ' + FIRST_PIN)}</p><div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-a="key" data-id="${n}">${n}</button>`).join('')}<span></span><button data-a="key" data-id="0">0</button><button data-a="key" data-id="del" aria-label="Delete last digit">${svg('<path d="M9 5h11v14H9l-6-7zM12 9.500l5 5M17 9.500l-5 5"/>', 26)}</button></div></div>`
    : `<h1>Lens tracking</h1><p class="lsub">Every lens has one person responsible, until it is invoiced or returned.</p><div class="roles">${Object.keys(ROLE).map((r) => `<button data-a="lrole" data-id="${r}" aria-pressed="${L.role === r}">${ROLE[r]}</button>`).join('')}</div><h2>Who are you?</h2><div class="names">${names.map((n) => { const c = todo(L.role, n).n; return `<button data-a="lname" data-id="${esc(n)}"><span class="av">${esc(ini(n))}</span><b>${esc(n)}</b>${c ? `<span class="cnt">${plural(c, 'task')}</span>` : ''}</button>`; }).join('')}</div><p class="note">Demo with sample orders and hospitals. The PIN keeps people in their own screen, but it is not real security yet.</p><button class="b w" data-a="names" id="namesBtn">Set staff names on this phone</button>`;
}
async function key(k) {
  if (!L.name || S.me) return; const n = L.name; if (Date.now() < (L.until[n] || 0)) { L.msg = 'Too many wrong tries. Wait ' + Math.ceil((L.until[n] - Date.now()) / 1000) + ' seconds.'; return render(); }
  L.msg = ''; if (k === 'del') L.pin = L.pin.slice(0, -1); else if (L.pin.length < 4) L.pin += k;
  render(); if (L.pin.length < 4) return;
  const { name, pin } = L, ok = S.pins[name] ? await hash(name, pin) === S.pins[name] : pin === FIRST_PIN;
  if (ok) { S.me = { role: L.role, name }; S.tab = 'todo'; S.filter = 'mine'; S.q = ''; L.bad[n] = 0; Object.assign(L, { name: '', pin: '', msg: '' }); render(); scrollTo(0, 0); }
  else { L.pin = ''; L.msg = 'Wrong PIN. Try again.'; L.bad[n] = (L.bad[n] || 0) + 1; if (L.bad[n] >= 5) { L.bad[n] = 0; L.until[n] = Date.now() + 30000; L.msg = 'Too many wrong tries. Wait 30 seconds.'; } render(); }
}

function render() {
  const inn = !!S.me; $('app').hidden = !inn; $('login').hidden = inn; save();
  if (!inn) { $('login').innerHTML = `<div class="wrap">${vLogin()}</div>`; return; }
  const op = openLenses(), late = op.filter((x) => x.u.late === 2).length, t = todo(role(), me()), mine = op.filter((x) => x.u.who === me()).length;
  $('who').innerHTML = `<span class="av">${esc(ini(me()))}</span><span><b>${esc(me())}</b><small>${ROLE[role()]}</small></span>`;
  $('head').textContent = S.tab === 'open' ? plural(op.length, 'lens') + ' open' : S.tab === 'orders' ? 'Orders' : t.n ? plural(t.n, 'task') + ' for you' : 'All done';
  $('sub').textContent = S.tab === 'open' ? (late ? plural(late, 'lens') + ' late by 3 days or more' : 'None is late') : S.tab === 'orders' ? 'Tap an order to see its timeline and photos' : role() === 'office' ? 'Any office person can do these' : mine ? plural(mine, 'lens') + ' under your name' : 'No lens is under your name';
  $('tabs').innerHTML = [['todo', 'My tasks'], ['orders', 'Orders'], ['open', 'Open lenses']].map(([k, v]) => `<button data-a="tab" data-id="${k}" aria-pressed="${S.tab === k}">${ICON[k]}<span>${v}</span>${k === 'todo' && t.n ? `<em>${t.n}</em>` : ''}</button>`).join('');
  $('main').innerHTML = { todo: vTodo, orders: vOrders, open: vOpen }[S.tab]();
  $('clock').textContent = S.skew ? 'Demo clock: ' + when(now()) + '.' : '';
}

/* ---------- Sheets ---------- */
let photo = '', onForm = null;
const sheet = (title, body, submit) => { photo = ''; onForm = submit || null; $('sheet').innerHTML = `<form novalidate><div class="sh"><h2 id="sheetT">${title}</h2><button type="button" class="b" data-a="close">Close</button></div><div class="sb">${body}</div></form>`; if (!$('sheet').open) $('sheet').showModal(); $('sheet').scrollTop = 0; fillPhotos($('sheet')); };
const shut = () => { $('sheet').close(); render(); };
const err = (m) => { const e = $('err'); e.textContent = m; e.scrollIntoView({ block: 'nearest' }); return false; };
const val = (i) => $(i) ? $(i).value.trim() : '';
const radio = (n) => document.querySelector(`#sheet input[name=${n}]:checked`)?.value;
const opts = (l, v) => l.map((x) => { const [k, t] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(k)}"${String(v) === String(k) ? ' selected' : ''}>${esc(t)}</option>`; }).join('');
const POWERS = Array.from({ length: 71 }, (_, i) => [i / 2, pw(i / 2)]);
const errP = '<p class="err" id="err" role="alert"></p>';
const photoBox = (t) => `<div class="photo" id="pbox"><b>${t}</b><div class="row"><label class="b p" for="pfile">${ICON.camera} Take photo<input type="file" id="pfile" accept="image/*" capture="environment"></label><button type="button" class="b" data-a="samplephoto">Use sample photo</button></div><div id="pprev"></div></div>`;
const toast = (m) => { const t = $('toast'); t.textContent = m; try { t.hidePopover(); t.showPopover(); } catch (e) { /* older browser */ } clearTimeout(toast.t); toast.t = setTimeout(() => { try { t.hidePopover(); } catch (e) { /* already hidden */ } }, 2600); };
const about = (o) => `<p><b>${o.id}</b>, ${esc(o.hospital)}<br><span class="sm mut">${TYPES[o.type]} order by ${esc(o.owner)}${o.srh ? ', ' + esc(srhT(o)) : ''}</span></p>`;
const staffOpts = (v) => opts(STAFF.delivery.map((n) => { const c = todo('delivery', n).n; return [n, n + (c ? ' (' + plural(c, 'task') + ')' : ' (free)')]; }), v);

let D;
const blank = () => ({ type: 'commercial', srh: '', hospital: '', area: 'local', other: '', items: [{ model: MODELS[0], power: '', qty: 1 }], standby: true, sp: '', note: '', by: me() });
function orderForm() {
  const std = D.type !== 'consignment';
  const top = $('sheet').open ? $('sheet').scrollTop : 0;
  sheet('New order', `<fieldset class="pick h"><legend>Order type</legend>${Object.entries(TYPES).map(([k, v]) => `<label><input type="radio" name="otype" value="${k}"${D.type === k ? ' checked' : ''}>${v}</label>`).join('')}</fieldset>
  ${D.type === 'sample' ? `<label class="f">SRH number (must)<input id="srh" autocomplete="off" autocapitalize="characters" value="${esc(D.srh)}"></label>` : ''}
  <label class="f">Hospital<select id="hos"><option value="">Select hospital</option>${opts(HOSPITALS.map((h) => h[0]), D.hospital)}<option value="other"${D.hospital === 'other' ? ' selected' : ''}>Not in this list</option></select></label>
  ${D.hospital === 'other' ? `<div class="two"><label class="f">Hospital name and city<input id="other" value="${esc(D.other)}"></label><label class="f">Area<select id="area">${opts([['local', 'Local'], ['out', 'Outstation']], D.area)}</select></label></div>` : ''}
  ${D.items.map((it, i) => `<div class="line"><label class="f">Model<select id="m${i}" data-line="${i}" data-k="model">${opts(MODELS, it.model)}</select></label><label class="f">Power<select id="p${i}" data-line="${i}" data-k="power"><option value="">Select</option>${opts(POWERS, it.power)}</select></label><label class="f">Qty<input id="q${i}" data-line="${i}" data-k="qty" type="number" inputmode="numeric" min="1" max="50" value="${esc(it.qty)}"></label>${D.items.length > 1 ? `<button type="button" class="x" data-a="delline" data-id="${i}" aria-label="Remove lens ${i + 1}">×</button>` : '<span></span>'}</div>`).join('')}
  <button type="button" class="b" data-a="addline">Add another power</button>
  ${std ? `<fieldset class="pick"><legend>Standby</legend><label><input type="checkbox" id="stby"${D.standby ? ' checked' : ''}>Send 1 standby lens</label></fieldset>${D.standby ? `<label class="f">Standby power<select id="sp"><option value="">Same as first lens</option>${opts(POWERS, D.sp)}</select></label>` : ''}` : '<p class="sm mut">Consignment has no standby. Every lens stays open under the hospital until it is invoiced or returned.</p>'}
  <label class="f">Note for office (optional)<input id="note" value="${esc(D.note)}"></label>${errP}<button class="b p w big">Place order</button>`, () => {
    const srh = D.srh.trim().toUpperCase();
    if (D.type === 'sample' && srh.length < 3) return err('SRH number is a must for a sample order.');
    if (!D.hospital) return err('Select the hospital.');
    if (D.hospital === 'other' && !D.other.trim()) return err('Enter the hospital name and city.');
    if (D.items.some((i) => i.power === '')) return err('Select the power for every lens.');
    if (D.items.some((i) => !(Number.isInteger(+i.qty) && +i.qty >= 1 && +i.qty <= 50))) return err('Quantity must be between 1 and 50.');
    const other = D.hospital === 'other', h = HOSPITALS.find((x) => x[0] === D.hospital);
    const o = act.create({ type: D.type, srh, hospital: other ? D.other.trim() : D.hospital, area: other ? D.area : h[1], isNew: other, note: D.note.trim(), items: D.items.map((i) => ({ model: i.model, power: +i.power, qty: +i.qty })), standby: std && D.standby, standbyPower: D.sp === '' ? undefined : +D.sp });
    if (D.from) { const f = find(D.from); if (f) f.seen = true; }
    S.draft = null; D = null; render(); sheet('Order saved', `<p><b>${o.id}</b> is now with the office. ${esc(STAFF.office.join(', '))} can all see it.</p><p class="card" style="white-space:pre-line;margin:0">${esc(message(o))}</p>${shareRow(message(o))}`);
  });
  $('sheet').scrollTop = top; S.draft = D; save();
}
const message = (o) => { const e = o.events.at(-1); return `*${o.id}* ${TYPES[o.type]} order by ${o.owner}${o.srh ? '\nSRH: ' + o.srh : ''}\n${o.hospital}\n${items(o.lenses)}\nStatus: ${EV[o.status]}${o.status === 'hold' ? ' (' + o.hold.reason + ', expected ' + day(o.hold.date) + ')' : o.status === 'rejected' ? ' (' + o.reason + ')' : ''}${o.doc ? '\n' + o.doc.kind + ': ' + o.doc.no : ''}${o.pack && !['delivered', 'closed'].includes(o.status) ? '\n' + act.team(o) : ''}${o.ship ? '\n' + METHODS[o.ship.method] + (o.ship.pod ? ', POD ' + o.ship.pod : '') : ''}\n${when(e.t)}${e.who ? ' by ' + e.who : ''}`; };
let shareText = '';
const shareRow = (txt) => { shareText = txt; return `<div class="row"><a class="b p" style="flex:1" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(txt)}">Share on WhatsApp</a><button type="button" class="b" data-a="copy">Copy</button></div>`; };

function detail(o) {
  const main = [...STEPS.map((s) => s[0]), 'packed'], name = (k) => k === 'dispatched' && o.pack !== o.deliv ? 'Dispatched' : EV[k];
  const pic = (e) => e.k === 'invoiced' ? `<span class="phs">${o.lenses.map((l) => thumb(l.photo, stamp(o, 'Label-' + l.sn, e.t))).join('')}</span>` : thumb(e.photo, stamp(o, e.k === 'dispatched' ? (o.ship?.method === 'bus' ? 'Bus-slip' : 'POD') : PNAME[e.k] || 'Photo', e.t));
  const done = o.events.map((e) => `<li class="${main.includes(e.k) ? '' : ['rejected', 'cancelled', 'wrong'].includes(e.k) ? 'stop' : 'side'}"><b>${name(e.k)}</b><span class="sm">${when(e.t)}${e.who ? ', ' + esc(e.who) + ' (' + ROLE[e.role].toLowerCase() + ')' : ''}</span>${e.note ? `<br><span class="sm mut">${esc(e.note)}</span>` : ''}${pic(e)}</li>`);
  const got = new Set(o.events.map((e) => e.k)), stop = ['rejected', 'cancelled'].includes(o.status);
  const rest = stop ? [] : STEPS.filter((s) => !got.has(s[0])).map((s) => `<li class="todo"><b>${name(s[0])}</b><span class="sm">Waiting</span></li>`);
  sheet(o.id, `<div><h3>${esc(o.hospital)}</h3>${itemsH(o.lenses)}<div class="row"><span class="tag">${TYPES[o.type]}</span>${statusTag(o)}${o.srh ? `<span class="tag">${esc(srhT(o))}</span>` : o.type === 'sample' ? '<span class="tag r">SRH number missing</span>' : ''}</div><p class="sm mut" style="margin-top:8px">Salesperson ${esc(o.owner)}${o.pack ? '<br>' + esc(act.team(o)) : ''}</p></div>
  ${role() === 'office' && canAssign(o) ? btn('assign', 'Change delivery person', o.id) : ''}<ol class="tl">${done.concat(rest).join('')}</ol>
  ${o.ship && /^https:\/\//.test(o.ship.link || '') ? `<a class="b" target="_blank" rel="noopener" href="${esc(o.ship.link)}">Open courier tracking</a>` : ''}
  ${o.lenses.some((l) => l.sn) ? `<div><h3>Lenses</h3>${o.lenses.filter((l) => l.sn).map((l) => { const u = isOpen(l) && duty(o, l); return `<div class="lens"><span>${lensRow(l, 1)}</span>${u ? lateTag(u) : `<span class="tag g">${esc(l.how[0].toUpperCase() + l.how.slice(1))}</span>`}<span class="sm mut">Serial ${esc(l.sn)}${l.expiry ? ', expiry ' + esc(l.expiry) : ''}${u ? '<br>Now with ' + esc(u.name) + ': ' + esc(u.why) : l.inv ? '<br>Invoice ' + esc(l.inv) : ''}</span></div>`; }).join('')}</div>` : ''}
  ${shareRow(message(o))}${o.owner === me() && ['ordered', 'hold', 'confirmed'].includes(o.status) ? btn('cancel', 'Cancel order', o.id, 'd') : ''}`);
}
const canAssign = (o) => ['invoiced', 'packed'].includes(o.status) || (o.status === 'dispatched' && o.ship.method === 'hand');
const assignSheet = (o) => { const packed = o.status !== 'invoiced'; sheet('Change delivery person', `${about(o)}${packed ? `<p>Packed by <b>${esc(o.pack)}</b></p>` : `<label class="f">Who packs?<select id="pk">${staffOpts(o.pack)}</select></label>`}<label class="f">Who delivers?<select id="dl">${packed ? '' : '<option value="">Same person</option>'}${staffOpts(o.deliv === o.pack && !packed ? '' : o.deliv)}</select></label>${errP}<button class="b p w big">Save</button>`, () => { const p = packed ? o.pack : val('pk'), d = val('dl') || p; if (p === o.pack && d === o.deliv) return err('Nothing is changed.'); act.assign(o, p, d); shut(); toast(act.team(o)); }); };
const reasonSheet = (o, hold) => sheet(hold ? 'Put on hold' : 'Reject order', `${about(o)}<label class="f">Reason<select id="reason"><option value="">Select reason</option>${opts(hold ? HOLD : REJECT.filter((r) => o.type === 'sample' || !r.startsWith('SRH')))}</select></label>${hold ? `<label class="f">Expected date<input type="date" id="exp" min="${iso(now())}"></label>` : ''}<label class="f">Remarks (optional)<input id="rem"></label>${errP}<button class="b p w big">${hold ? 'Hold and tell' : 'Reject and tell'} ${esc(o.owner)}</button>`, () => {
  const r = val('reason'); if (!r) return err('Select a reason.'); if (r === 'Other' && !val('rem')) return err('Write the reason in remarks.');
  if (hold && !val('exp')) return err('Enter the expected date.');
  hold ? act.hold(o, r, val('exp'), val('rem')) : act.reject(o, r, val('rem')); shut(); toast(o.owner + ' will see this in his tasks');
});
const tick = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#0c6b45"/><path d="M7 12.5l3.4 3.4L17.5 9" fill="none" stroke="#fff" stroke-width="2.4"/></svg>', ring = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="none" stroke="currentColor" stroke-width="1.5" opacity=".45"/></svg>';
const slot = (l, ok, x = '') => `<div class="slot ${ok ? 'ok' : ''}">${ok ? tick : ring}<div>${lensRow(l, 1)}<div class="sm mut">${l.sn ? 'Serial ' + esc(l.sn) : 'Not scanned yet'}</div></div>${x}</div>`;
const lotOf = (p) => 'HC26G' + String(Math.floor(1000 + Math.random() * 8999)) + String(Math.round(p * 100)).padStart(4, '0');
const rawBox = (sn, p) => `${sn} ${p.toFixed(1)} ${lotOf(p)} ${new Date(now()).getFullYear() + 3}/08`;
const newSn = () => String(900020000 + Math.floor(Math.random() * 79999));

function billSheet(o) {
  const left = o.lenses.filter((l) => !l.sn).length, k = o.type === 'commercial' ? 'Invoice' : 'Delivery challan';
  sheet('Scan and bill', `${about(o)}${o.lenses.map((l, i) => slot(l, l.sn, l.sn ? `<button type="button" class="b" data-a="unscan" data-id="${o.id}/${i}">Undo</button>` : '')).join('')}
  ${left ? `<button type="button" class="b p w big" data-a="scanbill" data-id="${o.id}">${ICON.scan} Scan box, ${left} left</button><p class="sm mut">Scan all boxes first. Then make the bill for the same serial numbers.</p>` : `<div class="two"><label class="f">Document<select id="dkind">${opts(['Invoice', 'Delivery challan'], k)}</select></label><label class="f">Document number<input id="dno" autocomplete="off"></label></div>${o.lenses.some((l) => l.kind === 'standby') ? '<p class="sm mut">Do not invoice the standby lens now. It is invoiced only if the hospital uses it.</p>' : ''}
  <div class="two"><label class="f">Who packs?<select id="pk"><option value="">Select</option>${staffOpts('')}</select></label><label class="f">Who delivers?<select id="dl"><option value="">Same person</option>${staffOpts('')}</select></label></div>${errP}<button class="b p w big">Save and send to delivery</button>`}`, () => {
    if (left) return; const no = val('dno'); if (!no) return err('Enter the document number.'); if (act.docUsed(no)) return err('This number is already used in another order.');
    if (!val('pk')) return err('Select who packs this order.');
    act.bill(o, val('dkind'), no, val('pk'), val('dl')); shut(); toast(act.team(o));
  });
}
let seen = new Set(), method = 'hand', keepShip = {};
function dispatchSheet(o) {
  const taken = o.status === 'packed', hand = !taken && o.deliv !== me(), left = taken ? 0 : o.lenses.filter((l) => !seen.has(l.sn)).length, m = method, k = keepShip, local = new Date(now() + 6 * 36e5), dt = iso(local) + 'T' + String(local.getHours()).padStart(2, '0') + ':00', keepRef = photo;
  sheet(taken ? 'Take and dispatch' : hand ? 'Check and pack' : 'Check and dispatch', `${about(o)}<p class="sm mut">${esc(o.doc.kind + ' ' + o.doc.no)}</p>${o.lenses.map((l) => slot(l, taken || seen.has(l.sn))).join('')}
  ${left ? `<button type="button" class="b p w big" data-a="scandisp" data-id="${o.id}">${ICON.scan} Scan box, ${left} left</button><p class="sm mut">You can pack only after every box matches.</p>` : hand ? `<p>Every box matches. Pack them and give them to <b>${esc(o.deliv)}</b>.</p>${errP}<button class="b p w big">Packed, given to ${esc(o.deliv)}</button>` : `${taken ? `<fieldset class="pick"><legend>From ${esc(o.pack)}</legend><label><input type="checkbox" id="got"${k.got ? ' checked' : ''}>I counted and received ${plural(o.lenses.length, 'box')}</label></fieldset>` : ''}
  <fieldset class="pick h"><legend>How is it going?</legend>${Object.entries(METHODS).map(([a, v]) => `<label><input type="radio" name="method" value="${a}" data-id="${o.id}"${m === a ? ' checked' : ''}>${v}</label>`).join('')}</fieldset>
  ${m === 'hand' ? `<p>You carry it to the hospital, then mark it delivered with a photo of the signed copy.</p>` : m === 'bus' ? `<label class="f">Bus name<input id="bus" value="${esc(k.bus)}"></label><label class="f">Driver or office contact<input id="contact" type="tel" value="${esc(k.contact)}"></label><label class="f">Expected arrival<input id="arrive" type="datetime-local" value="${esc(k.arrive || dt)}"></label>${photoBox('Photo of booking slip')}` : `<label class="f">Courier<input id="courier" value="${esc(k.courier ?? 'Professional Courier')}"></label><label class="f">POD number<input id="pod" autocomplete="off" value="${esc(k.pod)}"></label><label class="f">Tracking link (optional)<input id="link" type="url" placeholder="https://" value="${esc(k.link)}"></label>${photoBox('Photo of POD copy')}`}
  ${errP}<button class="b p w big">${taken ? 'Mark dispatched' : 'Mark packed and dispatched'}</button>`}`, () => {
    if (left) return; if (hand) { act.packed(o); shut(); return toast(o.deliv + ' can dispatch now'); }
    if (taken && !$('got').checked) return err('Count the boxes from ' + o.pack + ' and tick the box.');
    const g = Object.fromEntries(['bus', 'contact', 'arrive', 'courier', 'pod', 'link'].map((i) => [i, val(i)]));
    if (method === 'bus' && (!g.bus || !g.contact || !g.arrive)) return err('Enter the bus name, contact and arrival time.');
    if (method === 'courier' && (!g.courier || !g.pod)) return err('Enter the courier and POD number.');
    if (method === 'courier' && g.link && !/^https:\/\//.test(g.link)) return err('The tracking link must start with https://');
    if (method !== 'hand' && !photo) return err(method === 'bus' ? 'Add a photo of the booking slip.' : 'Add a photo of the POD copy.');
    act.dispatch(o, { method, ...g, photo }); shut(); toast(method === 'hand' ? 'Dispatched. Mark delivered at the hospital' : o.owner + ' will confirm the delivery');
  });
  if (keepRef && m !== 'hand' && !left && !hand) setPhoto(keepRef);
}
const deliverSheet = (o) => { const hand = o.ship.method === 'hand'; sheet('Mark delivered', `${about(o)}${itemsH(o.lenses)}<label class="f">Received by, at the hospital<input id="rby" autocomplete="off" placeholder="Name or department"></label>${photoBox(hand ? 'Photo of signed copy' : 'Photo from hospital (optional)')}${errP}<button class="b p w big">Mark delivered</button>`, () => {
  if (!val('rby')) return err('Enter who received it.'); if (hand && !photo) return err('Add a photo of the signed copy.');
  act.deliver(o, val('rby'), photo); shut(); toast(o.status === 'closed' ? 'Delivered and closed' : 'Delivered. ' + plural(o.lenses.filter(isOpen).length, 'lens') + ' still open');
}); };
let replyFor = null;
function replySheet(o) {
  const ls = o.lenses.filter((l) => l.state === 'at'), many = ls.length > 1; replyFor = o;
  sheet('Used or not used?', `${about(o)}<fieldset class="pick"><legend>${many ? 'Which lenses?' : 'Lens'}</legend>${ls.map((l, i) => `<label><input type="checkbox" name="which" value="${i}"${many ? '' : ' checked'}><span>${lensRow(l, 1)}<span class="sm mut">Serial ${esc(l.sn)}</span></span></label>`).join('')}</fieldset>
  <fieldset class="pick"><legend>What does the hospital say?</legend>${[['used', 'Used'], ['collect', 'Not used, ready to collect'], ['sent', 'Not used, hospital sent it back'], ['later', 'Not ready yet']].map(([k, v]) => `<label><input type="radio" name="rk" value="${k}">${v}</label>`).join('')}</fieldset><div id="rx"></div>${errP}<button class="b p w big">Save reply</button>`, () => {
    const w = [...document.querySelectorAll('#sheet input[name=which]:checked')].map((c) => ls[+c.value]), k = radio('rk');
    if (!w.length) return err('Select at least one lens.'); if (!k) return err('Select what the hospital says.');
    if (k === 'collect' && !val('col')) return err('Select who collects it.'); if (k === 'sent' && !val('ref')) return err('Enter the courier or bus details.'); if (k === 'later' && !val('fol')) return err('Enter the next follow-up date.');
    const x = { used: '', collect: val('col'), sent: val('ref'), later: val('fol') }[k]; act.reply(o, w, k, x); shut();
    toast({ used: 'Office will add the invoice', collect: x + ' will collect it', sent: 'Stays under your name until office receives it', later: 'Saved with follow-up date' }[k]);
  });
}
const usedSheet = (o) => { const ls = o.lenses.filter((l) => l.state === 'used'); sheet('Invoice used lens', `${about(o)}${ls.map((l) => slot(l, false)).join('')}<label class="f">Invoice number<input id="uno" autocomplete="off"></label>${errP}<button class="b p w big">Save and close ${plural(ls.length, 'lens')}</button>`, () => { const n = val('uno'); if (!n) return err('Enter the invoice number.'); if (act.docUsed(n)) return err('This number is already used in another order.'); act.invoiceUsed(o, ls, n); shut(); toast('Invoiced and closed'); }); };
const meSheet = () => sheet(me(), `<p>${ROLE[role()]}. Every step you do is saved with your name, date and time.</p><button type="button" class="b p w big" data-a="logout">Log out</button><button type="button" class="b w" data-a="pinform">Change my PIN</button>`);
/* Staff names live only on this phone. A changed name is changed in every saved order too. */
const NAME = /^[\p{L}][\p{L}\p{N} .]{0,19}$/u;
function readNames(txt) {
  const out = {};
  for (const line of txt.split(/\n+/)) { const m = line.match(/^\s*(sales|office|delivery)\s*[:\-]\s*(.*)$/i); if (m) out[m[1].toLowerCase()] = m[2].split(/[,;]/).map((x) => x.trim().replace(/\s+/g, ' ')).filter(Boolean); else if (line.trim()) return { bad: 'Start each line with Sales:, Office: or Delivery:' }; }
  for (const r of Object.keys(ROLE)) if (!out[r]?.length) return { bad: 'Add at least one name for ' + ROLE[r] + '.' };
  const all = Object.values(out).flat(), odd = all.find((n) => !NAME.test(n)), twice = all.find((n, i) => all.findIndex((x) => x.toLowerCase() === n.toLowerCase()) !== i);
  return odd ? { bad: '"' + odd + '" is not a usable name. Use letters only, up to 20.' } : twice ? { bad: twice + ' is written twice. Every name must be different.' } : { out };
}
function useNames(next) {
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
const namesSheet = () => sheet('Staff names', `<p>These names stay only on this phone. Separate the names with commas.</p><label class="f">Names<textarea id="nm" rows="7" autocomplete="off" spellcheck="false">${esc(Object.keys(ROLE).map((r) => ROLE[r] + ': ' + STAFF[r].join(', ')).join('\n\n'))}</textarea></label><p class="sm mut">Names already in the saved orders are changed too. A person with a changed name starts again with PIN ${FIRST_PIN}.</p>${errP}<button class="b p w big">Save names</button>`, () => { const a = readNames(val('nm')); if (a.bad) return err(a.bad); const e = useNames(a.out); if (e) return err(e); shut(); toast('Names saved on this phone'); });
const pinSheet = () => sheet('Change my PIN', `<label class="f">New PIN, 4 digits<input id="np1" type="password" inputmode="numeric" maxlength="4" autocomplete="new-password"></label><label class="f">Same PIN again<input id="np2" type="password" inputmode="numeric" maxlength="4" autocomplete="new-password"></label>${errP}<button class="b p w big">Save PIN</button>`, async () => { const a = val('np1'); if (!/^\d{4}$/.test(a)) return err('Enter 4 digits.'); if (a === FIRST_PIN) return err('Choose a different PIN from ' + FIRST_PIN + '.'); if (a !== val('np2')) return err('The two PINs are not the same.'); S.pins[me()] = await hash(me(), a); shut(); toast('PIN changed'); });

/* ---------- Photos ---------- */
function setPhoto(ref) { photo = ref; if ($('pprev')) { $('pprev').innerHTML = thumb(ref, 'New photo') + '<span class="sm mut">Tap the photo to check that the text is readable</span>'; fillPhotos($('pprev')); } }
function samplePhoto() { const c = document.createElement('canvas'); c.width = c.height = 960; const g = c.getContext('2d'); g.fillStyle = '#cfd6e6'; g.fillRect(0, 0, 960, 960); g.translate(480, 480); g.rotate(-.05); g.fillStyle = '#fff'; g.fillRect(-330, -410, 660, 820); g.fillStyle = '#1238d6'; g.fillRect(-330, -410, 660, 110); g.fillStyle = '#fff'; g.font = '700 46px sans-serif'; g.fillText('SAMPLE SLIP', -290, -338); g.fillStyle = '#0f1526'; g.font = '32px sans-serif'; ['Sample photo for the demo', 'Lens box: 1 no', 'Standby box: 1 no', 'Received in good condition', 'Name: Demo receiver'].forEach((t, i) => g.fillText(t, -290, -230 + i * 66)); g.lineWidth = 7; g.strokeStyle = '#1238d6'; g.beginPath(); g.moveTo(-250, 260); g.bezierCurveTo(-130, 80, -90, 370, 10, 220); g.bezierCurveTo(70, 130, 90, 330, 230, 200); g.stroke(); return c; }

/* ---------- Full-screen photo with zoom ---------- */
let zoom = 1, pinch = 0;
function setZoom(z, cx, cy) {
  const b = $('vbox'), i = $('vimg'), old = zoom; if (!i.naturalWidth) return; zoom = Math.min(6, Math.max(1, z));
  const r = b.getBoundingClientRect(), x = (cx ?? r.left + r.width / 2) - r.left, y = (cy ?? r.top + r.height / 2) - r.top, k = zoom / old;
  const fit = Math.min(b.clientWidth / i.naturalWidth, b.clientHeight / i.naturalHeight), sx = b.scrollLeft, sy = b.scrollTop;
  i.style.width = i.naturalWidth * fit * zoom + 'px'; i.style.height = i.naturalHeight * fit * zoom + 'px'; $('vz').textContent = Math.round(zoom * 100) + '%';
  b.scrollLeft = (sx + x) * k - x; b.scrollTop = (sy + y) * k - y;
}
async function openPhoto(ref, name) {
  let u = ''; try { u = await photoUrl(ref); } catch (e) { /* handled below */ } if (!u) return toast('This photo is no longer on this phone');
  $('vname').textContent = name; const i = $('vimg'); i.removeAttribute('style'); zoom = 1; i.onload = () => setZoom(1); i.alt = name; i.src = u;
  if (!$('view').open) $('view').showModal(); if (i.complete) setZoom(1);
}

/* ---------- Scanner: live camera first, photo or typing as backup. Same label reader as the IOL Stock Scanner ---------- */
let scan = null, stream = null, track = null, detector = null, loop = 0, torch = false, camOff = '', lastSn = '', lastT = 0, holdT = 0, ac = null;
const framed = (() => { try { return window.top !== window.self; } catch (e) { return true; } })();
const script = (s) => new Promise((ok, no) => { const e = document.createElement('script'); e.src = s; e.onload = ok; e.onerror = () => no(new Error('The scanner file did not load')); document.head.append(e); });
let readerP = null;
const reader = () => readerP ||= (async () => {
  if (!window.BarcodeDetectionAPI) await script('barcode-ponyfill.js');
  if (!window.ZXWASM) await script('zxing-wasm.js');
  const b = Uint8Array.from(atob(window.ZXWASM), (c) => c.charCodeAt(0));
  BarcodeDetectionAPI.setZXingModuleOverrides({ wasmBinary: b.buffer });
  return (detector = new BarcodeDetectionAPI.BarcodeDetector({ formats: ['data_matrix', 'qr_code', 'code_128'] }));
})().catch((e) => { readerP = null; throw e; });
/* If the label reader cannot start, try the phone's own code reader */
async function detect(src) {
  try { return await (await reader()).detect(src); }
  catch (e) { if (!('BarcodeDetector' in window)) throw e; return new window.BarcodeDetector().detect(src); }
}
function pickCode(codes) {
  const p = codes.map((c) => IOLParser.parse(c.rawValue, c.format)).filter((x) => x.kind !== 'bad'), sns = [...new Set(p.filter((x) => x.serial).map((x) => x.serial))];
  if (sns.length > 1) return { many: true };
  if (!sns.length) return null;
  const f = (k) => p.map((x) => x[k]).find((v) => v != null && v !== '');
  return { serial: sns[0], power: f('power') ?? null, expiry: f('expiry') || '', lot: f('lot') || '' };
}
function openScan(title, hint, samples, onCode) {
  scan = onCode; lastSn = '';
  $('scan').innerHTML = `<div class="sh"><h2 id="scanT">${title}</h2><button type="button" class="b" data-a="closescan">Close</button></div><div class="cam" id="cam"><video id="vid" playsinline muted></video><div class="aim" id="aim" hidden></div><div class="cmsg" id="cmsg"></div><button type="button" class="b torch" id="torch" data-a="torch" aria-pressed="false" hidden>Light</button></div><label class="zoomer" id="zoomer" hidden>Zoom<input type="range" id="zoom" step="0.1"></label>
  <div class="sb"><div class="msg" id="smsg" role="status"></div><p>${hint}</p>
  <label class="b" for="sfile">${ICON.camera} Take photo of label<input class="scanfile" type="file" id="sfile" accept="image/*" capture="environment"></label>
  <form id="typed" class="row" novalidate><label class="f" style="flex:1">Or type the serial number<input id="tsn" autocomplete="off" inputmode="numeric"></label><button class="b" style="align-self:end;min-height:48px">Use</button></form>
  <div class="samples" id="samples"></div></div>`;
  drawSamples(samples); if (!$('scan').open) $('scan').showModal(); $('scan').scrollTop = 0;
  try { ac ||= new AudioContext(); ac.resume(); } catch (e) { /* no sound */ }
  if (!navigator.mediaDevices?.getUserMedia) camOff ||= 'This browser has no live camera.';
  if (camOff) camNote(camOff); else if (!framed || S.camOk) startCam(); else camNote('', true);
}
function camNote(t, button) { const m = $('cmsg'); if (!m) return; m.innerHTML = button ? '<button type="button" class="b p big" data-a="startcam">Start live camera</button>' : t ? `<p>${esc(t)}</p>` : ''; $('cam').classList.toggle('off', !!t && !button && t !== 'Starting camera…'); }
async function startCam() {
  if (stream) return; camNote('Starting camera…'); let st;
  try { st = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } }); }
  catch (e) {
    S.camOk = false; save();
    camOff = e.name === 'NotFoundError' ? 'No camera was found on this device.' : framed ? 'Live camera is blocked here. Open this page in Chrome, or use "Take photo of label".' : 'The camera is not allowed. Allow it in the browser settings, or use "Take photo of label".';
    if (e.name === 'NotReadableError') camOff = 'Another app is using the camera. Close it and open this screen again.';
    camNote(camOff); if (!framed || e.name === 'NotReadableError') camOff = ''; return;
  }
  if (!$('scan').open) return st.getTracks().forEach((t) => t.stop());
  stream = st; track = st.getVideoTracks()[0]; if (!S.camOk) { S.camOk = true; save(); }
  const v = $('vid'); v.srcObject = st; await v.play().catch(() => {}); if (stream !== st) return;
  const c = track.getCapabilities?.() || {}, set = (x) => track?.applyConstraints({ advanced: [x] }).catch(() => {});
  if (c.focusMode?.includes('continuous')) set({ focusMode: 'continuous' });
  if (c.zoom && c.zoom.max > c.zoom.min) { const z = $('zoom'); z.min = c.zoom.min; z.max = Math.min(5, c.zoom.max); z.value = Math.min(+z.max, S.zoom || 1.5); $('zoomer').hidden = false; set({ zoom: +z.value }); z.oninput = () => { S.zoom = +z.value; set({ zoom: +z.value }); }; }
  torch = false; $('torch').hidden = !c.torch; $('aim').hidden = false; camNote('');
  step(st);
}
/* Reads only the area inside the frame, so only the box you point at is scanned */
function aimed(v) {
  const a = v.getBoundingClientRect(), f = $('aim').getBoundingClientRect(), k = Math.max(a.width / v.videoWidth, a.height / v.videoHeight), pad = f.width * .12;
  const x = Math.max(0, (f.left - pad - a.left) / k + (v.videoWidth - a.width / k) / 2), y = Math.max(0, (f.top - pad - a.top) / k + (v.videoHeight - a.height / k) / 2);
  const w = Math.min(v.videoWidth - x, (f.width + 2 * pad) / k), h = Math.min(v.videoHeight - y, (f.height + 2 * pad) / k), s = Math.min(1, 1100 / Math.max(w, h)), c = document.createElement('canvas');
  c.width = w * s; c.height = h * s; c.getContext('2d').drawImage(v, x, y, w, h, 0, 0, c.width, c.height); return c;
}
let slow = 0;
async function step(st) {
  if (stream !== st) return; const v = $('vid');
  try {
    if (v.readyState >= 2 && v.videoWidth && Date.now() > holdT) {
      const p = pickCode(await detect(aimed(v)));
      if (p && !p.many && stream === st && (p.serial !== lastSn || Date.now() - lastT > 4000)) { lastSn = p.serial; lastT = Date.now(); holdT = Date.now() + 900; gotCode(p, resize(v, v.videoWidth, v.videoHeight, PHOTO.side)); }
      slow = 0;
    }
  } catch (e) { if (++slow > 5) { closeCam(); camNote('The scanner stopped. Use "Take photo of label" or type the serial number.'); return; } }
  if (stream === st) loop = setTimeout(() => step(st), 60);
}
function closeCam() { clearTimeout(loop); stream?.getTracks().forEach((t) => t.stop()); stream = track = null; torch = false; }
function closeScan() { closeCam(); if ($('scan').open) $('scan').close(); }
let sampleFn = null;
function drawSamples(fn) { sampleFn = fn; const l = fn(); $('samples').innerHTML = '<b class="sm">No box with you? Use a sample box</b>' + l.map((s) => `<button type="button" class="b" data-a="samplebox" data-id="${esc(s.raw)}">${esc(s.label)}</button>`).join(''); }
function beep(ok) { try { navigator.vibrate?.(ok ? 60 : [120, 80, 120]); } catch (e) { /* no vibration */ } try { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = ok ? 1250 : 240; g.gain.setValueAtTime(.18, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + (ok ? .14 : .45)); o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + .5); } catch (e) { /* no sound */ } }
const say = (r, quiet) => { const m = $('smsg'); if (!m) return; m.className = 'msg ' + (r.ok ? (r.warn ? 'warn' : 'ok') : 'bad'); m.textContent = r.text; if (!stream) m.scrollIntoView({ block: 'nearest' }); $('cam').dataset.r = r.ok ? 'ok' : 'bad'; clearTimeout(say.t); say.t = setTimeout(() => { if ($('cam')) $('cam').dataset.r = ''; }, 1200); if (!quiet) beep(r.ok); };
function gotCode(p, pic) {
  const r = scan(p); say(r);
  if (r.ok && r.lens && pic) keepPhoto(pic).then((id) => { if (r.lens.sn === p.serial) { r.lens.photo = id; save(); } }).catch(() => { say({ ok: true, warn: true, text: 'Serial ' + p.serial + ' is saved, but the photo is not. Storage is full or blocked.' }); });
  render();
  if (r.done) setTimeout(() => { if (r.ok) { closeScan(); r.done(); } }, r.warn ? 1900 : 900);
  else if (r.ok) { r.next?.(); drawSamples(sampleFn); }
}
async function photoCode(file) {
  say({ ok: true, warn: true, text: 'Reading the label…' }, true);
  try {
    const bmp = await createImageBitmap(file), W = bmp.width, H = bmp.height;
    const cut = (x, y, w, h, max) => { const k = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas'); c.width = w * k; c.height = h * k; c.getContext('2d').drawImage(bmp, x, y, w, h, 0, 0, c.width, c.height); return c; };
    for (const [x, y, w, h, m] of [[0, 0, W, H, 1600], [0, 0, W, H, 3200], [W * .2, H * .2, W * .6, H * .6, 2400], [0, 0, W, H, 800]]) {
      const p = pickCode(await detect(cut(x, y, w, h, m)));
      if (p?.many) return say({ text: 'More than one box is in the photo. Take one box at a time.' });
      if (p) return gotCode(p, resize(bmp, W, H, PHOTO.side));
    }
    say({ text: 'No code found. Go closer to the square code and keep the phone steady, or type the serial number.' });
  } catch (e) { say({ text: 'The photo could not be read. Type the serial number.' }); }
}
const alert3 = 'Hold the square code inside the frame.';
function scanBill(o) {
  openScan('Scan box', alert3 + ' For ' + esc(o.hospital) + '.', () => { const f = o.lenses.filter((l) => !l.sn); if (!f.length) return []; const p = f[0].power; return [{ label: 'Correct box, ' + pw(p), raw: rawBox(newSn(), p) }, { label: 'Wrong box, ' + pw(p + 1.5), raw: rawBox(newSn(), p + 1.5) }]; },
    (p) => { const r = act.fill(o, p); if (r.ok) { if (o.lenses.every((l) => l.sn)) r.done = () => billSheet(o); else r.next = () => billSheet(o); } return r; });
}
function scanDispatch(o) {
  openScan('Check before packing', 'Scan every box. A box from another order is stopped.', () => { const f = o.lenses.find((l) => !seen.has(l.sn)); return f ? [{ label: 'Correct box, serial ' + f.sn, raw: f.sn }, { label: 'Wrong box, serial 900099001', raw: '900099001' }] : []; },
    (p) => {
      const l = o.lenses.find((x) => x.sn === p.serial);
      if (!l) { ev(o, 'wrong', 'delivery', 'Serial ' + (p.serial || 'not read') + ' does not belong to this order'); return { text: 'STOP. Serial ' + (p.serial || '') + ' is not in this order. Do not pack it.' }; }
      if (seen.has(l.sn)) return { ok: true, warn: true, text: 'This box is already checked.' };
      seen.add(l.sn); const r = { ok: true, text: 'Match. Serial ' + l.sn + (l.kind === 'standby' ? ', standby.' : '.') };
      if (o.lenses.every((x) => seen.has(x.sn))) r.done = () => dispatchSheet(o); else r.next = () => dispatchSheet(o); return r;
    });
}
function scanCollect(o, sn) {
  openScan('Collect lens', 'Scan the box at ' + esc(o.hospital) + '.', () => [{ label: 'Correct box, serial ' + sn, raw: sn }, { label: 'Wrong box, serial 900099001', raw: '900099001' }],
    (p) => { const l = o.lenses.find((x) => x.sn === sn); if (p.serial !== sn) return { text: 'Wrong box. You must collect serial ' + sn + '.' }; act.collect(o, l); return { ok: true, text: 'Collected. Give it to the office.', done: () => {} }; });
}
function scanBack() {
  const can = ['at', 'collect', 'collected', 'returning'];
  openScan('Lens back in office', 'Scan the box you received. This closes the lens as returned.', () => { const l = openLenses().filter((x) => can.includes(x.l.state)).sort((a, b) => can.indexOf(b.l.state) - can.indexOf(a.l.state)).slice(0, 2); return l.map((x) => ({ label: 'Serial ' + x.l.sn + ', ' + x.o.hospital, raw: x.l.sn })).concat({ label: 'Unknown box, serial 900099001', raw: '900099001' }); },
    (p) => {
      const x = allLenses().filter((y) => y.l.sn === p.serial).sort((a, b) => (a.l.state === 'closed') - (b.l.state === 'closed'))[0];
      if (!x) return { text: 'Serial ' + (p.serial || '') + ' was never sent from this app. Check with the office stock.' };
      if (x.l.state === 'closed') return { text: 'Serial ' + p.serial + ' is already closed as ' + x.l.how + ' in ' + x.o.id + '.' };
      if (x.l.state === 'used') return { text: x.o.owner + ' marked this lens as used. Ask him before you take it back.' };
      if (!can.includes(x.l.state)) return { text: 'This lens is not delivered yet. See ' + x.o.id + '.' };
      act.back(x.o, x.l); return { ok: true, text: 'Serial ' + p.serial + ' is back from ' + x.o.hospital + '. Closed.', next: () => {} };
    });
}

/* ---------- Taps and typing ---------- */
const on = {
  lrole: (id) => { L.role = id; render(); }, lname: (id) => { Object.assign(L, { name: id, pin: '', msg: '' }); render(); scrollTo(0, 0); }, lback: () => { Object.assign(L, { name: '', pin: '', msg: '' }); render(); }, key,
  me: meSheet, names: namesSheet, logout: () => { L.role = role(); S.me = null; $('sheet').close(); render(); scrollTo(0, 0); }, pinform: pinSheet,
  tab: (id) => { S.tab = id; render(); scrollTo(0, 0); }, filter: (id) => { S.filter = id; render(); }, group: (id) => { S.group = id; render(); },
  open: (id) => detail(find(id)), close: shut, closescan: closeScan, startcam: startCam,
  torch: (id, b) => { torch = !torch; track?.applyConstraints({ advanced: [{ torch }] }).catch(() => {}); b.setAttribute('aria-pressed', torch); },
  new: () => { D = S.draft && S.draft.by === me() ? S.draft : blank(); orderForm(); },
  again: (id) => { const o = find(id), m = new Map(); o.lenses.filter((l) => l.kind === 'order').forEach((l) => { const k = l.model + l.power; m.has(k) ? m.get(k).qty++ : m.set(k, { model: l.model, power: l.power, qty: 1 }); }); const s = o.lenses.find((l) => l.kind === 'standby'); D = { ...blank(), type: o.type, srh: o.srh, hospital: o.isNew ? 'other' : o.hospital, other: o.isNew ? o.hospital : '', area: o.area, items: [...m.values()], standby: !!s, sp: s ? s.power : '', note: o.note, from: o.id }; orderForm(); },
  seen: (id) => { find(id).seen = true; render(); }, addline: () => { D.items.push({ ...D.items.at(-1), power: '', qty: 1 }); orderForm(); }, delline: (i) => { D.items.splice(+i, 1); orderForm(); },
  confirm: (id) => { act.confirm(find(id)); render(); toast('Confirmed. Now scan and bill'); }, hold: (id) => reasonSheet(find(id), true), reject: (id) => reasonSheet(find(id), false),
  cancel: (id) => sheet('Cancel order?', `<p><b>${id}</b> will stop here. The record stays in the list and cannot be deleted.</p><div class="row"><button type="button" class="b p" style="flex:1" data-a="cancelyes" data-id="${id}">Cancel this order</button><button type="button" class="b" style="flex:1" data-a="close">Keep it</button></div>`), cancelyes: (id) => { act.cancel(find(id)); shut(); },
  bill: (id) => billSheet(find(id)), scanbill: (id) => scanBill(find(id)), unscan: (x) => { const [id, i] = x.split('/'), o = find(id), l = o.lenses[+i]; Object.assign(l, { sn: '', expiry: '', lot: '', photo: '' }); put(l, 'slot'); save(); billSheet(o); },
  dispatch: (id) => { seen = new Set(); method = 'hand'; keepShip = {}; photo = ''; dispatchSheet(find(id)); }, scandisp: (id) => scanDispatch(find(id)), deliver: (id) => deliverSheet(find(id)), assign: (id) => assignSheet(find(id)),
  inform: (id) => { const o = find(id), l = o.lenses.find((x) => x.state === 'at' && x.kind === 'standby'); act.inform(o); render(); sheet(esc(o.owner) + ' is informed', `<p>The task is now under ${esc(o.owner)}. You can also send him this message.</p>${shareRow(`${o.owner}, ${o.id}, ${o.hospital}\nStandby lens ${l.model} ${pw(l.power)}, serial ${l.sn}.\nPlease ask the hospital: used or not used?`)}`); },
  reply: (id) => replySheet(find(id)), usedbill: (id) => usedSheet(find(id)), collect: (x) => { const [id, sn] = x.split('/'); scanCollect(find(id), sn); }, back: scanBack,
  samplebox: (raw) => gotCode(IOLParser.parse(raw, 'qr_code')), samplephoto: () => { setPhoto('sample'); $('err').textContent = ''; },
  photo: (ref, b) => openPhoto(ref, b.dataset.name), closeview: () => $('view').close(), zin: () => setZoom(zoom * 1.5), zout: () => setZoom(zoom / 1.5),
  copy: async () => { try { await navigator.clipboard.writeText(shareText); toast('Message copied'); } catch (e) { toast('Copy is blocked here. Select the text instead'); } },
  skip: () => { S.skew += DAY; render(); toast('Demo clock moved 1 day'); },
  reset: () => sheet('Reset the demo?', '<p>Your test orders and photos will be removed and the sample orders come back. PINs stay.</p><div class="row"><button type="button" class="b p" style="flex:1" data-a="resetyes">Reset demo</button><button type="button" class="b" style="flex:1" data-a="close">Keep my tests</button></div>'), resetyes: () => { seed(); tidyPhotos(true); shut(); scrollTo(0, 0); }
};
document.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b) on[b.dataset.a](b.dataset.id, b); });
document.addEventListener('keydown', (e) => { if (!S.me && L.name && !e.ctrlKey && !e.metaKey) { if (/^\d$/.test(e.key)) key(e.key); else if (e.key === 'Backspace') key('del'); } });
document.addEventListener('submit', (e) => { e.preventDefault(); if (e.target.id === 'typed') { const v = val('tsn').toUpperCase(); if (!/^[A-Z0-9]{5,20}$/.test(v)) return say({ text: 'Enter the full serial number from the box.' }); gotCode({ serial: v, power: null, expiry: '', lot: '' }); if ($('tsn')) $('tsn').value = ''; } else onForm?.(); });
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'find') { S.q = t.value; $('list').innerHTML = orderList(); save(); return; }
  if (D && $('sheet').open && t.closest('#sheet')) { if (t.dataset.line) D.items[+t.dataset.line][t.dataset.k] = t.value; for (const k of ['other', 'area', 'note', 'sp', 'srh']) if (t.id === k) D[k] = t.value; save(); }
  if ($('err')) $('err').textContent = '';
});
document.addEventListener('change', async (e) => {
  const t = e.target;
  if (t.name === 'otype') { D.type = t.value; orderForm(); document.querySelector('#sheet input[name=otype]:checked').focus(); }
  if (t.id === 'hos') { D.hospital = t.value; orderForm(); $('hos').focus(); } if (t.id === 'stby') { D.standby = t.checked; orderForm(); $('stby').focus(); }
  if (t.name === 'method') { ['bus', 'contact', 'arrive', 'courier', 'pod', 'link'].forEach((i) => { if ($(i)) keepShip[i] = val(i); }); if ($('got')) keepShip.got = $('got').checked; method = t.value; photo = ''; dispatchSheet(find(t.dataset.id)); document.querySelector('#sheet input[name=method]:checked').focus(); }
  if (t.name === 'rk') $('rx').innerHTML = t.value === 'collect' ? `<label class="f">Who collects it?<select id="col"><option value="">Select</option>${staffOpts('')}</select></label>` : t.value === 'sent' ? '<label class="f">Courier or bus details<input id="ref" placeholder="Courier name and POD number"></label>' : t.value === 'later' ? `<label class="f">Next follow-up date<input type="date" id="fol" min="${iso(now())}"></label>` : '';
  if (t.id === 'sfile' && t.files[0]) { const f = t.files[0]; t.value = ''; photoCode(f); }
  if (t.id === 'pfile' && t.files[0]) {
    const f = t.files[0], box = $('pbox'); t.value = ''; let b;
    try { b = await createImageBitmap(f); } catch (x) { return err('This photo could not be opened. Try again.'); }
    try { const id = await keepPhoto(resize(b, b.width, b.height, PHOTO.side)); if (box === $('pbox')) { setPhoto(id); $('err').textContent = ''; } }
    catch (x) { err('The photo was not saved. Storage on this phone is full or blocked.'); }
  }
});
$('scan').addEventListener('close', closeCam);
document.addEventListener('visibilitychange', () => { if (document.hidden) closeCam(); else if ($('scan').open && S.camOk) startCam(); });
$('vbox').addEventListener('dblclick', (e) => setZoom(zoom > 1.1 ? 1 : 3, e.clientX, e.clientY));
$('vbox').addEventListener('wheel', (e) => { if (e.ctrlKey) { e.preventDefault(); setZoom(zoom * (e.deltaY < 0 ? 1.15 : .87), e.clientX, e.clientY); } }, { passive: false });
const gap = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
$('vbox').addEventListener('touchstart', (e) => { if (e.touches.length === 2) pinch = gap(e.touches) / zoom; }, { passive: true });
$('vbox').addEventListener('touchmove', (e) => { if (e.touches.length === 2 && pinch) { e.preventDefault(); setZoom(gap(e.touches) / pinch, (e.touches[0].clientX + e.touches[1].clientX) / 2, (e.touches[0].clientY + e.touches[1].clientY) / 2); } }, { passive: false });
$('vbox').addEventListener('touchend', () => { pinch = 0; });
$('sheet').addEventListener('close', () => { D = null; render(); });

/* Works as an installed app when it has its own web address */
if (!framed && /github\.io$|^localhost$/.test(location.hostname) && 'serviceWorker' in navigator) {
  const l = document.createElement('link'); l.rel = 'manifest'; l.href = 'manifest.webmanifest'; document.head.append(l);
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) { S = null; }
if (!S || !Array.isArray(S.orders)) { S = null; seed(); } else { STAFF = S.staff || FIRST_STAFF; upgrade(); }
if (S.me && !STAFF[S.me.role]?.includes(S.me.name)) S.me = null;
render(); tidyPhotos();
setInterval(() => { if (!$('sheet').open && !$('scan').open && S.me && document.activeElement?.id !== 'find') render(); }, 60000);
}
