/* The screens: login, my tasks, dashboard and open lenses. */
import {
  $, S, STAFF, ROLE, TYPES, METHODS, LIMIT, FIRST_PIN, DAY, STEPS, DONE, OFFICE, esc, ini, me, role, now, iso, day, when, plural, srhT, no, isCons, consOut, daysOut, daysLeft, leftText, finishBy, srhUsed, twin, boxes, ready, isLate, byDue, noSby, missing, and, invs, payable, payBy, payLeft, payWorst, payLock, blocked, letterOpen, letterLeft, letterBy, payText, letterText, nLeft, settling, toCredit, toReplace, WAYS,
  openLenses, stepNo, waiting, evName, hash,
} from './core.js';
import { full, short, brief, modelNo } from './items.js';
import { icon, av, tag, btn, lensLine, lensList, groupLens, priceText, statusText, tone, ring, waited, wishLine, lateTag, calm } from './ui.js';
import { link, net, unsent, hello, login, saveLink } from './sync.js';
import { alerts } from './alerts.js';

export const wide = matchMedia('(min-width: 60rem)');

/* ---------- What each person has to do now ---------- */
const due = (l) => !l.follow || l.follow <= iso(now());
const toAsk = (x) => x.l.state === 'at' && due(x.l) && (isCons(x.o) ? daysOut(x.o) >= LIMIT.ask || daysLeft(x.o) <= LIMIT.soon : x.l.informed);
/* One card for each order, also when it has more than one standby lens. The longest waiting one decides what is late. */
const byOrder = (l) => orders(l).map((o) => { const all = l.filter((x) => x.o === o); return { ...all[0], ls: all.map((x) => x.l) }; });
const orders = (l) => [...new Set(l.map((x) => x.o))];
/* A list of groups: {title, list, card}. Groups with wait are only for information and are not counted. */
const sbyBtn = (o) => o.lenses.some(noSby) ? btn('sbyask', 'No standby in stock', o.uid, '', '', no(o)) : '';
const billNo = (e) => esc(e.no) + ', pay by ' + day(payBy(e)) + (e.why ? '<br>Office: ' + esc(e.why) : '');
const dueTag = (n) => tag(nLeft(n), n < 0 ? 'r' : n <= LIMIT.near ? 'a' : '');
/* One payment can cover several orders. It is one card. */
const payments = () => { const m = new Map(); S.orders.forEach((o) => payable(o).forEach((e) => { if (e.p) m.set(e.p.g, [...(m.get(e.p.g) || []), { o, e }]); })); return [...m.values()]; };
function tasks(r, n) {
  const by = (s) => S.orders.filter((o) => o.status === s).reverse().sort(byDue), op = openLenses().sort((a, b) => a.l.since - b.l.since), g = [];
  const add = (title, list, card, wait) => { if (list.length) g.push({ title, list, card, wait }); };
  const held = (o) => `${tag('On hold', 'a')}${o.hold.ask ? 'No standby in stock. Waiting for the answer of ' + esc(o.owner) : esc(o.hold.reason) + ', expected ' + day(o.hold.date)}`, some = (o, s) => o.lenses.filter((l) => l.state === s);
  if (r === 'sales') {
    const my = (o) => o.owner === n, askCons = orders(op.filter((x) => my(x.o) && isCons(x.o) && toAsk(x)));
    add('Rejected by office', by('rejected').filter((o) => my(o) && !o.seen), (o) => orderCard(o, esc(o.events.at(-1).note), btn('again', 'Correct and order again', o.uid, 'p', '', no(o)) + btn('seen', 'OK', o.uid, '', '', no(o)), 'r'));
    const open = S.orders.filter(my), toPay = open.filter((o) => payable(o).some((e) => !e.p && (e.why || payLeft(e) <= LIMIT.near))).sort((a, b) => payWorst(a) - payWorst(b)), pays = (c) => (o) => orderCard(o, payable(o).filter((e) => !e.p).map(billNo).join('<br>'), btn('pay', 'Add payment', o.uid, 'p', 'receipt', no(o)), c, o.lenses, dueTag(payWorst(o)));
    add('Payment overdue: new orders are locked', toPay.filter((o) => payWorst(o) < 0), pays('r'));
    add('No standby in stock: what to do?', by('hold').filter((o) => my(o) && o.hold.ask), (o) => orderCard(o, 'Not in stock: ' + esc(and(missing(o).map(brief))) + (o.hold.exp ? '. It can come on ' + day(o.hold.exp) : ''), btn('sbyans', 'Decide now', o.uid, 'p', '', no(o)), 'a'));
    add('Consignment: used or not?', askCons.sort((a, b) => daysLeft(a) - daysLeft(b)), (o) => orderCard(o, `Finish by ${day(finishBy(o))}`, btn('reply', 'Used or not?', o.uid, 'p', '', no(o)), '', some(o, 'at')));
    add('Standby lens: used or not?', byOrder(op.filter((x) => my(x.o) && !isCons(x.o) && toAsk(x))), (x) => lensCard(x, btn('reply', 'Used or not?', x.o.uid, 'p', '', no(x.o))));
    add('Did it reach the hospital?', by('dispatched').filter((o) => my(o) && o.ship.method !== 'hand'), (o) => orderCard(o, METHODS[o.ship.method] + ', ' + esc(o.ship.pod ? 'POD ' + o.ship.pod : o.ship.bus), btn('deliver', 'Mark delivered', o.uid, 'p', '', no(o))));
    add('Payment due soon', toPay.filter((o) => payWorst(o) >= 0), pays(''));
    const letters = open.filter(letterOpen).sort((a, b) => letterLeft(a) - letterLeft(b)), letter = (o) => orderCard(o, `Give the feedback letter to the office by ${day(letterBy(o))}.${letterLeft(o) < 0 ? ' You cannot order a new sample before that.' : ''}`, '', letterLeft(o) < 0 ? 'r' : '', o.lenses, dueTag(letterLeft(o)));
    add('Feedback letter to office', letters.filter((o) => letterLeft(o) <= LIMIT.near), letter);
    add('Return not accepted', open.filter((o) => o.lenses.some((l) => l.no)), (o) => orderCard(o, esc(o.lenses.find((l) => l.no).no), btn('retseen', 'OK', o.uid, 'p', '', no(o)), 'r', o.lenses.filter((l) => l.no)));
    add('Send the return by courier', orders(op.filter((x) => my(x.o) && x.l.state === 'rsend')), (o) => orderCard(o, '', btn('retsent', 'Enter courier details', o.uid, 'p', 'truck', no(o)), '', some(o, 'rsend')));
    add('Bring the return to the office', orders(op.filter((x) => my(x.o) && x.l.state === 'returning' && x.l.ret?.how === 'self')), (o) => orderCard(o, 'The office scans the box when you hand it over', '', '', o.lenses.filter((l) => l.state === 'returning')));
    add('Order the replacement', open.filter((o) => o.lenses.some(toReplace)), (o) => orderCard(o, 'The office accepted a replacement', btn('replace', 'Order it now', o.uid, 'p', '', no(o)), '', o.lenses.filter(toReplace)));
    add('On hold in office', by('hold').filter((o) => my(o) && !o.hold.ask), (o) => orderCard(o, held(o), (missing(o).length ? btn('sbyans', 'Change answer', o.uid, '', '', no(o)) : '') + btn('cancel', 'Cancel order', o.uid, 'd', '', no(o))), true);
    add('Consignment at hospitals', orders(op.filter((x) => my(x.o) && isCons(x.o) && x.l.state === 'at')).filter((o) => !askCons.includes(o)), (o) => orderCard(o, `Finish by ${day(finishBy(o))}`, btn('reply', 'Used or not?', o.uid, '', '', no(o)), '', some(o, 'at')), true);
    add('Return waits for the office', orders(op.filter((x) => my(x.o) && x.l.state === 'rask')), (o) => orderCard(o, '', '', '', some(o, 'rask')), true);
    add('Feedback letters later', letters.filter((o) => letterLeft(o) > LIMIT.near), letter, true);
  }
  if (r === 'office') {
    add('New orders to check', by('ordered'), (o) => {
      const u = srhUsed(o), w = twin(o), lock = blocked(o) && payLock(o), t = [lock && `<b class="ans">URGENT, but the customer is locked: ${esc(lock.e.no)}, ${nLeft(-lock.n)}. ${esc(o.lock.why)}</b>`, o.rep && tag('Replaces ' + esc(o.rep) + ', no payment', 'g'), o.isNew && tag('New customer', 'a'), u && tag('SRH also in ' + no(u), 'r'), w && tag('Same as ' + no(w), 'a'), o.sby && `<b class="ans">${esc(o.sby)}</b>`, esc(o.note)].filter(Boolean).join('');
      return orderCard(o, t, (lock ? btn('allow', 'Allow this order', o.uid, 'p', '', no(o)) : btn('confirm', 'Confirm', o.uid, 'p', 'check', no(o)) + btn('hold', 'Hold', o.uid, '', '', no(o))) + btn('reject', 'Reject', o.uid, 'd', '', no(o)) + (lock ? '' : sbyBtn(o)), lock ? 'r' : '');
    });
    add('Scan and bill', by('confirmed'), (o) => { const c = o.lenses.filter(ready).length; return orderCard(o, [o.sby && `<b class="ans">${esc(o.sby)}</b>`, c && c + ' of ' + o.lenses.length + ' done'].filter(Boolean).join(''), btn('bill', 'Scan and bill', o.uid, 'p', 'scan', no(o)) + sbyBtn(o)); });
    const used = op.filter((x) => x.l.state === 'used');
    add('Used lenses to bill', orders(used).flatMap((o) => ['commercial', 'sample'].map((as) => ({ o, as, ls: used.filter((x) => x.o === o && (x.l.as || 'commercial') === as).map((x) => x.l) }))).filter((x) => x.ls.length), ({ o, as, ls }) => orderCard(o, `${as === 'sample' ? 'Bill as sample, ' + esc(srhT(ls[0].srh)) : 'Bill as commercial, ' + esc([...new Set(ls.map(priceText))].map((t) => t[0].toLowerCase() + t.slice(1)).join(', '))}<br>Serial ${ls.map((l) => esc(l.sn)).join(', ')}`, btn('usedbill', 'Add invoice number', o.uid + '/' + as, 'p', 'receipt', no(o)), '', ls));
    add('Tell the salesperson about standby', byOrder(op.filter((x) => x.u.role === 'office' && x.l.state === 'at' && x.u.d >= LIMIT.remind)), (x) => lensCard(x, btn('inform', 'Inform ' + esc(x.o.owner), x.o.uid, 'p', 'bell', no(x.o))));
    add('Payments to check', payments(), (l) => orderCard(l[0].o, `${l.map((x) => esc(x.e.no)).join(', ')}<br>Reference ${esc(l[0].e.p.ref)}`, btn('paycheck', 'Check payment', l[0].e.p.g, 'p', 'eye', no(l[0].o)), '', l[0].o.lenses, dueTag(Math.min(...l.map((x) => payLeft(x.e))))));
    add('Returns to check', orders(op.filter((x) => x.l.state === 'rask')), (o) => { const l = some(o, 'rask')[0]; return orderCard(o, `${l.ret.k === 'damage' ? tag('Damage', 'r') : ''}${esc(l.ret.why)}`, btn('retcheck', 'Check return', o.uid, 'p', 'eye', no(o)), '', some(o, 'rask')); });
    add('Credit note to make', S.orders.filter((o) => o.lenses.some(toCredit)), (o) => orderCard(o, 'The lens is back in the office', btn('credit', 'Credit note or replacement', o.uid, 'p', 'receipt', no(o)), '', o.lenses.filter(toCredit)));
    add('Feedback letters', S.orders.filter(letterOpen).sort((a, b) => letterLeft(a) - letterLeft(b)), (o) => orderCard(o, `${esc(o.owner)} must give it by ${day(letterBy(o))}`, btn('letter', 'Feedback submitted', o.uid, 'p', 'check', no(o)), letterLeft(o) < 0 ? 'r' : '', o.lenses, dueTag(letterLeft(o))), true);
    add('On hold', by('hold'), (o) => orderCard(o, held(o), btn('confirm', 'Stock is ready, confirm', o.uid, 'p', '', no(o)) + btn('reject', 'Reject', o.uid, 'd', '', no(o))), true);
  }
  if (r === 'delivery') {
    const one = (o) => o.deliv === n;
    add('Check, pack and dispatch', by('invoiced').filter((o) => o.pack === n), (o) => orderCard(o, esc(o.doc.kind + ' ' + o.doc.no) + (one(o) ? '' : `<br>After packing, give to <b>${esc(o.deliv)}</b>`), btn('dispatch', one(o) ? 'Scan and dispatch' : 'Scan and pack', o.uid, 'p', 'scan', no(o))));
    add('Packed and ready for you', by('packed').filter(one), (o) => orderCard(o, 'Packed by ' + esc(o.pack), btn('dispatch', 'Take and dispatch', o.uid, 'p', 'box', no(o))));
    add('Deliver by hand', by('dispatched').filter((o) => one(o) && o.ship.method === 'hand'), (o) => orderCard(o, '', btn('deliver', 'Mark delivered', o.uid, 'p', '', no(o))));
    add('Collect from hospital', op.filter((x) => x.l.state === 'collect' && x.u.who === n), (x) => lensCard(x, btn('collect', 'Scan to collect', x.o.uid + '/' + x.l.sn, 'p', 'scan', no(x.o))));
    add('Give these to the office', op.filter((x) => x.l.state === 'collected' && x.u.who === n), (x) => lensCard(x, '', 'The office scans it when you hand it over'), true);
    add('Coming to you', by('invoiced').filter((o) => one(o) && o.pack !== n), (o) => orderCard(o, esc(o.pack) + ' is packing this now', ''), true);
  }
  return g;
}
export const countTasks = (r, n) => tasks(r, n).reduce((a, g) => a + (g.wait ? 0 : g.list.length), 0);

