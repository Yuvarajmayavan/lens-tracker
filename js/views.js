/* The screens: login, my tasks, orders and open lenses. */
import {
  $, S, STAFF, ROLE, TYPES, METHODS, LIMIT, FIRST_PIN, DAY, esc, ini, me, role, now, iso, day, when, plural, srhT, act, openLenses, stepNo, waitingText, hash,
} from './core.js';
import { icon, av, tag, btn, lensLine, lensList, statusText, tone, ring, waited, lateTag, calm } from './ui.js';

/* ---------- What each person has to do now ---------- */
const mineToAsk = (x) => x.l.state === 'at' && x.l.kind === 'standby' && x.l.informed && (!x.l.follow || x.l.follow <= iso(now()));
/* A list of groups: {title, list, card}. Groups with wait are only for information and are not counted. */
function tasks(r, n) {
  const by = (s) => S.orders.filter((o) => o.status === s).reverse(), op = openLenses().sort((a, b) => a.l.since - b.l.since), g = [];
  const add = (title, list, card, wait) => { if (list.length) g.push({ title, list, card, wait }); };
  const held = (o) => `${tag('On hold', 'a')}${esc(o.hold.reason)}, expected ${day(o.hold.date)}`;
  if (r === 'sales') {
    const my = (o) => o.owner === n;
    add('Rejected by office', by('rejected').filter((o) => my(o) && !o.seen), (o) => orderCard(o, esc(o.events.at(-1).note), btn('again', 'Correct and order again', o.id, 'p', '', o.id) + btn('seen', 'OK', o.id, '', '', o.id), 'r'));
    add('Did it reach the hospital?', by('dispatched').filter((o) => my(o) && o.ship.method !== 'hand'), (o) => orderCard(o, METHODS[o.ship.method] + ', ' + esc(o.ship.pod ? 'POD ' + o.ship.pod : o.ship.bus), btn('deliver', 'Mark delivered', o.id, 'p', '', o.id)));
    add('Standby lens: used or not?', op.filter((x) => my(x.o) && mineToAsk(x)), (x) => lensCard(x, btn('reply', 'Reply', x.o.id, 'p', '', x.o.id)));
    add('On hold in office', by('hold').filter(my), (o) => orderCard(o, held(o), btn('cancel', 'Cancel order', o.id, 'd', '', o.id)), true);
  }
  if (r === 'office') {
    add('New orders to check', by('ordered'), (o) => {
      const u = act.srhUsed(o), t = [o.isNew && tag('New customer', 'a'), u && tag('SRH also in ' + u.id, 'r'), esc(o.note)].filter(Boolean).join('');
      return orderCard(o, t, btn('confirm', 'Confirm', o.id, 'p', 'check', o.id) + btn('hold', 'Hold', o.id, '', '', o.id) + btn('reject', 'Reject', o.id, 'd', '', o.id));
    });
    add('Scan and bill', by('confirmed'), (o) => { const c = o.lenses.filter((l) => l.sn).length; return orderCard(o, c ? c + ' of ' + o.lenses.length + ' scanned' : '', btn('bill', 'Scan and bill', o.id, 'p', 'scan', o.id)); });
    const used = op.filter((x) => x.l.state === 'used');
    add('Used lenses to invoice', [...new Set(used.map((x) => x.o))], (o) => { const ls = used.filter((x) => x.o === o).map((x) => x.l); return orderCard(o, 'Serial ' + ls.map((l) => esc(l.sn)).join(', '), btn('usedbill', 'Add invoice number', o.id, 'p', 'receipt', o.id), '', ls); });
    add('Tell the salesperson about standby', op.filter((x) => x.u.role === 'office' && x.l.state === 'at' && x.u.d >= LIMIT.remind), (x) => lensCard(x, btn('inform', 'Inform ' + esc(x.o.owner), x.o.id, 'p', 'bell', x.o.id)));
    add('On hold', by('hold'), (o) => orderCard(o, held(o), btn('confirm', 'Stock is ready, confirm', o.id, 'p', '', o.id) + btn('reject', 'Reject', o.id, 'd', '', o.id)), true);
  }
  if (r === 'delivery') {
    const one = (o) => o.deliv === n;
    add('Check, pack and dispatch', by('invoiced').filter((o) => o.pack === n), (o) => orderCard(o, esc(o.doc.kind + ' ' + o.doc.no) + (one(o) ? '' : `<br>After packing, give to <b>${esc(o.deliv)}</b>`), btn('dispatch', one(o) ? 'Scan and dispatch' : 'Scan and pack', o.id, 'p', 'scan', o.id)));
    add('Packed and ready for you', by('packed').filter(one), (o) => orderCard(o, 'Packed by ' + esc(o.pack), btn('dispatch', 'Take and dispatch', o.id, 'p', 'box', o.id)));
    add('Deliver by hand', by('dispatched').filter((o) => one(o) && o.ship.method === 'hand'), (o) => orderCard(o, '', btn('deliver', 'Mark delivered', o.id, 'p', '', o.id)));
    add('Collect from hospital', op.filter((x) => x.l.state === 'collect' && x.u.who === n), (x) => lensCard(x, btn('collect', 'Scan to collect', x.o.id + '/' + x.l.sn, 'p', 'scan', x.o.id)));
    add('Give these to the office', op.filter((x) => x.l.state === 'collected' && x.u.who === n), (x) => lensCard(x, '', 'The office scans it when you hand it over'), true);
    add('Coming to you', by('invoiced').filter((o) => one(o) && o.pack !== n), (o) => orderCard(o, esc(o.pack) + ' is packing this now', ''), true);
  }
  return g;
}
export const countTasks = (r, n) => tasks(r, n).reduce((a, g) => a + (g.wait ? 0 : g.list.length), 0);