/* ---------- Cards ---------- */
let names = new Set();                          // every card needs its own name for the list animation
const key = (k) => { k = k.replace(/[^\w-]+/g, '-'); let n = k, i = 2; while (names.has(n)) n = k + '_' + i++; names.add(n); return n; };
const cardTop = (o, right) => `<div class="ch"><h3><button type="button" class="cover" data-a="open" data-id="${o.uid}">${esc(o.hospital)}</button></h3>${right}<p class="sm mut">`;
/* Prices are for the office and for the salesperson of the order */
export const seesPrice = (o) => role() === 'office' || (role() === 'sales' && o.owner === me());
const left = (o) => tag(leftText(o), daysLeft(o) < 0 ? 'r' : daysLeft(o) <= LIMIT.soon ? 'a' : '');
const orderCard = (o, info, acts, c = '', ls = o.lenses, right = '') => `<li class="card" style="--k:${key('o-' + o.uid)}">${cardTop(o, right || (consOut(o) ? left(o) : settling(o) ? '' : waited(o.events.at(-1).t)))}${no(o)}, ${TYPES[o.type].toLowerCase()} order by ${esc(o.owner)}</p>${o.type === 'sample' ? tag(o.srh ? esc(srhT(o.srh)) : 'SRH number missing', o.srh ? '' : 'r') : ''}</div>${wishLine(o)}${lensList(ls, seesPrice(o) && ls === o.lenses)}${info && `<p class="info ${c}">${info}</p>`}${acts && `<div class="acts">${acts}</div>`}</li>`;
const lensCard = (x, acts, info = '') => `<li class="card" style="--k:${key('l-' + x.l.sn)}">${cardTop(x.o, lateTag(x.u))}${no(x.o)}, order by ${esc(x.o.owner)}</p></div>${(x.ls || [x.l]).map((l) => lensLine(l, 1, 'Serial ' + esc(l.sn))).join('')}${info && `<p class="info">${info}</p>`}${acts && `<div class="acts">${acts}</div>`}</li>`;
const group = (g) => `<section class="group"><h2 style="--k:${key('h-' + g.title)}">${g.title} <span>${g.list.length}</span></h2><ul>${g.list.map(g.card).join('')}</ul></section>`;
const lens = '<svg aria-hidden="true"><use href="#i-lens"/></svg>';