/* ---------- Cards ---------- */
let names = new Set();                          // every card needs its own name for the list animation
const key = (k) => { k = k.replace(/[^\w-]+/g, '-'); let n = k, i = 2; while (names.has(n)) n = k + '_' + i++; names.add(n); return n; };
const cardTop = (o, right) => `<div class="ch"><h3><button type="button" class="cover" data-a="open" data-id="${o.id}">${esc(o.hospital)}</button></h3>${right}<p class="sm mut">`;
const orderCard = (o, info, acts, c = '', ls = o.lenses) => `<li class="card" style="--k:${key('o-' + o.id)}">${cardTop(o, waited(o.events.at(-1).t))}${o.id}, ${TYPES[o.type].toLowerCase()} order by ${esc(o.owner)}</p>${o.type === 'sample' ? tag(o.srh ? esc(srhT(o)) : 'SRH number missing', o.srh ? '' : 'r') : ''}</div>${lensList(ls)}${info && `<p class="info ${c}">${info}</p>`}${acts && `<div class="acts">${acts}</div>`}</li>`;
const lensCard = (x, acts, info = '') => `<li class="card" style="--k:${key('l-' + x.l.sn)}">${cardTop(x.o, lateTag(x.u))}${x.o.id}, order by ${esc(x.o.owner)}</p></div>${lensLine(x.l, 1, 'Serial ' + esc(x.l.sn))}${info && `<p class="info">${info}</p>`}${acts && `<div class="acts">${acts}</div>`}</li>`;
const group = (g) => `<section class="group"><h2 style="--k:${key('h-' + g.title)}">${g.title} <span>${g.list.length}</span></h2><ul>${g.list.map(g.card).join('')}</ul></section>`;
const lens = '<svg aria-hidden="true"><use href="#i-lens"/></svg>';

function vTodo() {
  const t = tasks(role(), me()), work = t.some((g) => !g.wait);
  const quick = role() === 'office' ? `<button type="button" class="quick" data-a="back"><span class="qi">${icon('scan')}</span><span><b>Lens came back?</b><small>Scan the box to close it</small></span>${icon('chev')}</button>` : '';
  return quick + (work ? '' : `<div class="empty">${lens}<b>Nothing to do now</b><p>New work appears here by itself.</p></div>`) + (t.length ? `<div class="cols">${t.map(group).join('')}</div>` : '');
}