function vTodo() {
  const t = tasks(role(), me()), work = t.some((g) => !g.wait);
  const quick = role() === 'office' ? `<button type="button" class="quick" data-a="back"><span class="qi">${icon('scan')}</span><span><b>Lens came back?</b><small>Scan the box to close it</small></span>${icon('chev')}</button>` : role() === 'sales' ? `<button type="button" class="quick" data-a="retpick"><span class="qi">${icon('undo')}</span><span><b>Return a billed lens</b><small>Not used, or damaged</small></span>${icon('chev')}</button>` : '';
  const ask = OFFICE && alerts() === 'off' && !link.later ? `<section class="card askon"><span class="qi">${icon('bell')}</span><div><h2>Turn on alerts</h2><p>You see new work at once, also when the app is closed.</p></div><div class="acts">${btn('alertson', 'Turn on', '', 'p')}${btn('alertslater', 'Not now')}</div></section>` : '';
  return ask + quick + (work ? '' : `<div class="empty${t.length ? ' low' : ''}">${t.length ? '' : lens}<b>${OFFICE && !S.e ? 'Loading the orders…' : 'Nothing to do now'}</b><p>${role() === 'sales' ? 'Tap New order when a hospital needs a lens.' : 'New work appears here by itself.'}</p></div>`) + (t.length ? `<div class="cols">${t.map(group).join('')}</div>` : '');
}

/* ---------- Dashboard: numbers, search, and one line for every order ---------- */
export const view = { q: '', n: 40, old: [], oldQ: '' };   // the search text is not saved
const isMine = (o) => o.owner === me() || o.pack === me() || o.deliv === me() || o.lenses.some((l) => l.collector === me());
const FILTER = { run: ['Running', (o) => !DONE.includes(o.status) && !settling(o)], late: ['Late', isLate], cons: ['Consignment', consOut], pay: ['Unpaid', (o) => payable(o).length > 0], letter: ['Letters', letterOpen], done: ['Finished', (o) => DONE.includes(o.status)] };
const pool = () => S.mine ? S.orders.filter(isMine) : S.orders;
function vBoard() {
  if (!FILTER[S.filter] || (role() === 'delivery' && ['pay', 'letter'].includes(S.filter))) S.filter = 'run'; const all = pool();
  return `<div class="tiles" role="group" aria-label="Which orders">${Object.entries(FILTER).filter(([k]) => role() !== 'delivery' || !['pay', 'letter'].includes(k)).map(([k, [t, f]]) => { const n = all.filter(f).length; return `<button type="button" class="${k === 'late' && n ? 'bad' : ''}" data-a="filter" data-id="${k}" aria-pressed="${S.filter === k}"><b>${n}</b><span>${t}</span></button>`; }).join('')}</div>
  <search><div class="find">${icon('search')}<input id="find" type="search" enterkeyhint="search" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="Hospital, serial, invoice, lens" aria-label="Search all orders by hospital, serial number, invoice, model number, SRH or POD number" value="${esc(view.q)}"></div></search>
  <div class="tools"><p id="found" aria-live="polite"></p>${role() === 'office' ? '' : `<label class="tick"><input type="checkbox" id="mine"${S.mine ? ' checked' : ''}>Only mine</label>`}</div><div id="list"></div>`;
}
/* The words of an order that can be searched: [name, value, is it already shown in the list?] */
const words = (o) => [['', no(o), 1], ['', o.hospital, 1], ['Customer', o.cust?.code], ['Salesperson', o.owner], ['', TYPES[o.type], 1], ['SRH', o.srh], [o.doc?.kind, o.doc?.no], ['Packing', o.pack], ['Delivery', o.deliv], ['POD', o.ship?.pod], ['Bus', o.ship?.bus], ...o.lenses.flatMap((l) => [['', full(l), 1], ['', modelNo(l), 1], ['Serial', l.sn], ['LOT', l.lot], ['Invoice', l.inv], ['SRH', l.srh], ['Credit note', l.ret?.no]]), ...invs(o).filter((e) => e.p).map((e) => ['Payment', e.p.ref])].filter((w) => w[1]);
const what = (o) => { const g = groupLens(o.lenses.filter((l) => l.kind === 'order').map((l) => ({ ...l, price: null }))); return g.length > 3 ? boxes(o) : g.map((l) => (l.n > 1 ? l.n + ' × ' : '') + short(l)).join(', '); };
const ORDER = { cons: (a, b) => daysLeft(a) - daysLeft(b), pay: (a, b) => payWorst(a) - payWorst(b), letter: (a, b) => letterLeft(a) - letterLeft(b) };
export function drawList() {
  const q = view.q.trim().toLowerCase(), hit = (o) => words(o).find((w) => String(w[1]).toLowerCase().includes(q)), all = q ? S.orders.concat(view.oldQ === q ? view.old : []).filter(hit) : pool().filter(FILTER[S.filter][1]);
  const l = all.sort((a, b) => !q && ORDER[S.filter] ? ORDER[S.filter](a, b) : b.events.at(-1).t - a.events.at(-1).t), some = l.slice(0, view.n), w = (o) => q && hit(o);
  $('found').textContent = q ? plural(l.length, 'order') + ' found' : FILTER[S.filter][0] + ': ' + plural(l.length, 'order');
  $('list').innerHTML = (some.length ? wide.matches ? table(some) : cards(some, w) : `<div class="empty">${lens}<b>${q ? 'No order found' : 'No orders here'}</b>${q ? '<p>Check the spelling, or search by serial or invoice number.</p>' : ''}</div>`)
    + (l.length > some.length ? btn('moreorders', `Show ${plural(Math.min(40, l.length - some.length), 'more order')}`, '', 'w') : OFFICE && q.length > 2 && view.oldQ !== q ? btn('older', 'Search older orders too', '', 'w', 'search') : '');
  paint(q);
}
const cards = (l, w) => {
  const today = iso(now()), yest = iso(now() - DAY); let last = '';
  return `<div class="olist">${l.map((o) => {
    const d = iso(o.events.at(-1).t), t = view.q || ORDER[S.filter] ? '' : d === today ? 'Today' : d === yest ? 'Yesterday' : 'Earlier', x = w(o), late = isLate(o), c = late ? 'stop' : tone(o);
    const head = !t || t === last ? '' : `<h2>${last = t}</h2>`;
    return `${head}<button type="button" class="orow ${c}" data-a="open" data-id="${o.uid}">${ring(o, stepNo(o) + 1)}<span><b>${esc(o.hospital)}</b><span class="sm mut">${no(o)}, ${TYPES[o.type].toLowerCase()}, ${esc(what(o))}</span><span class="st">${S.filter === 'pay' && !view.q ? `<span>${esc(payText(o))}</span>` : S.filter === 'letter' && !view.q ? `<span>${esc(letterText(o))}</span>` : `${statusText(o)}. <span>${esc(waiting(o))}</span>`}</span>${wishLine(o).replace(/^<p|p>$/g, (m) => m.replace('p', 'span'))}${x && !x[2] ? `<span class="sm">${esc((x[0] ? x[0] + ' ' : '') + x[1])}</span>` : ''}</span>${icon('chev')}</button>`;
  }).join('')}</div>`;
};
/* On a computer: one row for each order, one column for each step */
const COLS = ['confirmed', 'invoiced', 'dispatched', 'delivered'];
const cell = (o, k) => { const e = o.events.findLast((x) => x.k === k); return e ? `<time datetime="${new Date(e.t).toISOString()}">${when(e.t)}</time>${e.who ? `<small>${esc(e.who)}</small>` : ''}` : '<span class="mut">–</span>'; };
const table = (l) => `<div class="tab" tabindex="0" role="region" aria-label="Orders, scroll to see all steps"><table><thead><tr><th scope="col">Order</th><th scope="col">Items</th><th scope="col">Now</th><th scope="col">Ordered</th>${COLS.map((k) => `<th scope="col">${k === 'invoiced' ? 'Billed' : k === 'dispatched' ? 'Dispatched' : STEPS.find((s) => s[0] === k)[1]}</th>`).join('')}</tr></thead><tbody>${l.map((o) => {
  const late = isLate(o), c = late ? 'r' : { done: 'g', wait: 'a', stop: 'r' }[tone(o)] || 'i2';
  return `<tr><th scope="row"><button type="button" class="cover" data-a="open" data-id="${o.uid}">${esc(o.hospital)}</button><small>${no(o)}, ${TYPES[o.type].toLowerCase()}</small></th><td>${esc(what(o))}</td><td>${tag(statusText(o), c)}<small>${DONE.includes(o.status) ? when(o.events.at(-1).t) : esc(S.filter === 'pay' && !view.q ? payText(o) : S.filter === 'letter' && !view.q ? letterText(o) : waiting(o))}</small>${wishLine(o)}</td><td>${cell(o, 'ordered')}</td>${COLS.map((k) => `<td>${cell(o, k)}${k === 'invoiced' && o.doc ? `<small>${esc(o.doc.kind + ' ' + o.doc.no)}</small>` : ''}</td>`).join('')}</tr>`;
}).join('')}</tbody></table></div>`;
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
  if (!op.length) return `<div class="empty">${lens}<b>No lens is open</b><p>Every lens is billed or returned.</p></div>`;
  const parts = [['Late', 2, 'var(--late)'], ['Soon late', 1, 'var(--soon)'], ['On time', 0, 'var(--fine)']].map(([t, v, c]) => [t, op.filter((x) => x.u.late === v).length, c]).filter((p) => p[1]);
  const sum = `<div class="card sumup"><div class="stack" aria-hidden="true">${parts.map((p) => `<i style="--n:${p[1]};--c:${p[2]}"></i>`).join('')}</div><ul class="legend">${parts.map((p) => `<li style="--c:${p[2]}"><b>${p[1]}</b> ${p[0]}</li>`).join('')}</ul></div>`;
  const out = S.orders.filter(consOut), cons = person ? '' : [...new Set(out.map((o) => o.hospital))].map((h) => {
    const l = out.filter((o) => o.hospital === h).flatMap((o) => o.lenses), c = (f) => l.filter(f).length;
    return `<section class="card nums"><h2>Consignment at ${esc(h)}</h2><dl>${[['Sent', l.length], ['Billed', c((x) => x.how && x.how !== 'returned')], ['Returned', c((x) => x.how === 'returned')], ['Still open', c((x) => x.state !== 'closed')]].map(([t, n]) => `<div><dt>${t}</dt><dd>${n}</dd></div>`).join('')}</dl></section>`;
  }).join('');
  const row = (x) => {
    const b = x.l.state === 'at' && x.o.owner === me() ? btn('reply', 'Used?', x.o.uid, 'p', '', no(x.o)) : x.l.state === 'at' && x.u.role === 'office' && role() === 'office' ? btn('inform', 'Inform', x.o.uid, 'p', '', no(x.o)) : '';
    return `<li class="lens"><button type="button" class="cover" data-a="open" data-id="${x.o.uid}"><span class="vh">Open ${no(x.o)}${x.l.sn ? ', serial ' + esc(x.l.sn) : ''}</span></button>${lensLine(x.l, 1, `${esc(person ? x.o.hospital : x.u.name)}<br>${esc(x.u.why)}`)}<div class="side">${lateTag(x.u)}${b}</div></li>`;
  };
  return `${sum}<div class="seg" style="--cols:2" role="group" aria-label="Sort by">${[['person', 'By person'], ['hospital', 'By hospital']].map(([k, t]) => `<button type="button" data-a="group" data-id="${k}" aria-pressed="${S.group === k}">${t}</button>`).join('')}</div>${cons}
  <div class="cols">${[...keys].sort((a, b) => (b[0] === myKey) - (a[0] === myKey)).map(([k, l]) => `<section class="group"><h2>${esc(k)}${k === me() ? ' (you)' : ''} <span>${l.length}</span></h2><ul class="list">${l.map(row).join('')}</ul></section>`).join('')}</div>`;
}