/* ---------- Orders ---------- */
export const view = { q: '' };                  // the search text is not saved
const DONE = ['closed', 'rejected', 'cancelled'];
const isMine = (o) => o.owner === me() || o.pack === me() || o.deliv === me() || o.lenses.some((l) => l.collector === me());
const FILTER = {
  mine: ['Mine', isMine], all: ['All', () => true], run: ['Running', (o) => !DONE.includes(o.status) && o.status !== 'hold'],
  hold: ['On hold', (o) => o.status === 'hold'], done: ['Finished', (o) => DONE.includes(o.status)],
};
function vOrders() {
  const list = Object.entries(FILTER).filter(([k]) => k !== 'mine' || role() !== 'office'); if (!list.some(([k]) => k === S.filter)) S.filter = list[0][0];
  return `<search><div class="find">${icon('search')}<input id="find" type="search" enterkeyhint="search" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="Hospital, serial, invoice, POD" aria-label="Search orders by hospital, serial, invoice, SRH or POD number" value="${esc(view.q)}"></div>
  <div class="chips" role="group" aria-label="Which orders">${list.map(([k, [t, f]]) => `<button type="button" data-a="filter" data-id="${k}" aria-pressed="${S.filter === k}">${t}<span>${S.orders.filter(f).length}</span></button>`).join('')}</div></search><div class="olist" id="list"></div>`;
}
/* The words of an order that can be searched: [name, value, is it already shown in the list?] */
const words = (o) => [['', o.id, 1], ['', o.hospital, 1], ['Salesperson', o.owner], ['', TYPES[o.type], 1], ['SRH', o.srh], [o.doc?.kind, o.doc?.no], ['POD', o.ship?.pod], ['Bus', o.ship?.bus], ...o.lenses.flatMap((l) => [['', l.model, 1], ['Serial', l.sn], ['Invoice', l.inv]])].filter((w) => w[1]);
export function drawList() {
  const q = view.q.trim().toLowerCase(), today = iso(now()), yest = iso(now() - DAY), hit = (o) => words(o).find((w) => w[1].toLowerCase().includes(q));
  const l = S.orders.filter((o) => FILTER[S.filter][1](o) && (!q || hit(o))).sort((a, b) => b.events.at(-1).t - a.events.at(-1).t); let last = '';
  $('list').innerHTML = l.map((o) => {
    const d = iso(o.events.at(-1).t), t = d === today ? 'Today' : d === yest ? 'Yesterday' : 'Earlier', w = q && hit(o), c = tone(o);
    const head = t === last ? '' : `<h2>${last = t}</h2>`;
    return `${head}<button type="button" class="orow ${c}" data-a="open" data-id="${o.id}">${ring(o, stepNo(o) + 1)}<span><b>${esc(o.hospital)}</b><span class="sm mut">${o.id}, ${TYPES[o.type].toLowerCase()}, ${esc(o.lenses.length > 1 ? plural(o.lenses.length, 'lens') : o.lenses[0].model)}</span><span class="st">${statusText(o)}. <span>${esc(waitingText(o))}</span></span>${w && !w[2] ? `<span class="sm">${esc((w[0] ? w[0] + ' ' : '') + w[1])}</span>` : ''}</span>${icon('chev')}</button>`;
  }).join('') || `<div class="empty">${lens}<b>${q ? 'No order found' : 'No orders here'}</b>${q && S.filter !== 'all' && S.orders.some(hit) ? `<p>It is in another list.</p>${btn('filter', 'Search in all orders', 'all', 'p')}` : q ? '<p>Check the spelling, or search by serial or POD number.</p>' : ''}</div>`;
  paint(q);
}
/* Marks the searched words without touching the text itself */
function paint(q) {
  if (!globalThis.CSS?.highlights) return; CSS.highlights.delete('found'); if (!q) return;
  const w = document.createTreeWalker($('list'), NodeFilter.SHOW_TEXT), found = [];
  for (let n = w.nextNode(); n; n = w.nextNode()) { const t = n.data.toLowerCase(); for (let i = t.indexOf(q); i >= 0; i = t.indexOf(q, i + q.length)) { const r = new Range(); r.setStart(n, i); r.setEnd(n, i + q.length); found.push(r); } }
  if (found.length) CSS.highlights.set('found', new Highlight(...found));
}

/* ---------- Open lenses ---------- */
function vOpen() {
  const person = S.group === 'person', op = openLenses().sort((a, b) => b.u.late - a.u.late || a.l.since - b.l.since), keys = new Map(), myKey = role() === 'office' ? 'Office team' : me();
  op.forEach((x) => { const k = person ? x.u.name : x.o.hospital; keys.set(k, [...(keys.get(k) || []), x]); });
  if (!op.length) return `<div class="empty">${lens}<b>No lens is open</b><p>Every lens is invoiced or returned.</p></div>`;
  const parts = [['Late', 2, 'var(--late)'], ['Over 1 day', 1, 'var(--soon)'], ['On time', 0, 'var(--fine)']].map(([t, v, c]) => [t, op.filter((x) => x.u.late === v).length, c]).filter((p) => p[1]);
  const sum = `<div class="card sumup"><div class="stack" aria-hidden="true">${parts.map((p) => `<i style="--n:${p[1]};--c:${p[2]}"></i>`).join('')}</div><ul class="legend">${parts.map((p) => `<li style="--c:${p[2]}"><b>${p[1]}</b> ${p[0]}</li>`).join('')}</ul></div>`;
  const cons = person ? '' : [...new Set(S.orders.filter((o) => o.type === 'consignment' && o.ship).map((o) => o.hospital))].map((h) => {
    const l = S.orders.filter((o) => o.type === 'consignment' && o.ship && o.hospital === h).flatMap((o) => o.lenses), c = (f) => l.filter(f).length;
    return `<section class="card nums"><h2>Consignment at ${esc(h)}</h2><dl>${[['Sent', l.length], ['Invoiced', c((x) => x.how === 'invoiced')], ['Returned', c((x) => x.how === 'returned')], ['Still open', c((x) => x.state !== 'closed')]].map(([t, n]) => `<div><dt>${t}</dt><dd>${n}</dd></div>`).join('')}</dl></section>`;
  }).join('');
  const row = (x) => {
    const b = x.l.state === 'at' && x.o.owner === me() ? btn('reply', 'Reply', x.o.id, 'p', '', x.o.id) : x.l.state === 'at' && x.u.role === 'office' && role() === 'office' ? btn('inform', 'Inform', x.o.id, 'p', '', x.o.id) : '';
    return `<li class="lens"><button type="button" class="cover" data-a="open" data-id="${x.o.id}"><span class="vh">Open ${x.o.id}, serial ${esc(x.l.sn)}</span></button>${lensLine(x.l, 1, `${esc(person ? x.o.hospital : x.u.name)}<br>${esc(x.u.why)}`)}<div class="side">${lateTag(x.u)}${b}</div></li>`;
  };
  return `${sum}<div class="seg" style="--cols:2" role="group" aria-label="Sort by">${[['person', 'By person'], ['hospital', 'By hospital']].map(([k, t]) => `<button type="button" data-a="group" data-id="${k}" aria-pressed="${S.group === k}">${t}</button>`).join('')}</div>${cons}
  <div class="cols">${[...keys].sort((a, b) => (b[0] === myKey) - (a[0] === myKey)).map(([k, l]) => `<section class="group"><h2>${esc(k)}${k === me() ? ' (you)' : ''} <span>${l.length}</span></h2><ul class="list">${l.map(row).join('')}</ul></section>`).join('')}</div>`;
}