/* ---------- The frame around the screens ---------- */
export function drawNet() {
  const b = $('net'), n = unsent(), t = !OFFICE ? ['Demo', 'eye'] : net.off ? [n ? n + ' to send' : 'No internet', 'nocloud'] : net.busy || n ? ['Sending', 'cloud'] : ['Saved', 'cloudok'];
  if (b.dataset.t === t[0]) return; b.dataset.t = t[0]; b.classList.toggle('warn', OFFICE && net.off); b.innerHTML = icon(t[1]) + '<span>' + t[0] + '</span>';
}
export function render() {
  const inn = !!S.me; $('app').hidden = !inn; $('login').hidden = inn; document.title = 'Lens tracking';
  if (!inn) return drawLogin();
  const a = document.activeElement, had = $('page').contains(a) && [a.dataset.a, a.dataset.id, a.id];
  const op = openLenses(), n = countTasks(role(), me()), mine = op.filter((x) => (role() === 'office' ? x.u.role === 'office' : x.u.who === me())), late = mine.filter((x) => x.u.late === 2).length, tab = S.tab;
  $('av').textContent = ini(me()); $('wname').textContent = me(); $('wrole').textContent = ROLE[role()]; $('logout').hidden = OFFICE; drawNet();
  const head = tab === 'open' ? plural(op.length, 'open lens') : tab === 'orders' ? 'Dashboard' : n ? plural(n, 'task') + (role() === 'office' ? ' for the office' : ' for you') : 'All done';
  $('head').textContent = $('mini').textContent = head;
  const hold = S.orders.filter((o) => o.status === 'hold').length, wait = S.orders.filter((o) => o.status === 'ordered').length;
  $('sub').innerHTML = `<span>${tab === 'open' ? (op.length ? 'Not billed or returned yet' : 'Nothing is waiting') : tab === 'orders' ? [wait && plural(wait, 'new order'), hold && hold + ' on hold'].filter(Boolean).join(', ') || 'Tap an order to see its full history' : role() === 'office' ? 'Any office person can do these' : mine.length ? plural(mine.length, 'lens') + ' under your name' : 'No lens is under your name'}</span>${tab === 'todo' && late ? `<button type="button" class="pill" data-a="tab" data-id="open">${icon('alert')}${late} late</button>` : ''}`;
  document.querySelectorAll('.nav button').forEach((b) => { b.dataset.id === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
  $('count').hidden = !n; $('count').textContent = n; if (n) document.title = `(${n}) Lens tracking`;
  $('fab').hidden = role() !== 'sales' || tab === 'open';
  names = new Set(); $('page').innerHTML = { todo: vTodo, orders: vBoard, open: vOpen }[tab]() + (S.skew && !OFFICE ? `<p class="foot">Demo clock: ${when(now())}</p>` : '');
  if (tab === 'orders') drawList();
  if (had) ([...$('page').querySelectorAll('[data-a], [id]')].find((x) => had[2] ? x.id === had[2] : x.dataset.a === had[0] && x.dataset.id === had[1]) || $('head')).focus({ preventScroll: true });
  const badge = n ? navigator.setAppBadge?.(n) : navigator.clearAppBadge?.(); badge?.catch(() => {});
}

/* ---------- Login ---------- */
export const L = { role: 'sales', name: '', pin: '', one: '', bad: {}, until: {}, busy: false, staff: null, err: '' };
const hasPin = () => OFFICE ? L.staff.some((p) => p[0] === L.name && p[2]) : !!S.pins[L.name];
const pinHint = () => OFFICE ? hasPin() ? 'Enter your PIN' : L.one ? 'Type the same PIN again' : 'Choose a PIN with 4 digits' : hasPin() ? 'Enter your PIN' : 'First PIN is ' + FIRST_PIN;
export const extra = { login: () => '' };       // the install button, when the browser offers it
const people = () => OFFICE ? L.staff.filter((p) => p[1] === L.role).map((p) => p[0]) : STAFF[L.role];
/* The office app asks the Sheet for the names. They are not in the code of this public page. */
export async function loadNames() {
  L.err = ''; L.staff = null; drawLogin();
  try { const r = await hello(); if (r.error) throw Object.assign(new Error(), { code: r.error }); L.staff = r.staff; const last = S.who && r.staff.find((p) => p[0] === S.who); if (last) L.role = last[1]; } catch (e) { L.err = e.code === 'key' ? 'This office link is old. Ask the office for the new link.' : 'The office cannot be reached. Check the internet, then try again.'; }
  if (!S.me) drawLogin();
}
function drawLogin() {
  const p = $('lpanel'); $('dial').style.setProperty('--turn', L.pin.length); $('login').classList.toggle('at-pin', !!L.name);
  if (L.name) {
    p.innerHTML = `<div class="pinbox"><button type="button" class="lnk" data-a="lback">${icon('back')}All names</button>${av(L.name)}<h2 id="pinT" tabindex="-1">${esc(L.name)}</h2><p class="mut">${ROLE[L.role]}</p>
      <div class="pins" id="pins" role="img" aria-label="No digit entered">${'<i></i>'.repeat(4)}</div><p class="lm" id="lm" aria-live="polite">${pinHint()}</p>
      <div class="pad" role="group" aria-label="PIN">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button type="button" data-a="key" data-id="${n}">${n}</button>`).join('')}<span></span><button type="button" data-a="key" data-id="0">0</button><button type="button" class="flat" data-a="key" data-id="del" aria-label="Delete last digit">${icon('del')}</button></div></div>`;
    if (L.pin) showPin(pinHint()); return;
  }
  if (OFFICE && !L.staff) {
    p.innerHTML = `<div class="empty">${lens}<b>${L.err ? 'Not connected' : 'Connecting to the office…'}</b><p>${esc(L.err)}</p></div><div class="lact">${L.err ? btn('names2', 'Try again', '', 'p') : ''}${btn('demo', 'Open the demo')}</div>`; return;
  }
  p.innerHTML = `<div class="seg" role="group" aria-label="Your work">${Object.keys(ROLE).map((r) => `<button type="button" data-a="lrole" data-id="${r}" aria-pressed="${L.role === r}">${ROLE[r]}</button>`).join('')}</div>
    <h2 id="namesT" tabindex="-1">Who are you?</h2><ul class="names">${people().map((n) => { const c = OFFICE ? 0 : countTasks(L.role, n); return `<li><button type="button" data-a="lname" data-id="${esc(n)}">${av(n)}<b>${esc(n)}</b>${c ? tag(plural(c, 'task'), 'i2') : ''}${icon('chev')}</button></li>`; }).join('') || '<li class="mut">No names here yet. The office adds them in the Staff tab of its Sheet.</li>'}</ul>
    ${OFFICE ? `<div class="lact">${extra.login()}</div><p class="note">You log in once. This phone then stays yours. <button type="button" class="lnk in2" data-a="demo">Open the demo</button></p>`
      : `<div class="lact">${link ? btn('office', 'Open the office app', '', 'p') : ''}${btn('names', 'Set staff names', '', '', 'users')}${extra.login()}</div><p class="note">This is the demo, with sample orders and hospitals. Everything stays on this phone. ${link ? '' : '<button type="button" class="lnk in2" data-a="joinform">I have an office link</button>'}</p>`}`;
}
function showPin(text, bad) {
  const p = $('pins'), n = L.pin.length; p.classList.toggle('bad', !!bad); [...p.children].forEach((i, k) => i.classList.toggle('on', k < n));
  p.setAttribute('aria-label', n ? n + ' of 4 digits entered' : 'No digit entered'); $('dial').style.setProperty('--turn', n);
  const m = $('lm'); m.classList.toggle('bad', !!bad); if (m.textContent !== text) m.textContent = text;
}
export async function pressKey(k, enter) {
  const n = L.name; if (!n || S.me || L.busy) return;
  const wait = (L.until[n] || 0) - Date.now(); if (wait > 0) return showPin(wait > 9e4 ? 'Too many wrong tries. Wait ' + Math.ceil(wait / 6e4) + ' minutes.' : 'Too many wrong tries. Wait ' + Math.ceil(wait / 1000) + ' seconds.', true);
  if (k === 'del') L.pin = L.pin.slice(0, -1); else if (L.pin.length < 4) L.pin += k;
  showPin(pinHint()); if (L.pin.length < 4) return;
  L.busy = true; if (OFFICE) return officePin(n, enter);
  const ok = S.pins[n] ? await hash(n, L.pin) === S.pins[n] : L.pin === FIRST_PIN;
  if (!calm.matches) await new Promise((r) => { setTimeout(r, 160); });   // lets the last dot fill
  L.busy = false; if (L.name !== n) return; L.pin = '';
  if (ok) { L.bad[n] = 0; L.name = ''; return enter({ role: L.role, name: n }); }
  L.bad[n] = (L.bad[n] || 0) + 1; const stop = L.bad[n] >= 5; if (stop) { L.bad[n] = 0; L.until[n] = Date.now() + 30000; }
  showPin(stop ? 'Too many wrong tries. Wait 30 seconds.' : 'Wrong PIN. Try again.', true);
}
/* The Sheet checks the PIN. The first time a person chooses it, and types it twice. */
async function officePin(n, enter) {
  const pin = L.pin, again = (t, bad) => { L.busy = false; L.pin = ''; if (L.name === n) showPin(t, bad); };
  if (!hasPin()) { if (!L.one) { Object.assign(L, { one: pin, pin: '', busy: false }); setTimeout(() => { if (L.name === n && L.one === pin && !L.pin) showPin('Type the same PIN again'); }, 200); return; } if (L.one !== pin) { L.one = ''; return again('Not the same. Choose a PIN again.', true); } }
  showPin('Checking…'); let r; try { r = await login(n, pin, hasPin() ? 0 : 1); } catch { L.one = ''; return again('The office cannot be reached. Check the internet.', true); }
  L.one = ''; if (r.t) { L.busy = false; L.pin = L.name = ''; saveLink({ ...link, t: r.t }); return enter(r.me); }
  if (r.error === 'wait') L.until[n] = Date.now() + r.s * 1000;
  if (r.error === 'first') L.staff.find((p) => p[0] === n)[2] = 0;
  if (r.error === 'pin' && !hasPin()) L.staff.find((p) => p[0] === n)[2] = 1;   // the PIN was chosen on another phone meanwhile
  again({ wait: 'Too many wrong tries. Wait 10 minutes.', first: 'Choose a new PIN with 4 digits', pin: `Wrong PIN. ${r.left} ${r.left === 1 ? 'try' : 'tries'} left.`, key: 'This office link is old. Ask the office for the new link.' }[r.error] || 'The office did not answer. Try again.', r.error !== 'first');
}