/* ---------- The frame around the screens ---------- */
export function render() {
  const inn = !!S.me; $('app').hidden = !inn; $('login').hidden = inn; document.title = 'Lens tracking';
  if (!inn) return drawLogin();
  const a = document.activeElement, had = $('page').contains(a) && [a.dataset.a, a.dataset.id, a.id];
  const op = openLenses(), n = countTasks(role(), me()), mine = op.filter((x) => (role() === 'office' ? x.u.role === 'office' : x.u.who === me())), late = mine.filter((x) => x.u.late === 2).length, tab = S.tab;
  $('av').textContent = ini(me()); $('wname').textContent = me(); $('wrole').textContent = ROLE[role()];
  const head = tab === 'open' ? plural(op.length, 'open lens') : tab === 'orders' ? 'Orders' : n ? plural(n, 'task') + (role() === 'office' ? ' for the office' : ' for you') : 'All done';
  $('head').textContent = $('mini').textContent = head;
  const run = S.orders.filter(FILTER.run[1]).length, hold = S.orders.filter(FILTER.hold[1]).length;
  $('sub').innerHTML = `<span>${tab === 'open' ? (op.length ? 'Not invoiced or returned yet' : 'Nothing is waiting') : tab === 'orders' ? `${run} running${hold ? `, ${hold} on hold` : ''}` : role() === 'office' ? 'Any office person can do these' : mine.length ? plural(mine.length, 'lens') + ' under your name' : 'No lens is under your name'}</span>${tab === 'todo' && late ? `<button type="button" class="pill" data-a="tab" data-id="open">${icon('alert')}${late} late</button>` : ''}`;
  document.querySelectorAll('.nav button').forEach((b) => { b.dataset.id === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
  $('count').hidden = !n; $('count').textContent = n; if (n) document.title = `(${n}) Lens tracking`;
  $('fab').hidden = role() !== 'sales' || tab === 'open';
  names = new Set(); $('page').innerHTML = { todo: vTodo, orders: vOrders, open: vOpen }[tab]() + (S.skew ? `<p class="foot">Demo clock: ${when(now())}</p>` : '');
  if (tab === 'orders') drawList();
  if (had) ([...$('page').querySelectorAll('[data-a], [id]')].find((x) => had[2] ? x.id === had[2] : x.dataset.a === had[0] && x.dataset.id === had[1]) || $('head')).focus({ preventScroll: true });
  const badge = n ? navigator.setAppBadge?.(n) : navigator.clearAppBadge?.(); badge?.catch(() => {});
}

/* ---------- Login ---------- */
export const L = { role: 'sales', name: '', pin: '', bad: {}, until: {}, busy: false };
const pinHint = () => S.pins[L.name] ? 'Enter your PIN' : 'First PIN is ' + FIRST_PIN;
export const extra = { login: () => '' };       // the install button, when the browser offers it
function drawLogin() {
  const p = $('lpanel'); $('dial').style.setProperty('--turn', L.pin.length); $('login').classList.toggle('at-pin', !!L.name);
  if (L.name) {
    p.innerHTML = `<div class="pinbox"><button type="button" class="lnk" data-a="lback">${icon('back')}All names</button>${av(L.name)}<h2 id="pinT" tabindex="-1">${esc(L.name)}</h2><p class="mut">${ROLE[L.role]}</p>
      <div class="pins" id="pins" role="img" aria-label="No digit entered">${'<i></i>'.repeat(4)}</div><p class="lm" id="lm" aria-live="polite">${pinHint()}</p>
      <div class="pad" role="group" aria-label="PIN">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button type="button" data-a="key" data-id="${n}">${n}</button>`).join('')}<span></span><button type="button" data-a="key" data-id="0">0</button><button type="button" class="flat" data-a="key" data-id="del" aria-label="Delete last digit">${icon('del')}</button></div></div>`;
    if (L.pin) showPin(pinHint()); return;
  }
  p.innerHTML = `<div class="seg" role="group" aria-label="Your work">${Object.keys(ROLE).map((r) => `<button type="button" data-a="lrole" data-id="${r}" aria-pressed="${L.role === r}">${ROLE[r]}</button>`).join('')}</div>
    <h2 id="namesT" tabindex="-1">Who are you?</h2><ul class="names">${STAFF[L.role].map((n) => { const c = countTasks(L.role, n); return `<li><button type="button" data-a="lname" data-id="${esc(n)}">${av(n)}<b>${esc(n)}</b>${c ? tag(plural(c, 'task'), 'i2') : ''}${icon('chev')}</button></li>`; }).join('')}</ul>
    <div class="lact">${btn('names', 'Set staff names', '', '', 'users')}${extra.login()}</div><p class="note">Demo with sample orders and hospitals. The PIN keeps people in their own screen, but it is not real security yet.</p>`;
}
function showPin(text, bad) {
  const p = $('pins'), n = L.pin.length; p.classList.toggle('bad', !!bad); [...p.children].forEach((i, k) => i.classList.toggle('on', k < n));
  p.setAttribute('aria-label', n ? n + ' of 4 digits entered' : 'No digit entered'); $('dial').style.setProperty('--turn', n);
  const m = $('lm'); m.classList.toggle('bad', !!bad); if (m.textContent !== text) m.textContent = text;
}
export async function pressKey(k, enter) {
  const n = L.name; if (!n || S.me || L.busy) return;
  const wait = (L.until[n] || 0) - Date.now(); if (wait > 0) return showPin('Too many wrong tries. Wait ' + Math.ceil(wait / 1000) + ' seconds.', true);
  if (k === 'del') L.pin = L.pin.slice(0, -1); else if (L.pin.length < 4) L.pin += k;
  showPin(pinHint()); if (L.pin.length < 4) return;
  L.busy = true; const ok = S.pins[n] ? await hash(n, L.pin) === S.pins[n] : L.pin === FIRST_PIN;
  if (!calm.matches) await new Promise((r) => { setTimeout(r, 160); });   // lets the last dot fill
  L.busy = false; if (L.name !== n) return; L.pin = '';
  if (ok) { L.bad[n] = 0; L.name = ''; return enter({ role: L.role, name: n }); }
  L.bad[n] = (L.bad[n] || 0) + 1; const stop = L.bad[n] >= 5; if (stop) { L.bad[n] = 0; L.until[n] = Date.now() + 30000; }
  showPin(stop ? 'Too many wrong tries. Wait 30 seconds.' : 'Wrong PIN. Try again.', true);
}
