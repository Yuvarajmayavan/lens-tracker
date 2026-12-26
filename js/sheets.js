/* Everything that opens from below: the history of an order, forms and the scan steps. */
import {
  $, S, OFFICE, STAFF, ROLE, TYPES, HOLD, REJECT, STOP, METHODS, STEPS, FIRST_PIN, LIMIT, CHANGED, CAN, DAY, esc, me, role, now, iso, day, when, plural, and, span, srhT, no, find, allLenses, openLenses, save, run, create, look, team, canAssign, canUnconfirm, canStop,
  ready, duty, isOpen, isBox, isCons, stepNo, waiting, evName, docKind, billUsed, customers, boxes, daysOut, daysLeft, leftText, finishBy, consOut, isLate, dueOn, wanted, noSby, missing, RETURN, WAYS, invs, payable, payBy, payLeft, payLock, letterLock, letterLeft, letterOpen, blocked, nLeft, sameCust, settling, toCredit, toReplace, canReturn, readNames, useNames, hash,
} from './core.js';
import { items, item, isOvd, pw, cy, full, short, brief, modelNo, lensRows, addLenses, dropLens, readRows, sampleNo, findItem, codes } from './items.js';
import { thumb, fillPhotos, usage } from './photos.js';
import { openScan, gotCode, say } from './scan.js';
import {
  icon, av, tag, btn, lensLine, lensList, lensText, priceText, kindIcon, tone, statusText, ring, lateTag, wishLine, opts, errP, field, input, val, radio, seg, photoBox, pickField, mark, notWrong, check, sheet, finish, touched, form,
} from './ui.js';
import { openPick } from './pick.js';
import { countTasks, seesPrice, view } from './views.js';
import { link, net, unsent, ask } from './sync.js';
import { alerts, iPhone } from './alerts.js';

/* The office needs the SAP code of the customer for the bill */
const sap = (o) => role() === 'office' && o.cust?.code ? ', SAP code ' + esc(o.cust.code) : '';
const head = (o) => `${no(o)}, ${esc(o.hospital)}${sap(o)}`;
/* A form for one order. If the order changed meanwhile, on another phone for example, nothing is saved. */
function orderForm(o, s) {
  const n = o.events.length, { submit } = s;
  sheet({ sub: head(o), ...s, submit: () => { const c = find(o.uid); if (!c || c.events.length !== n) return finish(CHANGED); submit(c); } });
}
/* Does a step, saves it, closes the sheet and says what happened */
const step = (o, a, x, text) => { const why = run(o, a, x); save(); finish(why || (typeof text === 'function' ? text(o) : text)); };
const GST = [['without', 'Without GST'], ['with', 'With GST']], low = (t) => t[0].toLowerCase() + t.slice(1);
const go = (t, c = 'p') => `<button class="b w big ${c}">${t}</button>`;
const code = 'autocapitalize="characters" autocorrect="off" spellcheck="false" required';

/* ---------- Share. Prices are never in the message. ---------- */
export const share = { text: '' };
export const message = (o) => {
  const e = o.events.at(-1);
  return `*${no(o)}* ${TYPES[o.type]} order by ${o.owner}${o.srh ? '\n' + srhT(o.srh) : ''}\n${o.hospital}\n${lensText(o.lenses)}\nStatus: ${statusText(o)}${['closed', 'cancelled'].includes(o.status) ? '' : ' (' + waiting(o) + ')'}${o.doc ? '\n' + o.doc.kind + ': ' + o.doc.no : ''}${o.ship ? '\n' + METHODS[o.ship.method] + (o.ship.pod ? ', POD ' + o.ship.pod : '') : ''}${wanted(o) && dueOn(o) ? '\n' + wanted(o) : ''}${consOut(o) ? '\nFinish by ' + day(finishBy(o)) : ''}\n${when(e.t)}${e.who ? ' by ' + e.who : ''}`;
};
const shareRow = (txt, main) => { share.text = txt; return `<div class="acts"><a class="b ${main ? 'p' : ''}" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(txt)}">${icon('chat')}Share on WhatsApp</a>${btn('copy', 'Copy', '', '', 'copy')}</div>`; };

/* ---------- The full history of one order ---------- */
const stamp = (o, k, t) => no(o) + '_' + k + '_' + new Date(t).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ /g, '-');
const pics = (o, e) => e.k === 'invoiced' ? o.lenses.map((l) => thumb(l.photo, stamp(o, 'Label-' + l.sn, e.t))).join('') : ['pay'].includes(e.k) && !seesPrice(o) ? '' : thumb(e.photo, stamp(o, PIC[e.k] || (e.k === 'dispatched' ? (o.ship?.method === 'bus' ? 'Bus-slip' : 'POD') : e.k === 'delivered' ? 'Signed-copy' : 'Photo'), e.t));
const PIC = { pay: 'Payment', letter: 'Feedback-letter', retask: 'Customer-letter', retpic: 'Damaged-lens', retsent: 'Return-slip' };
/* What this person can do with this order now */
function next(o) {
  const r = role(), n = me(), s = o.status, out = [], id = o.uid, at = o.lenses.some((l) => l.state === 'at');
  if (r === 'sales' && o.owner === n) {
    if (s === 'rejected' && !o.seen) out.push(btn('again', 'Correct and order again', id, 'p big'));
    if (s === 'dispatched' && o.ship.method !== 'hand') out.push(btn('deliver', 'Mark delivered', id, 'p big'));
    if (s === 'hold' && missing(o).length) out.push(btn('sbyans', o.hold.ask ? 'Decide about the standby' : 'Change answer', id, o.hold.ask ? 'p big' : 'big'));
    if (at) out.push(btn('reply', 'Used or not used?', id, 'p big'));
    if (o.lenses.some((l) => l.state === 'rsend')) out.push(btn('retsent', 'Enter courier details', id, 'p big', 'truck'));
    if (o.lenses.some(toReplace)) out.push(btn('replace', 'Order the replacement', id, 'p big'));
    if (payable(o).some((e) => !e.p)) out.push(btn('pay', 'Add payment', id, settling(o) ? 'p big' : 'big', 'receipt'));
  }
  if (r === 'office') {
    if (blocked(o) && ['ordered', 'hold'].includes(s)) out.push(btn('allow', 'Allow this order', id, 'p big'), btn('reject', 'Reject', id, 'd big'));
    else if (s === 'ordered') out.push(btn('confirm', 'Confirm', id, 'p big', 'check'), btn('hold', 'Hold', id, 'big'), btn('reject', 'Reject', id, 'd big'));
    if (s === 'hold' && !blocked(o)) out.push(btn('confirm', 'Stock is ready, confirm', id, 'p big'), btn('reject', 'Reject', id, 'd big'));
    if (s === 'confirmed') out.push(btn('bill', 'Scan and bill', id, 'p big', 'scan'));
    [...new Set(payable(o).filter((e) => e.p).map((e) => e.p.g))].forEach((g) => out.push(btn('paycheck', 'Check payment', g, 'p big', 'eye')));
    if (o.lenses.some((l) => l.state === 'rask')) out.push(btn('retcheck', 'Check return', id, 'p big', 'eye'));
    if (o.lenses.some(toCredit)) out.push(btn('credit', 'Credit note or replacement', id, 'p big', 'receipt'));
    if (letterOpen(o)) out.push(btn('letter', 'Feedback submitted', id, 'p big', 'check'));
    if (['ordered', 'confirmed'].includes(s) && !blocked(o) && o.lenses.some(noSby)) out.push(btn('sbyask', 'No standby in stock', id, 'big'));
    ['commercial', 'sample'].filter((as) => o.lenses.some((l) => l.state === 'used' && (l.as || 'commercial') === as)).forEach((as) => out.push(btn('usedbill', as === 'sample' ? 'Bill used sample lens' : 'Bill used lens', id + '/' + as, 'p big', 'receipt')));
    if (o.lenses.some((l) => l.state === 'at' && l.kind === 'standby' && !l.informed)) out.push(btn('inform', 'Inform ' + esc(o.owner), id, 'p big', 'bell'));
    else if (at) out.push(btn('reply', 'Enter the hospital\'s reply', id, 'big'));
  }
  if (r === 'delivery') {
    if (s === 'invoiced' && o.pack === n) out.push(btn('dispatch', o.deliv === n ? 'Scan and dispatch' : 'Scan and pack', id, 'p big', 'scan'));
    if (s === 'packed' && o.deliv === n) out.push(btn('dispatch', 'Take and dispatch', id, 'p big', 'box'));
    if (s === 'dispatched' && o.ship.method === 'hand' && o.deliv === n) out.push(btn('deliver', 'Mark delivered', id, 'p big'));
    const l = o.lenses.find((x) => x.state === 'collect' && duty(o, x).who === n); if (l) out.push(btn('collect', 'Scan to collect', id + '/' + l.sn, 'p big', 'scan'));
  }
  return out.join('');
}
/* The invoices of an order: paid, waiting, or open until when */
const bills = (o) => { const l = invs(o), open = payable(o); return l.length ? `<section><h2>Payment</h2><ul class="det">${l.map((e) => { const n = payLeft(e), x = open.includes(e); return `<li class="lens"><span class="ln"><b>${esc(e.no)}</b><small>Invoice of ${day(e.d)}${x ? ', pay by ' + day(payBy(e)) : ''}${e.p ? '<br>Reference ' + esc(e.p.ref) : ''}${e.why ? '<br>Office: ' + esc(e.why) : ''}</small></span>${e.paid ? tag('Paid', 'g') : !x ? tag('Returned', 'g') : e.p ? tag('Office checks it', 'a') : tag(nLeft(n), n < 0 ? 'r' : n <= LIMIT.near ? 'a' : '')}</li>`; }).join('')}</ul>${role() === 'office' && open.length ? btn('paid', 'Mark as paid', o.uid) : ''}</section>` : ''; };
const HOW = { sold: 'Sold', 'sample given': 'Sample given', invoiced: 'Billed', returned: 'Returned', 'not sent': 'Not sent' };
export function detail(id) {
  const o = find(id) || view.old.find((x) => x.uid === id); if (!o) return; const r = role(), last = o.events.at(-1), late = isLate(o), c = late ? 'stop' : tone(o), n = stepNo(o) + 1, stop = tone(o) === 'stop', acts = find(id) ? next(o) : '';
  const name = (k) => k === 'dispatched' && o.pack !== o.deliv ? 'Dispatched' : evName(o, k), main = [...STEPS.map((s) => s[0]), 'packed'];
  const line = (e, i) => {
    const gap = i ? e.t - o.events[i - 1].t : 0, k = e.k, text = i ? e.note : lensText((o.was || o.lenses).map((l) => ({ ...l, sn: '' }))) + (wanted(o) ? '\n' + wanted(o) : '') + (o.note ? '\nNote: ' + o.note : ''), cls = k === 'closed' ? 'end' : ['rejected', 'cancelled', 'wrong'].includes(k) ? 'stop' : main.includes(k) ? 'main' : 'side';
    return `<li class="${cls}"><span class="dot">${icon(kindIcon(k, k === 'dispatched' ? o.ship?.method : ''))}</span><div class="tx"><b>${name(k)}</b><p><time datetime="${new Date(e.t).toISOString()}">${when(e.t)}</time>${e.who ? ', ' + esc(e.who) : ''}${gap > 6e4 ? `, after ${span(gap)}` : ''}</p>${text ? `<p class="nt">${esc(text)}</p>` : ''}<div class="pics">${pics(o, e)}</div></div></li>`;
  };
  const rest = stop ? [] : STEPS.slice(stepNo(o) + 1).map((s) => `<li class="todo"><span class="dot">${icon(kindIcon(s[0]))}</span><div class="tx"><b>${name(s[0])}</b></div></li>`), price = seesPrice(o);
  const lensRow = (l) => {
    const u = isOpen(l) && duty(o, l), more = [l.sn && 'Serial ' + esc(l.sn), l.expiry && 'Expiry ' + esc(l.expiry), l.lot && isOvd(l) && 'LOT ' + esc(l.lot), l.eye && 'Checked by eye', price && l.price != null && priceText(l), u ? `Now with ${esc(u.name)}: ${esc(u.why)}` : l.inv && 'Invoice ' + esc(l.inv), l.srh && esc(srhT(l.srh)), l.ret && (l.ret.k === 'damage' ? 'Damage: ' : 'Return: ') + esc(l.ret.why) + (l.ret.set ? l.ret.set === 'replace' ? ', replacement' : l.ret.no ? ', credit note ' + esc(l.ret.no) : '' : ''), l.gal && 'Photo from gallery'].filter(Boolean);
    return `<li class="lens">${lensLine(l, 1, more.join('<br>') || (isOvd(l) ? l.ok ? 'Counted' : 'Not counted yet' : 'Not scanned yet'))}${u ? lateTag(u) : l.how ? tag(HOW[l.how] || esc(l.how), 'g') : ''}</li>`;
  };
  const scanned = o.lenses.some(ready), out = consOut(o), days15 = out ? `<div class="meter ${daysLeft(o) < 0 ? 'r' : daysLeft(o) <= LIMIT.soon ? 'a' : ''}"><p><b>${daysLeft(o) < 0 ? esc(leftText(o)) : daysOut(o) ? `Day ${daysOut(o)} of ${LIMIT.cons}` : 'Dispatched today'}</b><span>Finish by ${day(finishBy(o))}</span></p><progress max="${LIMIT.cons}" value="${Math.min(LIMIT.cons, daysOut(o))}" aria-label="Days since dispatch"></progress></div>` : '';
  sheet({
    title: esc(o.hospital), sub: `${no(o)}, ${TYPES[o.type].toLowerCase()} order by ${esc(o.owner)}${sap(o)}`,
    body: `<div class="now ${c}">${ring(o, stop || tone(o) === 'wait' ? 1 : n, 'lg', stop ? 'Stopped' : `Step ${n} of 6`)}<div><b>${statusText(o)}</b><p>${esc(waiting(o))}</p>${['closed', 'cancelled', 'rejected'].includes(o.status) ? '' : `<p>${span(now() - last.t)} at this step</p>`}</div></div>${wishLine(o)}${days15}
      ${o.type === 'sample' ? `<p>${tag(o.srh ? esc(srhT(o.srh)) : 'SRH number missing', o.srh ? '' : 'r')}</p>` : ''}
      <section><h2>Full history</h2><ol class="tl">${o.events.map(line).concat(rest).join('')}</ol></section>
      ${scanned ? `<section><h2>Lenses</h2><ul class="det">${o.lenses.map(lensRow).join('')}</ul></section>` : price && o.lenses.some((l) => l.price != null) ? `<section><h2>Price</h2>${lensList(o.lenses.filter((l) => l.price != null), true)}</section>` : ''}
      ${price && !stop ? bills(o) : ''}
      ${o.pack && !stop ? `<section><div class="hd"><h2>Delivery</h2>${r === 'office' && canAssign(o) ? `<button type="button" class="lnk" data-a="assign" data-id="${o.uid}">Change<span class="vh"> delivery person</span></button>` : ''}</div><div class="who2"><p>${o.pack === o.deliv ? `${av(o.pack)}<span>${esc(o.pack)}<small>Packs and delivers</small></span>` : `${av(o.pack)}<span>${esc(o.pack)}<small>Packs</small></span></p><p>${av(o.deliv)}<span>${esc(o.deliv)}<small>Delivers</small></span>`}</p></div></section>` : ''}
      ${o.ship && /^https:\/\//.test(o.ship.link || '') ? `<a class="b" target="_blank" rel="noopener" href="${esc(o.ship.link)}">${icon('link')}Open courier tracking</a>` : ''}
      ${shareRow(message(o))}
      ${r === 'sales' && o.owner === me() && o.lenses.some(canReturn) ? btn('ret', 'Return a billed lens', o.uid, '', 'undo') : ''}
      ${r === 'office' && canUnconfirm(o) ? btn('unconfirm', 'Undo confirm', o.uid, '', 'undo') : ''}${r === 'office' && canStop(o) ? btn('stop', o.status === 'dispatched' ? 'It came back, cancel order' : 'Cancel order', o.uid, 'd') : ''}${role() === 'sales' && o.owner === me() && ['ordered', 'hold', 'confirmed'].includes(o.status) ? btn('cancel', 'Cancel order', o.uid, 'd') : ''}`,
    foot: acts && `<div class="acts">${acts}</div>`,
  });
}

/* ---------- New order ---------- */
const num = (v) => (v < 0 ? '\u2212' : '') + Math.abs(v).toFixed(1), range = (a, b) => Array.from({ length: Math.max(0, (b - a) * 2 + 1) }, (_, i) => [a + i / 2, num(a + i / 2)]);
const POWERS = (x) => (x.to <= 10 ? [['\u22120.5 to \u221210', range(-10, -.5).reverse()], ['\u221210.5 to \u221225', range(x.from, -10.5).reverse()], ['0 and plus', range(0, x.to)]] : [['Most used', range(18, 25.5)], ['Lower', range(0, 17.5)], ['Higher', range(26, x.to)], ['Minus', range(x.from, -.5).reverse()]]).filter((g) => g[1].length);
const GRID = globalThis.CSS?.supports('appearance', 'base-select');   // else the phone shows its own list
const powerPick = (id, v, first, x, more = '') => `<select id="${id}" name="${id}" class="power${first === 'Select' ? '' : ' any'}" ${more}><option value="">${first}</option>${POWERS(x).map(([t, l]) => `<optgroup label="${t}">${GRID ? `<legend>${t}</legend>` : ''}${opts(l, v)}</optgroup>`).join('')}</select>`;
/* HFYD-05 – 1.0D: the model number and its cylinder in one line, where the maker has a number for each cylinder */
const cylPick = (id, v, first, x, more = '') => `<select id="${id}" name="${id}" ${more}><option value="">${first}</option>${opts((x.cyl || []).map((c) => [c, (x.coded ? x.no({ cyl: c }) + ' \u2013 ' : '') + cy(c)]), v)}</select>`;
let D = null;                                   // the order being written, also saved as a draft
export const draft = () => D;
const line = () => ({ i: '', power: '', cyl: '', size: '', axis: '', qty: 1, price: '', sb: 1, sp: '', sc: '' });   // sb: standby lenses for this lens, sp and sc: their power and cylinder when they differ
const blank = () => ({ type: 'commercial', srh: '', cust: null, isNew: false, nn: '', nc: '', items: [line()], price: 'default', gst: false, way: '', due: '', dt: '', note: '', urgent: false, uwhy: '', by: me() });
export function newOrder() { D = S.draft?.by === me() && S.draft.items?.every((i) => 'i' in i) ? { ...blank(), ...S.draft, items: S.draft.items.map((i) => ({ ...line(), ...i })) } : blank(); orderSheet(); }
export function orderAgain(id) {
  const o = find(id), m = new Map(); o.lenses.filter((l) => l.kind === 'order').forEach((l) => { const k = full(l) + l.price; m.has(k) ? m.get(k).qty++ : m.set(k, { ...line(), sb: 0, i: l.i, power: l.power ?? '', cyl: l.cyl || '', size: l.size || '', axis: l.axis || '', qty: l.n || 1, price: l.price ?? '' }); });
  const all = [...m.values()], own = all.some((i) => i.price !== '');
  o.lenses.filter((l) => l.kind === 'standby').forEach((l) => { const same = all.filter((i) => i.i === l.i && i.sb < i.qty), i = same.find((x) => x.power === l.power && (+x.cyl || 0) === (l.cyl || 0)) || same[0]; if (!i) return; i.sb++; if (l.power !== i.power) i.sp = l.power; if ((l.cyl || 0) !== (+i.cyl || 0)) i.sc = l.cyl; });
  D = { ...blank(), type: o.type, srh: o.srh, cust: o.isNew ? null : o.cust, isNew: o.isNew, nn: o.isNew ? o.cust.name : '', nc: o.isNew ? o.cust.city : '', items: all, price: own ? 'custom' : 'default', gst: o.lenses.some((l) => l.gst), way: o.way || '', due: o.due || '', note: o.note, from: o.uid }; orderSheet();
}
/* The replacement of a lens that came back damaged. It is a normal order, but without a payment, so the lock does not stop it. */
export function replace(id) {
  const o = find(id), ls = o.lenses.filter(toReplace), m = new Map(); if (!ls.length) return finish(CHANGED);
  ls.forEach((l) => { const k = full(l); m.has(k) ? m.get(k).qty++ : m.set(k, { ...line(), sb: 0, i: l.i, power: l.power ?? '', cyl: l.cyl || '', size: l.size || '', axis: l.axis || '' }); });
  D = { ...blank(), cust: o.cust, items: [...m.values()], rep: { uid: id, no: no(o), sn: ls.map((l) => l.sn) } }; orderSheet();
}
/* Why this order cannot be placed now: {pay} or {letter}, or nothing */
const custNow = () => D.isNew ? { hospital: [D.nn.trim().replace(/\s+/g, ' '), D.nc.trim().replace(/\s+/g, ' ')].filter(Boolean).join(', '), cust: {} } : D.cust ? { hospital: [D.cust.name, D.cust.city].filter(Boolean).join(', '), cust: D.cust } : null;
const lockNow = () => { if (D.rep) return null; const c = custNow(), letter = D.type === 'sample' && letterLock(me()), pay = c && payLock(c); return letter || pay ? { letter, pay } : null; };
let lockKey = '';
function drawLock() {
  const l = lockNow(), k = l ? (l.letter?.uid || '') + '|' + (l.pay ? l.pay.o.uid + l.pay.e.no + (l.pay.e.p ? 1 : 0) : '') : '', b = $('lock'); if (k !== lockKey || !b.dataset.on) {
    lockKey = k; b.dataset.on = 1; b.innerHTML = !l ? '' : `<div class="info r">${l.letter ? `<p><b>New samples are locked.</b> The feedback letter for ${no(l.letter)}, ${esc(l.letter.hospital)}, is ${nLeft(letterLeft(l.letter))}. Give it to the office first.</p>` : ''}${l.pay ? `<p><b>This customer is locked.</b> Invoice ${esc(l.pay.e.no)} is ${nLeft(-l.pay.n)}. ${l.pay.e.p ? 'The office is checking the payment.' : 'Add the payment first.'}</p>` : ''}</div>${l.pay && !l.pay.e.p ? btn('pay', 'Add payment', l.pay.o.uid, '', 'receipt') : ''}${l.pay && !l.letter ? `<label class="tick"><input type="checkbox" id="urgent"${D.urgent ? ' checked' : ''}>Urgent surgery: ask the office to allow this one order</label>${field('uwhy', 'Why is it urgent?', input('uwhy', D.uwhy, 'required'))}` : ''}`;
  }
  b.hidden = !l; if ($('uwhyF')) $('uwhyF').hidden = !D.urgent; const f = document.querySelector('#sheet .sf .p'); if (f) f.textContent = l?.pay && !l.letter && D.urgent ? 'Ask the office' : 'Place order';
}
const itemText = (x) => x.kind === 'ovd' || x.sizes ? [x.name, x.small] : [x.id, x.name];
const stepper = (id, v, min, max, d, i, k) => `<div class="step"><button type="button" data-a="less" data-id="${i}" data-k="${k}" aria-label="One less">${icon('minus')}</button><input id="${id}" name="${id}" ${d} type="number" inputmode="numeric" min="${min}" max="${max}" value="${esc(v)}" required><button type="button" data-a="more" data-id="${i}" data-k="${k}" aria-label="One more">${icon('plus')}</button></div>`;
const lineRow = (it, i) => {
  const x = item(it.i), on = !!it.i, iol = on && x.kind !== 'ovd', d = (k) => `data-line="${i}" data-k="${k}"`, [a, b] = on ? itemText(x) : ['', ''], cyl = x.cyl ? field('c' + i, 'Cylinder', cylPick('c' + i, it.cyl, 'Select', x, d('cyl') + ' required')) : '';
  return `<div class="line${x.coded ? ' coded' : ''}" role="group" aria-label="Item ${i + 1}">${pickField('m' + i, 'Lens or OVD', a, b, 'pickitem', i)}
  ${iol && x.sizes ? field('z' + i, 'Size', `<select id="z${i}" name="z${i}" ${d('size')} required><option value="">Select</option>${opts(x.sizes, it.size)}</select>`) : ''}${iol && x.coded ? cyl : ''}${iol ? field('p' + i, 'Power', powerPick('p' + i, it.power, 'Select', x, d('power') + ' required')) : ''}
  ${iol && x.cyl && !x.coded ? cyl : ''}${iol && x.axis ? field('a' + i, 'Axis', `<select id="a${i}" name="a${i}" ${d('axis')}><option value="">Not given</option>${opts(x.axis, it.axis)}</select>`, { opt: true }) : ''}
  ${field('q' + i, 'Quantity', stepper('q' + i, it.qty, 1, iol || !on ? 50 : 999, d('qty'), i, 'qty'))}
  ${iol ? field('s' + i, 'Standby', stepper('s' + i, it.sb, 0, 50, d('sb'), i, 'sb')) + field('sp' + i, 'Standby power', powerPick('sp' + i, it.sp, 'Same as lens', x, d('sp'))) + (x.cyl ? field('sc' + i, 'Standby cylinder', cylPick('sc' + i, it.sc, 'Same as lens', x, d('sc'))) : '') : ''}${D.items.length > 1 ? `<button type="button" class="ib x" data-a="delline" data-id="${i}" aria-label="Remove item ${i + 1}">${icon('x')}</button>` : ''}</div>`;
};
/* The amounts stand together under the price choice, one for each item */
export const drawLines = () => {
  $('lines').innerHTML = D.items.map(lineRow).join(''); $('prices').innerHTML = D.items.map((it, i) => field('r' + i, 'Price for 1 piece', `<span class="rs">${input('r' + i, it.price, `data-line="${i}" data-k="price" inputmode="decimal"`)}</span>`)).join('');
  notWrong($('lines')); notWrong($('prices')); fitOrder();
};
const isLens = (i) => i.i && !isOvd(i);
/* Shows only the fields this order needs, and the total */
export function fitOrder() {
  const cons = D.type === 'consignment', sby = cons ? 0 : D.items.filter(isLens).reduce((a, i) => a + (+i.sb || 0), 0), lenses = D.items.filter(isLens).reduce((a, i) => a + (+i.qty || 0), 0), ovds = D.items.filter((i) => i.i && isOvd(i)).reduce((a, i) => a + (+i.qty || 0), 0), own = D.type === 'commercial' && D.price === 'custom';
  $('srhF').hidden = D.type !== 'sample'; $('nnF').hidden = $('ncF').hidden = !D.isNew; $('consT').hidden = !cons; $('priceF').hidden = D.type !== 'commercial' || !!D.rep;
  $('customF').hidden = !own; $('dtF').hidden = D.due !== 'pick';
  D.items.forEach((it, i) => {
    const x = item(it.i), name = it.i ? x.kind === 'ovd' ? x.name : short({ i: it.i, cyl: +it.cyl || null, size: it.size, power: it.power === '' ? null : +it.power }) : 'Item ' + (i + 1);
    if (x.coded) $('m' + i).querySelector('b').textContent = modelNo({ i: it.i, cyl: +it.cyl });   // HFYD becomes HFYD-10 with the cylinder
    $('r' + i + 'F').querySelector('label').textContent = name + ', price for 1';
    if (!isLens(it)) return; $('s' + i + 'F').hidden = cons; $('sp' + i + 'F').hidden = cons || !(+it.sb > 0); if (x.cyl) $('sc' + i + 'F').hidden = cons || !(+it.sb > 0);
  });
  $('sum').textContent = and([lenses && plural(lenses, 'lens'), ovds && plural(ovds, 'OVD piece'), sby && sby + ' standby'].filter(Boolean)); drawLock(); if (!D.rep) S.draft = D; save();
}
/* The usual times, and "Pick date and time" for all others. A time that is over is not offered. */
const at = (days, h) => { const d = new Date(now()); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, h).getTime(); };
const dues = () => [[at(0, 13), 'Today, before 1 pm'], [at(0, 17), 'Today, before 5 pm'], [at(0, 20), 'Today, before 8 pm'], [at(1, 10), 'Tomorrow morning, before 10 am'], [at(1, 13), 'Tomorrow, before 1 pm'], [at(1, 17), 'Tomorrow, before 5 pm']].filter(([t]) => t > now() + 18e5);
const local = (t) => iso(t) + 'T' + new Date(t).toTimeString().slice(0, 5), dueOf = () => D.due === 'pick' ? new Date(D.dt).getTime() : +D.due;
function orderSheet() {
  if (D.due && D.due !== 'pick' && !dues().some(([t]) => t === +D.due)) { if (+D.due > now()) D.dt = local(+D.due); D.due = +D.due > now() ? 'pick' : ''; }
  const c = D.isNew ? ['New customer', ''] : D.cust ? [D.cust.name, [D.cust.city, D.cust.code].filter(Boolean).join(', ')] : ['', ''];
  sheet({
    title: D.rep ? 'Replacement order' : D.from ? 'Order again' : 'New order', sub: D.rep ? 'For ' + D.rep.no + '. There is no payment for this lens' : D.from ? 'Corrects ' + no(find(D.from) || {}) : '',
    body: `${D.rep ? `<p><b>${esc(D.cust.name)}</b>, ${esc(D.cust.city)}</p>${lensList(D.items.map((i) => ({ ...i, kind: 'order', n: i.qty, power: +i.power, cyl: +i.cyl || null })))}<div hidden>` : ''}${seg('otype', 'Order type', Object.entries(TYPES), D.type)}
      ${field('srh', 'SRH number', input('srh', D.srh, code), { hint: 'A sample order cannot go without it' })}
      ${pickField('hos', 'Hospital or doctor', c[0], c[1], 'pickhos')}
      ${field('nn', 'Name of the new customer', input('nn', D.nn, 'required autocapitalize="words"'))}${field('nc', 'City', input('nc', D.nc, 'required autocapitalize="words"'))}
      <div class="sb2" id="lock" tabindex="-1" hidden></div>
      <div><div class="lines" id="lines"></div><button type="button" class="lnk" data-a="addline">${icon('plus')}Add another item</button></div>${D.rep ? '</div>' : ''}
      ${seg('oway', 'Preferred delivery', [['', 'Any'], ['hand', 'Hand'], ['bus', 'Bus'], ['courier', 'Courier']], D.way)}
      ${field('due', 'Deliver before', `<select id="due" name="due"><option value="">No deadline</option>${opts([...dues(), ['pick', 'Pick date and time']], D.due)}</select>`)}
      ${field('dt', 'Date and time', `<input id="dt" name="dt" type="datetime-local" min="${local(now())}" value="${esc(D.dt)}" required>`)}
      <div class="group3" id="priceF">${seg('oprice', 'Price', [['default', 'Default price'], ['custom', 'Custom price']], D.price)}
        <div class="group2" id="customF" hidden>${seg('ogst', 'The amount is', GST, D.gst ? 'with' : 'without')}<div class="sb2" id="prices"></div><p class="mut sm">Empty means default price.</p></div></div>
      <p class="mut sm" id="consT">Finish a consignment in ${LIMIT.cons} days from dispatch: bill every used lens and send back every unused lens.</p>
      ${field('note', 'Note for office', input('note', D.note), { opt: true })}`,
    foot: `<p class="sum" id="sum" aria-live="polite"></p>${go('Place order')}`,
    submit: placeOrder,
  });
  drawLines();
}
const keyOf = (c) => c.name + '|' + c.city, lately = (k, l) => (S.recent?.[k] || []).map((x) => l.find((y) => y.id === x)).filter(Boolean);
export function pickHospital() {
  const row = (c) => ({ id: keyOf(c), main: c.name, sub: [c.city, c.code].filter(Boolean).join(', ') }), all = customers().sort((a, b) => a.name.localeCompare(b.name)), mine = all.filter((c) => c.by && c.by.toLowerCase() === me().toLowerCase()), rest = all.filter((c) => !mine.includes(c));
  openPick({
    title: 'Hospital or doctor', hint: 'Name, city or SAP code', none: 'Not in the list. Tap "New customer" below.',
    groups: [['Used lately', all.length > 8 ? lately('cust', all.map(row)) : []], [mine.length ? 'My customers' : 'All customers', (mine.length ? mine : rest).map(row)], ['Other customers', mine.length ? rest.map(row) : []]].filter((g) => g[1].length),
    done: (id) => { const c = all.find((x) => keyOf(x) === id); Object.assign(D, { cust: { code: c.code, name: c.name, city: c.city }, isNew: false }); showHospital(); },
    more: { text: 'New customer', go: (t) => { Object.assign(D, { cust: null, isNew: true, nn: t && !customers().some((c) => c.name === t) ? t.slice(0, 60) : D.nn }); showHospital(); $('nn').value = D.nn; $(D.nn ? 'nc' : 'nn').focus(); } },
  });
}
const showHospital = () => { const c = D.isNew ? ['New customer', ''] : [D.cust.name, [D.cust.city, D.cust.code].filter(Boolean).join(', ')]; $('hosF').outerHTML = pickField('hos', 'Hospital or doctor', c[0], c[1], 'pickhos'); fitOrder(); if (!D.isNew) $('hos').focus({ preventScroll: true }); };
/* One list for the order form and for "Which lens is this?" */
function chooseItem(done, ovds = true) {
  const row = (x) => { const [main, name] = itemText(x), sub = x.coded ? name + ', ' + x.small : name; return { id: x.id, main, sub, find: (x.small || '') + ' ' + codes(x) + (x.kind === 'ovd' ? ' ovd ' + x.id : '') }; }, all = items().filter((x) => ovds || x.kind !== 'ovd'), rows = all.map(row), of = (f) => all.map((x, i) => f(x) && rows[i]).filter(Boolean);
  openPick({ title: ovds ? 'Lens or OVD' : 'Which lens?', hint: 'Model number or name', none: 'No such item. Check the model number.', groups: [['Used lately', lately('item', rows)], ['Lenses', of((x) => x.kind !== 'ovd' && !x.more)], ['OVDs and others', of((x) => x.kind === 'ovd')], ['More lenses', of((x) => x.more)]].filter((g) => g[1].length), done });
}
export const pickItem = (i) => chooseItem((id, typed) => {
  const it = D.items[i], was = item(it.i), x = item(id), f = findItem(typed), same = f?.i === id ? f : {}; Object.assign(it, { i: id, cyl: same.cyl || (x.cyl?.includes(+it.cyl) ? it.cyl : ''), size: same.size || '', axis: '', power: x.kind !== 'ovd' && +it.power >= x.from && +it.power <= x.to ? it.power : '' });
  if (was.id !== id) it.sp = it.sc = ''; drawLines(); (x.coded && !it.cyl ? $('c' + i) : $('p' + i))?.focus({ preventScroll: true });
}, D.type !== 'consignment');
const money = (v) => { const n = +String(v).replace(/[,\s₹]/g, ''); return Number.isFinite(n) && n > 0 && n < 1e6 ? Math.round(n * 100) / 100 : NaN; };
function placeOrder() {
  const srh = D.srh.trim().toUpperCase(), cons = D.type === 'consignment', own = D.type === 'commercial' && D.price === 'custom', nn = D.nn.trim().replace(/\s+/g, ' '), nc = D.nc.trim().replace(/\s+/g, ' ');
  if (!check(['srh', D.type !== 'sample' || srh.length >= 3, 'Enter the SRH number.'], ['hos', !!D.cust || D.isNew, 'Select the hospital.'], ['nn', !D.isNew || nn, 'Enter the name.'], ['nc', !D.isNew || nc, 'Enter the city.'],
    ...D.items.flatMap((i, n) => { const x = item(i.i), iol = i.i && x.kind !== 'ovd', max = iol ? 50 : 999; return [['m' + n, !!i.i, 'Select the lens or OVD.'], ['m' + n, !cons || iol, 'A consignment is only for lenses.'], ...(iol ? [['p' + n, i.power !== '', 'Select the power.']] : []), ...(iol && x.cyl ? [['c' + n, !!i.cyl, 'Select the cylinder.']] : []), ...(iol && x.sizes ? [['z' + n, !!i.size, 'Select the size.']] : []), ['q' + n, Number.isInteger(+i.qty) && +i.qty >= 1 && +i.qty <= max, `Enter 1 to ${max}.`], ...(iol && !cons ? [['s' + n, i.sb !== '' && Number.isInteger(+i.sb) && +i.sb >= 0 && +i.sb <= +i.qty, `Enter 0 to ${+i.qty || 1}.`]] : []), ['r' + n, !own || i.price === '' || money(i.price) > 0, 'Enter the price as a number.']]; }))) return;
  const lk = lockNow(), uwhy = D.uwhy.trim(); if (!check(['lock', !lk || (!lk.letter && D.urgent), 'locked'], ['uwhy', !lk || !D.urgent || uwhy, 'Write the reason for the office.'])) return;
  const due = dueOf(), pick = D.due === 'pick', f0 = pick ? 'dt' : 'due';
  if (!check([f0, !pick || due > 0, 'Choose the date and the time.'], [f0, !D.due || !(due <= now()), 'This time is over. Choose a later time.'], [f0, !D.due || !(due > now() + 60 * 864e5), 'Choose a date in the next 60 days.'])) return;
  if (own && D.items.every((i) => i.price === '')) return check(['r0', false, 'Enter the custom price, or choose Default price.']);
  const total = D.items.reduce((a, i) => a + (isOvd(i) ? 1 : +i.qty + (cons ? 0 : +i.sb)), 0); if (total > 60) return check(['q0', false, 'One order can have up to 60 boxes, with standby. Make two orders.']);
  const o = create({ type: D.type, srh, cust: D.isNew ? { name: nn, city: nc } : D.cust, isNew: D.isNew, note: D.note.trim(), gst: D.gst, way: D.way, due: due || 0, ...(D.rep && { rep: D.rep.no }), ...(lk?.pay && { lock: { no: lk.pay.e.no, why: uwhy } }),
    items: D.items.map((i) => ({ i: i.i, qty: +i.qty, power: isOvd(i) ? null : +i.power, cyl: item(i.i).cyl ? +i.cyl : null, size: i.size, axis: i.axis, price: own && i.price !== '' ? money(i.price) : null, sb: cons || isOvd(i) ? 0 : +i.sb, sp: i.sp === '' ? null : +i.sp, sc: item(i.i).cyl && i.sc ? +i.sc : null })) });
  if (D.rep) { const c = find(D.rep.uid); if (c) run(c, 'repl', { sn: D.rep.sn }); }
  const f = D.from && find(D.from); if (f && f.status === 'rejected') run(f, 'seen');
  const put = (k, ids) => { S.recent = { ...S.recent, [k]: [...new Set([...ids, ...(S.recent?.[k] || [])])].slice(0, 6) }; }; if (!o.isNew) put('cust', [keyOf(o.cust)]); put('item', D.items.map((i) => i.i));
  S.draft = D = null; save(); placed(o.uid);
}
/* The office Sheet gives the number a moment later, and this sheet shows it then */
export function placed(id) {
  const o = find(id); if (!o) return; const sent = !OFFICE || !!o.id;
  sheet({ keep: !!$('placed'), title: 'Order placed', sub: sent ? no(o) : 'The number comes in a moment', body: `<div class="now ${sent ? 'done' : 'wait'}" id="placed" data-id="${esc(id)}">${ring({ status: sent ? 'closed' : 'later' }, sent ? 6 : 1, 'lg')}<div><b>${sent ? 'The office has it now' : net.off ? 'Saved on this phone' : 'Sending to the office…'}</b><p>${sent ? esc(and(STAFF.office)) + ' can see it.' : net.off ? 'No internet now. The order goes to the office by itself when the phone is online.' : 'You can close this. It goes by itself.'}</p></div></div><p class="quote">${esc(message(o))}</p>`, foot: shareRow(message(o), true) });
}
export const endDraft = () => { D = null; };

/* ---------- Office: hold, reject, cancel, change person ---------- */
export const reasonSheet = (id, hold) => { const o = find(id); orderForm(o, {
  title: hold ? 'Put on hold' : 'Reject order',
  body: `${field('reason', 'Reason', `<select id="reason" name="reason" required><option value="">Select reason</option>${opts(hold ? HOLD : REJECT.filter((r) => o.type === 'sample' || !r.startsWith('SRH')))}</select>`)}${hold ? field('exp', 'Expected date', `<input type="date" id="exp" name="exp" min="${iso(now())}" required>`) : ''}${field('rem', 'Remarks', input('rem'), { opt: true })}`,
  foot: go(`${hold ? 'Hold and tell' : 'Reject and tell'} ${esc(o.owner)}`, hold ? 'p' : 'd2'),
  submit: (c) => {
    const r = val('reason');
    if (!check(['reason', !!r, 'Select a reason.'], ['exp', !hold || val('exp'), 'Enter the expected date.'], ['rem', r !== 'Other' || val('rem'), 'Write the reason here.'])) return;
    step(c, hold ? 'hold' : 'reject', { reason: r, date: val('exp'), rem: val('rem') }, c.owner + ' will see this in his tasks');
  },
}); };
/* Office: the main lens is there, the standby is not. Only the salesperson can decide what to do then. */
export const sbyAsk = (id) => { const o = find(id), ls = o.lenses.map((l, k) => [l, k]).filter(([l]) => noSby(l)); orderForm(o, {
  title: 'No standby in stock',
  body: `${ls.length > 1 ? `<fieldset class="pick" id="ms"><legend>Which one is not in stock?</legend>${ls.map(([l, k]) => `<label><input type="checkbox" name="ms" value="${k}" checked><span>${esc(full(l))}</span></label>`).join('')}${errP('ms')}</fieldset>` : `<p><b>${esc(full(ls[0][0]))}</b></p>`}
    <p>${esc(o.owner)} gets an alert and decides: send without standby, change the standby power, or wait.</p>${field('exp', 'When can it come?', `<input type="date" id="exp" name="exp" min="${iso(now())}">`, { opt: true })}`,
  foot: go('Ask ' + esc(o.owner)),
  submit: (c) => { const k = ls.length > 1 ? [...$('ms').querySelectorAll(':checked')].map((x) => +x.value) : [ls[0][1]]; if (!check(['ms', k.length, 'Tick the lens that is not in stock.'], ['exp', !val('exp') || val('exp') >= iso(now()), 'This date is over.'])) return; step(c, 'sbyask', { k, date: val('exp') }, c.owner + ' decides now. The order waits'); },
}); };
/* Salesperson: the answer */
export const sbyAns = (id) => { const o = find(id), ls = missing(o), one = ls.length === 1, way = (v, ic, t, s) => `<label><input type="radio" name="sby" value="${v}"><span class="av" aria-hidden="true">${icon(ic)}</span><span><b>${t}</b><small>${s}</small></span></label>`; orderForm(o, {
  title: 'No standby in stock',
  body: `<div class="info a"><p>Not in stock: <b>${esc(and(ls.map(brief)))}</b>${o.hold.exp ? '. It can come on ' + day(o.hold.exp) : ''}</p></div>${wishLine(o)}
    <fieldset class="people" id="sby"><legend>What should the office do?</legend>${way('without', 'truck', 'Send without standby', 'The other lenses go now')}${way('change', 'lens', 'Change standby power', 'Another power goes as standby')}${way('wait', 'clock', 'Wait for standby', 'The full order waits')}${errP('sby')}</fieldset>
    <p id="sbyW" hidden>First ask the doctor. The surgery then has no standby for this lens.</p>
    <div class="sb2" id="sbyP" hidden>${ls.map((l, i) => { const x = item(l.i); return field('np' + i, one ? 'New standby power' : `New power for ${esc(brief(l))}`, powerPick('np' + i, l.power, 'Select', x)) + (x.cyl ? field('nc' + i, 'Cylinder', cylPick('nc' + i, l.cyl, 'Select', x)) : ''); }).join('')}</div>
    <div class="sb2" id="sbyD" hidden>${field('until', 'Wait until', `<input type="date" id="until" name="until" min="${iso(now())}" value="${o.hold.exp && o.hold.exp >= iso(now()) ? o.hold.exp : iso(now() + DAY)}">`)}</div>`,
  foot: go('Send answer to office'),
  submit: (c) => {
    const a = radio('sby'), p = ls.map((l, i) => [val('np' + i) === '' ? null : +val('np' + i), $('nc' + i) ? +val('nc' + i) || null : l.cyl ?? null]);
    if (!check(['sby', !!a, 'Choose one.'], ...(a === 'change' ? ls.flatMap((l, i) => [['np' + i, p[i][0] !== null, 'Select the power.'], ['np' + i, p[i][0] !== l.power || (p[i][1] || 0) !== (l.cyl || 0), 'This one is not in stock. Choose another power.'], ...($('nc' + i) ? [['nc' + i, !!p[i][1], 'Select the cylinder.']] : [])]) : []), ['until', a !== 'wait' || val('until') >= iso(now()), 'Choose today or a later date.'])) return;
    step(c, 'sbyans', { a, ...(a === 'change' && { p }), ...(a === 'wait' && { date: val('until') }) }, 'The office has your answer');
  },
}); };
export const fitSby = (a) => { $('sbyW').hidden = a !== 'without'; $('sbyP').hidden = a !== 'change'; $('sbyD').hidden = a !== 'wait'; };
export const stopSheet = (id) => { const o = find(id); orderForm(o, {
  title: 'Cancel this order?', body: `<p>${o.doc.kind} ${esc(o.doc.no)} is already made. Cancel it in SAP too. The boxes go back to stock.</p>${field('reason', 'Reason', `<select id="reason" name="reason" required><option value="">Select reason</option>${opts(STOP)}</select>`)}${field('rem', 'Remarks', input('rem'), { opt: true })}`, foot: go('Cancel order', 'd2'),
  submit: (c) => { const r = val('reason'); if (!check(['reason', !!r, 'Select a reason.'], ['rem', r !== 'Other' || val('rem'), 'Write the reason here.'])) return; step(c, 'stop', { reason: r, rem: val('rem') }, 'Order cancelled'); },
}); };
const safe = () => $('sheet').querySelector('.sf button').focus();   // the harmless answer comes first
export const cancelSheet = (id) => { sheet({ title: 'Cancel this order?', sub: head(find(id)), body: '<p>It will stop here. The record stays in the list and cannot be deleted.</p>', foot: `<div class="acts">${btn('close', 'Keep the order', '', 'p big')}${btn('cancelyes', 'Cancel order', id, 'd big')}</div>` }); safe(); };
export const cancelOrder = (id) => step(find(id), 'cancel', {}, 'Order cancelled');
/* Delivery people to choose from, with how busy each one is now */
const people = (id, legend, v, same) => `<fieldset class="people" id="${id}"><legend>${legend}</legend>${same ? `<label><input type="radio" name="${id}" value=""${v === '' ? ' checked' : ''}><span class="av" aria-hidden="true">${icon('user')}</span><b>Same person</b></label>` : ''}${STAFF.delivery.map((n) => { const c = countTasks('delivery', n); return `<label><input type="radio" name="${id}" value="${esc(n)}"${v === n ? ' checked' : ''}>${av(n)}<span><b>${esc(n)}</b><small>${c ? plural(c, 'task') : 'Free now'}</small></span></label>`; }).join('')}${errP(id)}</fieldset>`;
export const assignSheet = (id) => { const o = find(id), packed = o.status !== 'invoiced'; orderForm(o, {
  title: 'Change delivery person', body: `${packed ? `<p>Packed by <b>${esc(o.pack)}</b></p>` : people('pk', 'Who packs?', o.pack)}${people('dl', 'Who delivers?', !packed && o.deliv === o.pack ? '' : o.deliv, !packed)}`, foot: go('Save'),
  submit: (c) => { const p = packed ? c.pack : radio('pk'), d = radio('dl') || p; if (!check(['dl', p !== c.pack || d !== c.deliv, 'Nothing is changed. Choose another person.'])) return; step(c, 'assign', { pack: p, deliv: d }, team); },
}); };

/* ---------- Office: scan and bill ---------- */
const slot = (l, ok, x = '') => `<li class="slot ${ok ? 'ok' : ''}">${lensLine(l, 1, isOvd(l) ? (ok ? 'Counted' : 'Count the pieces') : l.sn ? 'Serial ' + esc(l.sn) : 'Not scanned yet')}<span class="end">${x}<span class="st">${icon('check')}<span class="vh">${ok ? 'Done' : 'Not done'}</span></span></span></li>`;
/* Sample boxes: the code on the front has the product number, the code on the back does not */
const newSn = () => String(900020000 + Math.floor(Math.random() * 79999)), year = () => new Date(now()).getFullYear();
const lotOf = (p) => 'HC26G' + String(Math.floor(1000 + Math.random() * 8999)) + String(Math.round(Math.abs(p) * 100)).padStart(4, '0');
const front = (l, nr = sampleNo(l)) => `01${nr}11${year() % 100}010117${(year() + 3) % 100}083110${lotOf(l.power)}<GS>21${newSn()}`;
const back = (l) => `${newSn()} ${Math.abs(l.power).toFixed(1)} ${lotOf(l.power)} ${year() + 3}/08`;
const NEAR = { HFYD: 'HFY', PLHFD6T: 'HFY', HFD6T: 'PLHFD6T', HFY: 'HFYD', ASHFY600: 'HSAS600', PLHFD6: 'HFD6', '3FLA6T': 'HFYD' };
/* The 70 days count from the date on the invoice, and that date is day 1 */
const invDate = (id) => field(id, 'Invoice date', `<input type="date" id="${id}" name="${id}" max="${iso(now())}" value="${iso(now())}" required>`, { hint: `Payment is due in ${LIMIT.pay} days, with this day` }), dateOk = (id) => val(id) <= iso(now()) && val(id) > iso(now() - 366 * DAY);
export function billSheet(id) {
  const o = find(id), left = o.lenses.filter((l) => !l.sn && !isOvd(l)).length, count = o.lenses.filter((l) => isOvd(l) && !l.ok).length;
  const rows = `<ul class="slots">${o.lenses.map((l, k) => slot(l, ready(l), isOvd(l) ? btn('count', l.ok ? 'Undo' : 'Counted', o.uid + '/' + k, l.ok ? '' : 'go', '', item(l.i).name) : l.sn ? btn('unscan', 'Undo', o.uid + '/' + l.sn, '', '', 'serial ' + l.sn) : '')).join('')}</ul>`, own = o.lenses.filter((l) => l.price != null);
  const price = o.type !== 'commercial' ? '' : own.length ? `<div class="info a">${own.filter((l, i, a) => a.findIndex((x) => full(x) === full(l) && x.price === l.price) === i).map((l) => `<p><b>${esc(short(l))}</b>: ${low(priceText(l))}, for 1</p>`).join('')}</div>` : '';
  if (left) return sheet({ title: 'Scan and bill', sub: head(o), body: `${rows}<p class="mut sm">Scan all boxes first. Then make the ${docKind(o).toLowerCase()} for the same serial numbers.</p>`, foot: btn('scanbill', `Scan box, ${left} left`, o.uid, 'p w big', 'scan') + (o.lenses.some(noSby) ? btn('sbyask', 'No standby in stock', o.uid, 'w') : '') });
  if (count) return sheet({ title: 'Scan and bill', sub: head(o), body: `${rows}<p class="mut sm">Count the OVD pieces, then tap Counted.</p>` });
  orderForm(o, {
    title: 'Scan and bill',
    body: `${rows}${price}${field('dno', docKind(o) + ' number', input('dno', '', code), o.lenses.some((l) => l.kind === 'standby') ? { hint: 'Do not bill a standby lens now. It is billed only if the hospital uses it.' } : isCons(o) ? { hint: 'No invoice now. Each used lens is billed later.' } : {})}${o.type === 'commercial' && !o.rep ? invDate('ddate') : ''}${people('pk', 'Who packs?')}${people('dl', 'Who delivers?', '', true)}`,
    foot: go('Save and send to delivery'),
    submit: (c) => {
      const nr = val('dno').toUpperCase(), p = radio('pk'), used = nr && billUsed(nr, c); if (!check(['dno', !!nr, `Enter the ${docKind(c).toLowerCase()} number.`], ['dno', !used, used], ['ddate', !$('ddate') || dateOk('ddate'), 'Enter the date of the invoice, today or earlier.'], ['pk', !!p, 'Choose who packs this order.'])) return;
      step(c, 'bill', { no: nr, d: val('ddate'), pack: p, deliv: radio('dl') }, team);
    },
  });
}
export function unscan(x) { const [id, sn] = x.split('/'), why = run(find(id), 'unscan', { sn }); save(); why ? finish(why) : billSheet(id); }
export function countOvd(x) { const [id, k] = x.split('/'), o = find(id), why = run(o, 'count', { k: +k, on: !o.lenses[+k].ok }); save(); why ? finish(why) : billSheet(id); }
const AIM = 'Scan the square code on the FRONT of the box. Only that code has the lens name.';
export const scanBill = (id) => openScan({
  title: 'Scan box', hint: AIM, slots: () => find(id).lenses.filter((l) => !isOvd(l)).map((l) => slot(l, l.sn)).join(''),
  samples: () => {
    const f = find(id).lenses.find((l) => !l.sn && !isOvd(l)); if (!f) return []; const b = (label, raw) => ({ label, raw }), nid = NEAR[f.i] || 'ASHFY600', near = { ...f, i: nid, size: '', axis: '', power: Math.abs(f.power), cyl: item(nid).cyl ? f.cyl || 1.5 : null }, up = { ...f, power: f.power + 1.5 }, x = item(f.i);
    return [b('Correct box, ' + full(f), front(f)), b('Wrong name, ' + full(near), front(near)), b('Wrong power, ' + pw(up.power), front(up)),
      ...(f.cyl ? [b('Wrong cylinder', front({ ...f, cyl: x.cyl[(x.cyl.indexOf(f.cyl) + 1) % x.cyl.length] }))] : []), b('New product number', front(f, sampleNo(null))), b('Code on the back', back(f))];
  },
  ask: (what, p, pic) => askLens(find(id), what, p, pic),
  onCode: (p) => {
    const o = find(id); if (o.status !== 'confirmed') return { text: CHANGED + '.' }; const r = look(o, p, p.eye); if (!r.ok || r.ask || r.same) return r;
    const why = run(o, 'fill', { p: { serial: p.serial, gtin: p.gtin, power: p.power, expiry: p.expiry, lot: p.lot }, eye: p.eye, gal: p.gal ? 1 : 0 }); if (why) return { text: why };
    r.keep = (photo) => { const c = find(id); if (c) run(c, 'label', { sn: p.serial, photo }); }; billSheet(id); if (o.lenses.every((l) => l.sn || isOvd(l))) r.done = () => $('dno')?.focus(); return r;
  },
});

/* ---------- A person says what the code does not say. This opens on top of the scanner. ---------- */
let asked = null;                               // {isNew, p, pic, list, a: the answer so far}
export function askLens(o, what, p, pic) {
  const isNew = what === 'new', one = new Map(o.lenses.filter((l) => !l.sn && !isOvd(l) && (p.power == null || Math.abs(l.power) === Math.abs(p.power))).map((l) => [full(l), l]));
  asked = { isNew, p, pic, list: [...one.values()], a: { i: '', power: p.power ?? '', cyl: '', size: '', axis: '' } }; drawAsk();
}
function drawAsk() {
  const { isNew, p, list, a } = asked, x = item(a.i), on = !!a.i, d = $('ask');
  const body = isNew ? `<p>Read it from the box, not from the order. The app asks only once for each product number.</p>${pickField('am', 'Model number', ...(on ? itemText(x) : ['', '']), 'askitem')}
      ${on ? `<div class="two">${x.sizes ? field('as', 'Size', `<select id="as" name="as" required><option value="">Select</option>${opts(x.sizes, a.size)}</select>`) : ''}${field('ap', 'Power', powerPick('ap', a.power, 'Select', x, 'required'))}${x.cyl ? field('ac', 'Cylinder', cylPick('ac', a.cyl, 'Select', x, 'required')) : ''}${x.axis ? field('aa', 'Axis', `<select id="aa" name="aa"><option value="">Not on the box</option>${opts(x.axis, a.axis)}</select>`) : ''}</div>` : ''}`
    : `<fieldset class="pick" id="ab"><legend>What does the front of the box say?</legend>${list.map((l, i) => `<label><input type="radio" name="ab" value="${i}">${lensLine({ ...l, kind: 'order' })}</label>`).join('')}<label><input type="radio" name="ab" value="no"><span>Something else</span></label>${errP('ab')}</fieldset>
      ${p.expiry ? '' : field('ae', 'Expiry on the box', '<input type="month" id="ae" name="ae" placeholder="2029-08" required>')}`;
  d.innerHTML = `<form class="sc" id="askF" novalidate aria-labelledby="askT"><header class="sh"><h1 id="askT" tabindex="-1" autofocus>${isNew ? 'Which lens is this?' : 'Check the box by eye'}</h1><p>${isNew ? 'Product number ' + esc(p.gtin) : 'Serial ' + esc(p.serial)}</p><button type="button" class="ib" data-a="noask" aria-label="Close">${icon('x')}</button></header><div class="sb">${body}</div><footer class="sf">${go('Save')}</footer></form>`;
  notWrong(d); if (!d.open) d.showModal();
}
export const askItem = () => chooseItem((id, typed) => { const f = findItem(typed), same = f?.i === id ? f : {}; Object.assign(asked.a, { i: id, cyl: same.cyl || '', size: same.size || '', axis: '', power: item(id).to <= 10 && asked.p.power > 0 ? -asked.p.power : val('ap') || asked.a.power }); drawAsk(); $(item(id).cyl ? 'ac' : 'ap')?.focus(); }, false);
export function saveAsk() {
  const { isNew, p, pic, list, a } = asked;
  if (isNew) {
    const x = item(a.i); if (!check(['am', !!a.i, 'Select the model number.'], ...(a.i ? [['ap', val('ap') !== '', 'Select the power.'], ...(x.cyl ? [['ac', !!val('ac'), 'Select the cylinder.']] : []), ...(x.sizes ? [['as', !!val('as'), 'Select the size.']] : [])] : []))) return;
    const e = addLenses({ [p.gtin]: { i: a.i, p: +val('ap'), c: val('ac') ? +val('ac') : null, s: val('as'), x: val('aa'), by: me(), t: now(), ask: 1 } }); if (!check(['am', !e, e])) return;
    $('ask').close(); return gotCode(p, pic);
  }
  const v = document.querySelector('#ask input[name=ab]:checked')?.value, exp = val('ae');
  if (!check(['ab', !!v, 'Look at the box and choose one.'], ['ae', !!p.expiry || v === 'no' || /^20\d\d-(0[1-9]|1[0-2])$/.test(exp), 'Enter the expiry month and year.'])) return;
  $('ask').close(); if (v === 'no') return say({ text: 'STOP. This box is not for this order. Put it back and take the right one.' });
  const { i, power, cyl, size, axis } = list[v]; gotCode({ ...p, expiry: p.expiry || exp.replace('-', '/'), eye: { i, power, cyl, size, axis } }, pic);
}

/* ---------- Delivery: check, pack and dispatch ---------- */
let pack = { id: '', seen: new Set(), wrong: new Set() };
const pkey = (l, k) => l.sn || 'ovd' + k, packedAll = (o) => o.lenses.every((l, k) => pack.seen.has(pkey(l, k)));
export function startDispatch(id) { const o = find(id); pack = { id, seen: new Set(), wrong: new Set() }; dispatchSheet(id); if (o.status === 'invoiced' && o.lenses.some((l) => l.sn)) scanDispatch(id); }
export function packOvd(x) { const [id, k] = x.split('/'), y = 'ovd' + k; pack.seen.has(y) ? pack.seen.delete(y) : pack.seen.add(y); dispatchSheet(id); }
function dispatchSheet(id) {
  const o = find(id), taken = o.status === 'packed', hand = !taken && o.deliv !== me(), left = taken ? 0 : o.lenses.filter((l) => l.sn && !pack.seen.has(l.sn)).length, count = !taken && !left && !packedAll(o);
  const title = taken ? 'Take and dispatch' : hand ? 'Check and pack' : 'Check and dispatch', rows = `<p class="mut sm">${esc(o.doc.kind + ' ' + o.doc.no)}</p><ul class="slots">${o.lenses.map((l, k) => slot(l, taken || pack.seen.has(pkey(l, k)), isOvd(l) && !taken ? btn('packovd', pack.seen.has('ovd' + k) ? 'Undo' : 'Counted', id + '/' + k, pack.seen.has('ovd' + k) ? '' : 'go', '', item(l.i).name) : '')).join('')}</ul>`;
  if (left || count) { sheet({ title, sub: head(o), body: `${rows}<p class="mut sm">${left ? 'You can pack only after every box matches.' : 'Count the OVD pieces, then tap Counted.'}</p>`, foot: left ? btn('scandisp', `Scan box, ${left} left`, o.uid, 'p w big', 'scan') : '' }); touched(pack.seen.size > 0); return; }
  if (hand) { orderForm(o, { title, body: `${rows}<p>Everything matches. Pack it and give it to <b>${esc(o.deliv)}</b>.</p>`, foot: go('Packed, given to ' + esc(o.deliv)), submit: (c) => step(c, 'packed', {}, c.deliv + ' can dispatch now') }); touched(); return; }
  const t = new Date(now() + 6 * 36e5), dt = iso(t) + 'T' + String(t.getHours()).padStart(2, '0') + ':00';
  orderForm(o, {
    title,
    body: `${wishLine(o)}${rows}${taken ? `<fieldset class="pick" id="got"><legend>From ${esc(o.pack)}</legend><label><input type="checkbox" id="gotc" name="gotc"><span>I counted and received ${boxes(o)}</span></label>${errP('got')}</fieldset>` : ''}
      ${seg('method', 'How is it going?', [['hand', 'By hand', 'hand'], ['bus', 'By bus', 'bus'], ['courier', 'By courier', 'truck']], o.way || 'hand')}
      <p id="handT">You carry it to the hospital. There you mark it delivered with a photo of the signed copy.</p>
      <div class="sb2" id="busT" hidden>${field('bus', 'Bus name', input('bus', '', 'required'))}${field('contact', 'Driver or office contact', input('contact', '', 'type="tel" required'))}${field('arrive', 'Expected arrival', `<input id="arrive" name="arrive" type="datetime-local" value="${dt}" required>`)}</div>
      <div class="sb2" id="courierT" hidden>${field('courier', 'Courier', input('courier', 'Professional Courier', 'required'))}${field('pod', 'POD number', input('pod', '', code))}${field('link', 'Tracking link', input('link', '', 'type="url" inputmode="url" placeholder="https://" autocorrect="off" spellcheck="false"'), { opt: true })}</div>
      <div id="shipP" hidden>${photoBox('')}</div>`,
    foot: go(taken ? 'Mark dispatched' : 'Mark packed and dispatched'),
    submit: (c) => {
      const m = radio('method'), g = Object.fromEntries((m === 'bus' ? ['bus', 'contact', 'arrive'] : m === 'courier' ? ['courier', 'pod', 'link'] : []).map((i) => [i, val(i)])), bus = m === 'bus', cou = m === 'courier';
      if (g.pod) g.pod = g.pod.toUpperCase(); if (!check(['got', !taken || $('gotc').checked, `Count the boxes from ${c.pack} and tick this.`], ['bus', !bus || g.bus, 'Enter the bus name.'], ['contact', !bus || g.contact, 'Enter a phone number.'], ['arrive', !bus || g.arrive, 'Enter the arrival time.'],
        ['courier', !cou || g.courier, 'Enter the courier name.'], ['pod', !cou || g.pod, 'Enter the POD number.'], ['link', !cou || !g.link || /^https:\/\//.test(g.link), 'The link must start with https://'], ['pfile', m === 'hand' || form.photo, bus ? 'Add a photo of the booking slip.' : 'Add a photo of the POD copy.'])) return;
      step(c, 'dispatch', { m: { method: m, ...g, photo: m === 'hand' ? '' : form.photo } }, m === 'hand' ? 'Dispatched. Mark it delivered at the hospital' : c.owner + ' will confirm the delivery');
    },
  }); fitMethod(o.way || 'hand'); touched(!taken);
}
/* Shows the fields for hand, bus or courier */
export function fitMethod(m) {
  $('handT').hidden = m !== 'hand'; $('busT').hidden = m !== 'bus'; $('courierT').hidden = m !== 'courier'; $('shipP').hidden = m === 'hand';
  $('photoT').textContent = m === 'bus' ? 'Photo of booking slip' : 'Photo of POD copy'; setPhoto('');
}
export const scanDispatch = (id) => openScan({
  title: 'Check before packing', hint: 'Scan every box. A box from another order is stopped.', slots: () => find(id).lenses.filter((l) => l.sn).map((l) => slot(l, pack.seen.has(l.sn))).join(''),
  samples: () => { const f = find(id).lenses.find((l) => l.sn && !pack.seen.has(l.sn)); return f ? [{ label: 'Correct box, serial ' + f.sn, raw: f.sn }, { label: 'Wrong box, serial 900099001', raw: '900099001' }] : []; },
  onCode: (p) => {
    const o = find(id), l = o.lenses.find((x) => isBox(x, p)), { seen, wrong } = pack; if (o.status !== 'invoiced') return { text: CHANGED + '.' };
    if (!p.serial) return { text: 'This box has no serial number. An OVD is counted, not scanned.' };
    if (!l) { if (!wrong.has(p.serial)) { wrong.add(p.serial); run(o, 'wrong', { sn: p.serial }); } return { text: 'STOP. Serial ' + p.serial + ' is not in this order. Do not pack it.' }; }
    if (seen.has(l.sn)) return { ok: true, warn: true, text: 'This box is already checked. Take the next box.' };
    seen.add(l.sn); dispatchSheet(id); const r = { ok: true, text: 'Match. Serial ' + l.sn + (l.kind === 'standby' ? ', standby.' : '.') }; if (o.lenses.every((x) => !x.sn || seen.has(x.sn))) r.done = () => {}; return r;
  },
});

/* ---------- Delivered ---------- */
export const deliverSheet = (id) => { const o = find(id), hand = o.ship.method === 'hand'; orderForm(o, {
  title: 'Mark delivered', body: `${lensList(o.lenses.filter((l) => l.state === 'transit'))}${field('rby', 'Received by, at the hospital', input('rby', '', 'required autocapitalize="words"'), { hint: 'Name or department' })}${photoBox(hand ? 'Photo of signed copy' : 'Photo from hospital', !hand)}`, foot: go('Mark delivered'),
  submit: (c) => {
    if (!check(['rby', !!val('rby'), 'Enter who received it.'], ['pfile', !hand || form.photo, 'Add a photo of the signed copy.'])) return;
    step(c, 'deliver', { by: val('rby'), photo: form.photo }, (x) => x.status === 'closed' ? 'Delivered and closed' : isCons(x) ? 'Delivered. ' + leftText(x)[0].toUpperCase() + leftText(x).slice(1) + ' to bill or return' : 'Delivered. ' + plural(x.lenses.filter(isOpen).length, 'lens') + ' still open');
  },
}); };

/* ---------- Standby and consignment: used or not? ---------- */
export function informSheet(id) {
  const o = find(id), ls = o.lenses.filter((x) => x.state === 'at' && x.kind === 'standby' && !x.informed); if (!ls.length) return finish(); run(o, 'inform'); save();
  const t = `${o.owner}, ${no(o)}, ${o.hospital}\n${ls.map((l) => `Standby lens ${full(l)}, serial ${l.sn}.`).join('\n')}\nPlease ask the hospital: used or not used?`;
  sheet({ title: esc(o.owner) + ' is informed', sub: head(o), body: `<p>The task is now under ${esc(o.owner)}. You can also send him this message.</p><p class="quote">${esc(t)}</p>`, foot: shareRow(t, true) });
}
export function replySheet(id) {
  const o = find(id), ls = o.lenses.filter((l) => l.state === 'at'); if (!ls.length) return finish(CHANGED);
  orderForm(o, {
    title: 'Used or not used?',
    body: `${consOut(o) ? `<p>${tag(leftText(o), daysLeft(o) < 0 ? 'r' : daysLeft(o) <= LIMIT.soon ? 'a' : '')} Finish by ${day(finishBy(o))}</p>` : ''}<div class="uses" id="uses">${ls.map((l) => `<fieldset class="use"><legend class="vh">${esc(full(l))}, serial ${esc(l.sn)}</legend>${lensLine(l, 1, 'Serial ' + esc(l.sn))}<div class="seg" style="--cols:2">${[['used', 'Used'], ['back', 'Not used']].map(([k, t]) => `<label><input type="radio" name="u-${esc(l.sn)}" data-sn="${esc(l.sn)}" value="${k}"><span>${t}</span></label>`).join('')}</div></fieldset>`).join('')}</div>${errP('uses')}
      <div class="sb2" id="usedP" hidden>${seg('as', 'Bill the used lens as', [['commercial', 'Commercial'], ['sample', 'Sample']], o.type === 'sample' ? 'sample' : 'commercial')}${field('usrh', 'SRH number', input('usrh', o.srh, code), { hide: true })}<div id="upriceP">${seg('uprice', 'Price', [['default', 'Default price'], ['custom', 'Custom price']], 'default')}</div><div class="group2" id="ucustom" hidden>${seg('ugst', 'The amount is', GST, 'without')}${field('uamt', 'Price for 1 lens', `<span class="rs">${input('uamt', '', 'inputmode="decimal" required')}</span>`)}</div></div>
      <div class="sb2" id="backP" hidden>${seg('how', 'How does the unused lens come back?', [['collect', 'We collect it'], ['sent', 'Hospital sends it']], 'collect')}<div id="colP">${people('col', 'Who collects it?')}</div>${field('ref', 'Courier or bus details', input('ref', '', 'required'), { hint: 'Courier name and POD number', hide: true })}</div>`,
    foot: `${go('Save')}${btn('later', 'Hospital does not know yet, ask later', o.uid, 'w')}`,
    submit: (c) => {
      const pick = (v) => [...document.querySelectorAll(`#uses input[value=${v}]:checked`)].map((i) => i.dataset.sn), used = pick('used'), back = pick('back'), as = radio('as'), how = radio('how'), own = as === 'commercial' && radio('uprice') === 'custom', amt = money(val('uamt')), srh = val('usrh').toUpperCase(), who = radio('col') || '';
      if (!used.length && !back.length) { $('usesE').textContent = 'Choose Used or Not used.'; $('uses').querySelector('input').focus(); return; }
      if (!check(['usrh', !used.length || as !== 'sample' || srh.length >= 3, 'Enter the SRH number.'], ['uamt', !used.length || !own || amt > 0, 'Enter the price as a number.'], ['col', !back.length || how !== 'collect' || who, 'Choose who collects it.'], ['ref', !back.length || how !== 'sent' || val('ref'), 'Enter the courier or bus details.'])) return;
      step(c, 'reply', { used, back, as, srh: as === 'sample' ? srh : '', price: own ? amt : null, gst: own && radio('ugst') === 'with', how, who, ref: val('ref') }, [used.length && 'The office will bill the used ' + (used.length > 1 ? 'lenses' : 'lens'), back.length && (how === 'collect' ? who + ' will collect the other' : 'The other is on the way back')].filter(Boolean).join('. ').replace('other', used.length ? 'other' : 'lens'));
    },
  });
  if (ls.length === 1) return; const a = document.createElement('div'); a.className = 'acts all'; a.innerHTML = btn('allused', 'All used') + btn('allback', 'None used'); $('uses').before(a);
}
export const allUses = (v) => { document.querySelectorAll(`#uses input[value=${v}]`).forEach((i) => { i.checked = true; }); touched(); fitReply(); };
/* Shows only the questions that are needed now */
export function fitReply() {
  const has = (v) => !!document.querySelector(`#uses input[value=${v}]:checked`), sample = radio('as') === 'sample', sent = radio('how') === 'sent'; if (has('used') || has('back')) $('usesE').textContent = '';
  $('usedP').hidden = !has('used'); $('backP').hidden = !has('back'); $('usrhF').hidden = !sample; $('upriceP').hidden = sample; $('ucustom').hidden = sample || radio('uprice') !== 'custom'; $('colP').hidden = sent; $('refF').hidden = !sent;
}
export function laterSheet(id) {
  const o = find(id), max = consOut(o) ? iso(Math.max(now(), finishBy(o))) : ''; orderForm(o, {
    title: 'Ask again later', body: field('fol', 'Ask again on', `<input type="date" id="fol" name="fol" min="${iso(now())}"${max ? ` max="${max}"` : ''} value="${iso(Math.min(now() + 2 * DAY, max ? Math.max(now(), finishBy(o)) : Infinity))}" required>`, max ? { hint: 'Not after ' + day(finishBy(o)) } : {}), foot: go('Save'),
    submit: (c) => { const f = val('fol'); if (!check(['fol', !!f, 'Enter the date.'], ['fol', f >= iso(now()) && (!max || f <= max), max ? 'Choose a date up to ' + day(max) + '.' : 'Choose a date from today.'])) return; step(c, 'later', { sn: c.lenses.filter((l) => l.state === 'at').map((l) => l.sn), date: f }, 'The app will ask again on ' + day(f)); },
  });
}
export const usedSheet = (x) => { const [id, as] = x.split('/'), o = find(id), of = (c) => c.lenses.filter((l) => l.state === 'used' && (l.as || 'commercial') === as), ls = of(o); if (!ls.length) return finish(CHANGED); orderForm(o, {
  title: 'Bill used lens', body: `<div class="lrs">${ls.map((l) => lensLine(l, 1, 'Serial ' + esc(l.sn))).join('')}</div><p class="info">${as === 'sample' ? 'Bill as <b>sample</b>, ' + esc(srhT(ls[0].srh)) : 'Bill as <b>commercial</b>, ' + esc([...new Set(ls.map(priceText))].map(low).join(', '))}</p>${field('uno', 'Invoice number', input('uno', '', code))}${as === 'sample' ? '' : invDate('udate')}`, foot: go(`Save and close ${plural(ls.length, 'lens')}`),
  submit: (c) => { const nr = val('uno').toUpperCase(), used = nr && billUsed(nr, c); if (!check(['uno', !!nr, 'Enter the invoice number.'], ['uno', !used, used], ['udate', !$('udate') || dateOk('udate'), 'Enter the date of the invoice, today or earlier.'])) return; step(c, 'usedbill', { sn: of(c).map((l) => l.sn), no: nr, d: val('udate') }, (y) => y.status === 'closed' ? 'Billed. The order is closed' : 'Billed and closed'); },
}); };
export const scanCollect = (x) => { const [id, sn] = x.split('/'); openScan({
  title: 'Collect lens', hint: 'Scan the box at ' + find(id).hospital + '.', samples: () => [{ label: 'Correct box, serial ' + sn, raw: sn }, { label: 'Wrong box, serial 900099001', raw: '900099001' }],
  slots: () => { const l = find(id).lenses.find((y) => y.sn === sn); return l ? slot(l, l.state === 'collected') : ''; },
  onCode: (p) => { const o = find(id), l = o.lenses.find((y) => y.sn === sn); if (!l || !isBox(l, p)) return { text: 'Wrong box. You must collect serial ' + sn + '.' }; const why = run(o, 'collect', { sn }); return why ? { text: why } : { ok: true, text: 'Collected. Give it to the office.', done: () => {} }; },
}); };
export const scanBack = () => openScan({
  title: 'Lens back in office', hint: 'Scan the box you received. This closes the lens as returned.',
  samples: () => openLenses().filter((x) => x.l.sn && CAN.includes(x.l.state) && x.l.state !== 'transit').sort((a, b) => CAN.indexOf(b.l.state) - CAN.indexOf(a.l.state)).slice(0, 2).map((x) => ({ label: 'Serial ' + x.l.sn + ', ' + x.o.hospital, raw: x.l.sn })).concat({ label: 'Unknown box, serial 900099001', raw: '900099001' }),
  onCode: (p) => {
    const x = allLenses().filter((y) => isBox(y.l, p)).sort((a, b) => (a.l.state === 'closed') - (b.l.state === 'closed'))[0];
    if (!x) return { text: 'Serial ' + (p.serial || '') + ' was never sent from this app. Check with the office stock.' };
    if (canReturn(x.l)) return { text: 'Serial ' + p.serial + ' is billed in ' + no(x.o) + '. ' + x.o.owner + ' must first ask for the return in the app.' };
    if (x.l.state === 'closed') return { text: 'Serial ' + p.serial + ' is already closed as ' + HOW[x.l.how].toLowerCase() + ' in ' + no(x.o) + '.' };
    if (x.l.state === 'rask') return { text: x.o.owner + ' asked to return this lens. Accept the return first.' };
    if (x.l.state === 'used') return { text: x.o.owner + ' marked this lens as used. Ask him before you take it back.' };
    if (!CAN.includes(x.l.state)) return { text: 'This lens has not left the office. See ' + no(x.o) + '.' };
    const early = x.l.state === 'transit', ret = !!x.l.ret, why = run(x.o, 'back', { sn: p.serial }); return why ? { text: why } : { ok: true, warn: early, text: 'Serial ' + p.serial + ' is back from ' + x.o.hospital + (ret && toCredit(x.l) ? '. Now make the credit note.' : '. Closed.') + (early ? ' It was never marked delivered. Cancel its bill in SAP.' : '') };
  },
});

/* ---------- Photos in a form ---------- */
export function setPhoto(ref, n = '') {
  if (!form || !$('pprev' + n)) return; form['photo' + n] = ref; mark('pfile' + n, '');
  $('photoB' + n).textContent = ref ? 'Take again' : 'Take photo';
  $('pprev' + n).innerHTML = ref && thumb(ref, 'New photo') + '<span class="mut sm">Tap the photo and check that the text is readable</span>'; fillPhotos($('pprev' + n));
}

/* ---------- Payment ---------- */
const tick = (n, v, t, small, on = true) => `<label><input type="checkbox" name="${n}" value="${esc(v)}"${on ? ' checked' : ''}><span>${t}<small>${small}</small></span></label>`;
const ticked = (id) => [...$(id).querySelectorAll(':checked')].map((x) => x.value), byOrder = (l) => { const m = new Map(); l.forEach(([u, n]) => m.set(u, [...(m.get(u) || []), n])); return [...m]; };
const cut = (v) => { const i = v.indexOf('|'); return [v.slice(0, i), v.slice(i + 1)]; };
/* Does the same step in several orders and closes the form */
const runAll = (l, a, x, text) => { let bad = ''; l.forEach(([u, n]) => { const o = find(u); bad = (o ? run(o, a, x(n, o)) : CHANGED) || bad; }); save(); finish(bad || text); };
/* Salesperson: one payment can cover several invoices of the same customer */
export const paySheet = (id) => {
  const o = find(id), all = S.orders.filter((x) => sameCust(x, o)).flatMap((x) => payable(x).filter((e) => !e.p).map((e) => ({ x, e }))).sort((a, b) => payLeft(a.e) - payLeft(b.e)); if (!all.length) return finish('The office is already checking this payment');
  sheet({
    title: 'Add payment', sub: esc(o.hospital),
    body: `<fieldset class="pick" id="pin"><legend>Which invoices are paid?</legend>${all.map(({ x, e }) => tick('pin', x.uid + '|' + e.no, `<b>${esc(e.no)}</b>`, `${no(x)}, invoice of ${day(e.d)}, ${nLeft(payLeft(e))}${e.why ? '<br>Office: ' + esc(e.why) : ''}`, x === o)).join('')}${errP('pin')}</fieldset>
      ${field('pref', 'Payment reference', input('pref', '', code), { hint: 'UTR, cheque or receipt number' })}${photoBox('Photo of the payment proof', false, true)}<p class="mut sm">The office checks it. Only then the invoice is paid and the lock opens.</p>`,
    foot: go('Send to office'),
    submit: () => {
      const l = ticked('pin').map(cut); if (!check(['pin', l.length, 'Tick at least one invoice.'], ['pref', val('pref').length >= 3, 'Enter the payment reference.'], ['pfile', form.photo, 'Add a photo of the payment proof.'])) return;
      const g = crypto.randomUUID?.().slice(0, 8) || String(Date.now()), ref = val('pref').toUpperCase(), photo = form.photo; runAll(byOrder(l), 'pay', (n) => ({ no: n, g, ref, photo }), 'The office will check the payment');
    },
  });
};
/* Office: is the money there? g: the payment */
export function payCheck(g) {
  const all = S.orders.flatMap((o) => payable(o).filter((e) => e.p?.g === g).map((e) => ({ o, e }))); if (!all.length) return finish(CHANGED); const { o, e: { p } } = all[0];
  sheet({
    title: 'Check payment', sub: `${esc(o.hospital)}${sap(o)}`,
    body: `<p>Reference <b>${esc(p.ref)}</b>, from ${esc(o.events.findLast((e) => e.k === 'pay')?.who || o.owner)}</p><div class="pics">${thumb(p.photo, stamp(o, 'Payment', now()))}</div>
      <div class="uses" id="uses">${all.map(({ o: x, e }, i) => `<fieldset class="use"><legend class="vh">${esc(e.no)}</legend><span class="ln"><b>${esc(e.no)}</b><small>${no(x)}, invoice of ${day(e.d)}, ${nLeft(payLeft(e))}</small></span><div class="seg" style="--cols:2">${[['used', 'Fully paid'], ['back', 'Still open']].map(([k, t]) => `<label><input type="radio" name="pv-${i}" data-v="${esc(x.uid + '|' + e.no)}" value="${k}"><span>${t}</span></label>`).join('')}</div></fieldset>`).join('')}</div>${errP('uses')}
      ${field('pwhy', 'What is still open?', input('pwhy', '', 'required'), { hint: `For example: only a part is paid. ${esc(o.owner)} sees this`, hide: true })}`,
    foot: go('Save'),
    submit: () => {
      const l = [...document.querySelectorAll('#uses input:checked')], why = val('pwhy'), some = l.some((i) => i.value === 'back'); if (l.length < all.length) { $('usesE').textContent = 'Choose Fully paid or Still open for every invoice.'; $('uses').querySelector('input').focus(); return; }
      if (!check(['pwhy', !some || why, 'Write what is still open.'])) return; const yes = new Set(l.filter((i) => i.value === 'used').map((i) => i.dataset.v));
      runAll(byOrder(l.map((i) => cut(i.dataset.v))), 'payok', (n, x) => ({ yes: n.filter((k) => yes.has(x.uid + '|' + k)), not: n.filter((k) => !yes.has(x.uid + '|' + k)), why }), some ? o.owner + ' sees what is still open' : 'Payment accepted');
    },
  });
}
export const fitPay = () => { $('usesE').textContent = ''; $('pwhyF').hidden = !document.querySelector('#uses input[value=back]:checked'); };
/* The money is seen in the bank before the salesperson has sent a proof */
export const paidSheet = (id) => { const o = find(id), all = payable(o); orderForm(o, {
  title: 'Mark as paid', body: `<fieldset class="pick" id="pin"><legend>Which invoices are fully paid?</legend>${all.map((e) => tick('pin', e.no, `<b>${esc(e.no)}</b>`, `Invoice of ${day(e.d)}, ${nLeft(payLeft(e))}`, all.length === 1)).join('')}${errP('pin')}</fieldset>`, foot: go('Mark as paid'),
  submit: (c) => { const yes = ticked('pin'); if (!check(['pin', yes.length, 'Tick at least one invoice.'])) return; step(c, 'payok', { yes, not: [], why: '' }, 'Payment saved'); },
}); };
export const allowSheet = (id) => { const o = find(id), l = payLock(o); orderForm(o, {
  title: 'Allow this order?', body: `<div class="info r"><p>${l ? `Invoice ${esc(l.e.no)} is ${nLeft(-l.n)}. ` : ''}${esc(o.owner)}: ${esc(o.lock.why)}</p></div><p>Only this one order goes. The customer stays locked until the payment is in.</p>${field('awhy', 'Reason', input('awhy', '', 'required'), { hint: 'It is saved in the history with your name' })}`, foot: go('Allow this one order'),
  submit: (c) => { if (!check(['awhy', !!val('awhy'), 'Write the reason.'])) return; step(c, 'allow', { why: val('awhy') }, 'Allowed. Now check the stock and confirm'); },
}); };
/* ---------- Feedback letter of a sample ---------- */
export const letterSheet = (id) => { const o = find(id); orderForm(o, {
  title: 'Feedback submitted?', body: `<p>${esc(o.owner)} gave the feedback letter for this sample to the office.</p>${photoBox('Photo of the letter', true, true)}<p class="mut sm">Cover the patient name before you take the photo.</p>`, foot: go('Feedback submitted'),
  submit: (c) => step(c, 'letter', { photo: form.photo }, 'Feedback letter saved'),
}); };

/* ---------- Return of a billed lens ---------- */
const ways = (v) => `<fieldset class="people" id="rhow"><legend>How does it come back?</legend>${[['collect', 'users', 'Delivery person collects it', 'The office chooses who'], ['self', 'hand', 'Salesperson brings it', 'To the office'], ['courier', 'truck', 'By courier', 'After the office accepts']].map(([k, ic, t, s]) => `<label><input type="radio" name="rhow" value="${k}"${v === k ? ' checked' : ''}><span class="av" aria-hidden="true">${icon(ic)}</span><span><b>${t}</b><small>${s}</small></span></label>`).join('')}${errP('rhow')}</fieldset>`;
export function pickReturn() {
  const all = S.orders.filter((o) => o.owner === me() && ['delivered', 'closed'].includes(o.status)).flatMap((o) => o.lenses.filter(canReturn).map((l) => ({ o, l })));
  if (!all.length) return sheet({ title: 'Return a billed lens', body: '<p>No delivered lens is on this phone. For an older order, open the dashboard, search the serial or invoice number, and tap "Search older orders too".</p>' });
  openPick({ title: 'Which lens comes back?', hint: 'Serial number, hospital or lens', none: 'Not found. Search older orders in the dashboard.', groups: [['Delivered lenses', all.map(({ o, l }) => ({ id: o.uid + '|' + l.sn, main: 'Serial ' + l.sn + ', ' + short(l), sub: o.hospital + ', ' + no(o), find: full(l) + ' ' + (o.doc?.no || '') + ' ' + (l.inv || '') }))]], done: (v) => retSheet(...cut(v)) });
}
/* An order from the search in the office Sheet is not on this phone yet */
export const retOld = (id) => { const d = view.old.find((x) => x.uid === id); if (d && !find(id)) S.orders.push(d); retSheet(id); };
export function retSheet(id, sn) {
  const o = find(id), ls = o ? o.lenses.filter(canReturn) : []; if (!ls.length) return finish(CHANGED);
  orderForm(o, {
    title: 'Return a billed lens',
    body: `<fieldset class="pick" id="rl"><legend>${ls.length > 1 ? 'Which lenses come back?' : 'This lens comes back'}</legend>${ls.map((l) => tick('rl', l.sn, `<b>${esc(full(l))}</b>`, 'Serial ' + esc(l.sn), ls.length === 1 || l.sn === sn)).join('')}${errP('rl')}</fieldset>
      ${seg('rk', 'What is it?', [['return', 'Return'], ['damage', 'Damaged']], 'return')}
      ${field('rwhy', 'Reason', `<select id="rwhy" name="rwhy" required><option value="">Select reason</option>${opts(RETURN)}</select>`)}${field('rrem', 'What is damaged?', input('rrem', '', 'required'), { hide: true })}
      <div class="sb2" id="rdam" hidden>${photoBox('Letter of the customer, on the letterpad', false, true)}${photoBox('Photo of the damaged lens', true, true, '2')}<p class="mut sm">No patient name may be in a photo.</p></div>${ways('')}`,
    foot: go('Ask the office'),
    submit: (c) => {
      const s = ticked('rl'), dam = radio('rk') === 'damage', r = val('rwhy'), rem = val('rrem'), how = radio('rhow');
      if (!check(['rl', s.length, 'Tick the lens that comes back.'], ['rwhy', dam || r, 'Select a reason.'], ['rrem', !(dam || r === 'Other') || rem, 'Write it here.'], ['pfile', !dam || form.photo, 'Add a photo of the letter from the customer.'], ['rhow', !!how, 'Choose how it comes back.'])) return;
      step(c, 'retask', { sn: s, k: dam ? 'damage' : 'return', why: dam || r === 'Other' ? rem : r, how, photo: dam ? form.photo : '', photo2: dam ? form.photo2 : '' }, 'The office will check the return');
    },
  });
}
export const fitRet = () => { const dam = radio('rk') === 'damage'; $('rdam').hidden = !dam; $('rwhyF').hidden = dam; $('rrem').closest('.f').hidden = !dam && val('rwhy') !== 'Other'; document.querySelector('label[for=rrem]').textContent = dam ? 'What is damaged?' : 'Reason in your words'; };
const asks = (o) => o.lenses.filter((l) => l.state === 'rask');
export const retCheck = (id) => { const o = find(id), ls = asks(o), r = ls[0]?.ret; if (!r) return finish(CHANGED); const pic = (k) => { const e = o.events.findLast((x) => x.k === k); return e && r.k === 'damage' ? thumb(e.photo, stamp(o, PIC[k], e.t)) : ''; }; orderForm(o, {
  title: 'Check return', body: `<div class="lrs">${ls.map((l) => lensLine(l, 1, 'Serial ' + esc(l.sn))).join('')}</div><div class="info ${r.k === 'damage' ? 'r' : ''}"><p><b>${r.k === 'damage' ? 'Damaged' : 'Return'}</b>: ${esc(r.why)}</p></div><div class="pics">${pic('retask')}${pic('retpic')}</div>${ways(r.how)}<div id="rcol"${r.how === 'collect' ? '' : ' hidden'}>${people('col', 'Who collects it?')}</div>`,
  foot: `${go('Accept return')}${btn('retno', 'Do not accept', id, 'd w')}`,
  submit: (c) => { const how = radio('rhow'), who = radio('col') || ''; if (!check(['col', how !== 'collect' || who, 'Choose who collects it.'])) return; step(c, 'retok', { sn: asks(c).map((l) => l.sn), how, who }, (how === 'collect' ? who : c.owner) + ' sees it in his tasks'); },
}); };
export const retNo = (id) => { const o = find(id); orderForm(o, { title: 'Do not accept the return', body: field('nwhy', 'Reason', input('nwhy', '', 'required'), { hint: esc(o.owner) + ' sees this' }), foot: go('Do not accept', 'd2'), submit: (c) => { if (!check(['nwhy', !!val('nwhy'), 'Write the reason.'])) return; step(c, 'retno', { sn: asks(c).map((l) => l.sn), why: val('nwhy') }, c.owner + ' will see this'); } }); };
export const retSent = (id) => { const o = find(id), of = (c) => c.lenses.filter((l) => l.state === 'rsend'); orderForm(o, {
  title: 'Return by courier', body: `<div class="lrs">${of(o).map((l) => lensLine(l, 1, 'Serial ' + esc(l.sn))).join('')}</div>${field('rcou', 'Courier', input('rcou', 'Professional Courier', 'required'))}${field('rpod', 'POD number', input('rpod', '', code))}${photoBox('Photo of the POD copy', false, true)}`, foot: go('Sent to office'),
  submit: (c) => { if (!check(['rcou', !!val('rcou'), 'Enter the courier name.'], ['rpod', !!val('rpod'), 'Enter the POD number.'], ['pfile', form.photo, 'Add a photo of the POD copy.'])) return; step(c, 'retsent', { sn: of(c).map((l) => l.sn), ref: val('rcou') + ', POD ' + val('rpod').toUpperCase(), photo: form.photo }, 'The office waits for the lens'); },
}); };
export const creditSheet = (id) => { const o = find(id), of = (c) => c.lenses.filter(toCredit); if (!of(o).length) return finish(CHANGED); orderForm(o, {
  title: 'Settle the return', body: `<div class="lrs">${of(o).map((l) => lensLine(l, 1, 'Serial ' + esc(l.sn))).join('')}</div>${seg('cas', 'What does the customer get?', [['credit', 'Credit note'], ['replace', 'New lens']], 'credit')}${field('cno', 'Credit note number', input('cno', '', code))}<p id="crep" hidden>${esc(o.owner)} orders the new lens. The old invoice stays and must be paid. The new lens has no payment.</p>`, foot: go('Save'),
  submit: (c) => { const as = radio('cas'), cn = val('cno').toUpperCase(); if (!check(['cno', as !== 'credit' || cn, 'Enter the credit note number.'])) return; step(c, 'credit', { sn: of(c).map((l) => l.sn), as, cn: as === 'credit' ? cn : '' }, (y) => as === 'credit' ? y.status === 'closed' ? 'Saved. The order is closed' : 'Credit note saved' : c.owner + ' can order the new lens'); },
}); };
export const fitCredit = (v) => { $('cnoF').hidden = v !== 'credit'; $('crep').hidden = v === 'credit'; };

/* ---------- The person, PIN, staff and the office link ---------- */
export const app = { version: 'dev', install: null, update: false };   // filled when the app starts
const row = (a, ic, t, small, id = '') => `<li><button type="button" data-a="${a}" data-id="${id}">${icon(ic)}<span>${t}<small>${small}</small></span>${icon('chev')}</button></li>`;
export function meSheet() {
  const office = role() === 'office', a = OFFICE && alerts(), bell = !a || (a === 'no' && !iPhone) ? '' : row(a === 'on' ? 'alertsoff' : a === 'off' ? 'alertson' : 'close', 'bell', a === 'on' ? 'Alerts are on' : 'Alerts are off', { on: 'New work shows also when the app is closed. Tap to turn off.', off: 'Tap to see new work at once, also when the app is closed', blocked: 'This phone blocks them. Open the settings of the app or browser, then Notifications, and allow them.', no: 'On an iPhone, first add the app to the Home Screen and open it there' }[a]);
  sheet({
    title: esc(me()), sub: ROLE[role()] + '. Every step you do is saved with your name, date and time.',
    body: `<ul class="rows">${app.update ? row('update', 'install', 'New version ready', 'Tap to update. Your orders stay.') : ''}${OFFICE && role() !== 'delivery' ? row('invite', 'users', 'Add a phone', 'Send the office link to a staff member') : ''}${office ? row('lenslist', 'list', 'Lens list', lensRows().length ? plural(lensRows().length, 'product number') : 'Which product number is which lens') : ''}${OFFICE && office ? row('pins', 'key', 'Forgotten PIN', 'Let a person choose a new PIN') : ''}${bell}${row('pinform', 'key', 'Change my PIN', 'Four digits')}${app.install ? row('install', 'install', 'Install app', 'Opens from the home screen, also without internet') : ''}</ul>
      <section><h2>${OFFICE ? 'More' : 'Demo tools'}</h2><ul class="rows">${OFFICE ? row('demo', 'eye', 'Open the demo', 'Sample orders to practise with. The office data stays safe.') : `${link ? row('office', 'cloudok', 'Open the office app', 'Back to the real orders') : ''}${row('skip', 'clock', 'Move the demo clock 1 day', 'Now ' + when(now()) + '. See what becomes late.')}${row('reset', 'reset', 'Reset the demo', 'Removes your test orders and photos')}`}</ul></section>
      <div class="mut sm"><p id="store">Checking the storage…</p><p>Version ${esc(app.version)}</p></div>`,
    foot: btn('logout', 'Log out', '', 'w big', 'out'),
  });
  usage().then((t) => { if ($('store')) $('store').textContent = t; });
}
export function netSheet() {
  const n = unsent(); if (!OFFICE) return sheet({ title: 'This is the demo', body: '<p>All orders here are samples. They stay on this phone and nobody else can see them.</p>', foot: `<div class="acts">${link ? btn('office', 'Open the office app', '', 'p big') : btn('joinform', 'I have an office link', '', 'p big')}</div>` });
  sheet({ title: net.off ? 'No connection' : n ? 'Sending' : 'Everything is saved', body: `<p>${n ? `${plural(n, 'change')} from this phone still ${n === 1 ? 'has' : 'have'} to go to the office. ${net.off ? 'It happens by itself when the phone is online. You can keep working.' : ''}` : 'The office Sheet has every step from this phone.'}</p>${net.last ? `<p class="mut">Last contact with the office: ${when(net.last)}</p>` : ''}`, foot: btn('syncnow', 'Try now', '', 'p w big') });
}
export async function inviteSheet() {
  sheet({ title: 'Add a phone', sub: 'Only for people of this office', body: '<p id="inv">Getting the link…</p>' }); let r; try { r = await ask({ a: 'link' }); } catch { r = {}; } if (!$('inv')) return;
  if (!r.link) { $('inv').textContent = 'The link could not be loaded. Check the internet, then try again.'; return; }
  const t = 'Lens tracking, office app. Open this link once on your phone, tap your name and choose a PIN:\n' + r.link; sheet({ title: 'Add a phone', sub: 'Only for people of this office', body: `<p>Send this link to the staff member. He opens it once, taps his name and chooses his own PIN.</p><p class="mut sm">His name must be in the Staff tab of the office Sheet. Do not post the link outside the office.</p>`, foot: shareRow(t, true) });
}
export const joinSheet = () => sheet({ title: 'Office link', body: `${field('jl', 'Paste the link from your office', input('jl', '', 'type="url" inputmode="url" autocorrect="off" spellcheck="false" required'), { hint: 'It starts with https and has #join= in it' })}`, foot: go('Connect'), submit: () => { app.join(val('jl')) || check(['jl', false, 'This is not an office link. Copy the whole link again.']); } });
export const pinsSheet = () => sheet({ title: 'Forgotten PIN', sub: 'The person then logs in again and chooses a new PIN.', body: Object.keys(ROLE).map((r) => `<section><h2>${ROLE[r]}</h2><ul class="det">${STAFF[r].map((n) => `<li class="lens"><b>${esc(n)}</b>${n === me() ? '<span class="mut sm">You</span>' : btn('resetpin', 'Reset', n, '', '', 'PIN of ' + n)}</li>`).join('')}</ul></section>`).join('') });
export const pinSheet = () => { const pin = (id, t, h) => field(id, t, `<input id="${id}" name="${id}" type="password" inputmode="numeric" maxlength="4" autocomplete="${id === 'np0' ? 'current' : 'new'}-password" required>`, h && { hint: h }); sheet({
  title: 'Change my PIN', body: (OFFICE ? pin('np0', 'Old PIN') : '') + pin('np1', 'New PIN', 'Four digits') + pin('np2', 'Same PIN again'), foot: go('Save PIN'),
  submit: async () => {
    const a = val('np1');
    if (!check(['np0', !OFFICE || /^\d{4}$/.test(val('np0')), 'Enter your old PIN.'], ['np1', /^\d{4}$/.test(a), 'Enter 4 digits.'], ['np1', OFFICE || a !== FIRST_PIN, 'Choose a different PIN from ' + FIRST_PIN + '.'], ['np2', !/^\d{4}$/.test(a) || a === val('np2'), 'The two PINs are not the same.'])) return;
    if (!OFFICE) { S.pins[me()] = await hash(me(), a); save(); return finish('PIN changed'); }
    let r; try { r = await ask({ a: 'pin', old: val('np0'), pin: a }); } catch { r = {}; } if (check(['np0', r.ok || r.error !== 'old', 'The old PIN is not right.'], ['np1', r.ok || r.error === 'old', 'Not saved. Check the internet.'])) finish('PIN changed');
  },
}); };

/* ---------- Lens list: which product number is which lens ---------- */
export function lensListSheet() {
  const all = lensRows(), hand = all.filter((x) => x.ask).sort((a, b) => b.t - a.t), sets = new Map(); all.filter((x) => !x.ask).forEach((x) => sets.set(x.i, (sets.get(x.i) || 0) + 1));
  const one = (x) => `<li class="lens"><span class="ln"><b>${esc(full({ i: x.i, power: x.p, cyl: x.c, size: x.s, axis: x.x }))}</b><small>${x.no}<br>${esc(x.by)}, ${when(x.t)}</small></span>${btn('droplens', 'Remove', x.no, 'd', '', x.no)}</li>`;
  sheet({
    title: 'Lens list', sub: all.length ? plural(all.length, 'product number') : 'Empty',
    body: `<p>The square code on the front of a box has a product number. This list says which lens it is, so a box with a wrong model, power or cylinder is stopped.</p>${all.length ? '' : '<p>Without a list the app asks once for each new product number: which lens is this?</p>'}
      ${hand.length ? `<section><h2>Answered while scanning</h2><ul class="det">${hand.slice(0, 100).map(one).join('')}</ul><p class="mut sm">Is an answer wrong? Remove it. The app asks again at the next box.</p></section>` : ''}
      ${sets.size ? `<section><h2>From Excel</h2><ul class="det">${[...sets].sort().map(([i, n]) => `<li class="lens"><b>${esc(itemText(item(i)).filter(Boolean).join(', '))}</b><span class="mut">${plural(n, 'number')}</span></li>`).join('')}</ul></section>` : ''}`,
    foot: btn('addlens', 'Add from Excel', '', 'p w big', 'plus'),
  });
}
export const addLensSheet = () => sheet({
  title: 'Add from Excel', sub: 'Product number, model number, power, cylinder',
  body: `<p>Copy these four columns in Excel and paste them here, or choose a CSV file.</p>${field('rows', 'Rows', '<textarea id="rows" name="rows" rows="8" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" required></textarea>', { hint: 'A title row is fine. Only toric lenses need the cylinder.' })}
    <label class="b" for="rfile">${icon('clip')}Choose CSV file<input class="file" type="file" id="rfile" accept=".csv,.txt,text/csv,text/plain"></label>`,
  foot: go('Save list'),
  submit: () => {
    const r = readRows($('rows').value), t = now(), more = r.bad.length - 3;
    if (!check(['rows', !r.bad.length, r.bad.slice(0, 3).join('. ') + (more > 0 ? `. And ${plural(more, 'more line')}` : '') + '.'], ['rows', r.n > 0, 'Paste the rows here.'], ['rows', r.n <= 3000, 'Paste up to 3000 rows at a time.'])) return;
    const e = addLenses(Object.fromEntries(Object.entries(r.out).map(([nr, x]) => [nr, { ...x, x: '', by: me(), t }]))); if (!check(['rows', !e, e])) return;
    finish(plural(r.n, 'product number') + ' saved');
  },
});
export const removeLens = (nr) => { dropLens(nr); lensListSheet(); };

/* ---------- Demo reset and names ---------- */
export const resetSheet = () => { sheet({ title: 'Reset the demo?', body: '<p>Your test orders and photos will be removed and the sample orders come back. PINs, staff names and the lens list stay.</p>', foot: `<div class="acts">${btn('close', 'Keep my tests', '', 'p big')}${btn('resetyes', 'Reset demo', '', 'd big')}</div>` }); safe(); };
export const namesSheet = () => sheet({
  title: 'Staff names', sub: 'These names stay only on this phone.',
  body: `${field('nm', 'Names', `<textarea id="nm" name="nm" rows="9" autocomplete="off" autocorrect="off" spellcheck="false" required>${esc(Object.keys(ROLE).map((r) => ROLE[r] + ': ' + STAFF[r].join(', ')).join('\n\n'))}</textarea>`, { hint: 'Separate the names with commas.' })}<p class="mut sm">Names in the saved orders change too. A person with a changed name starts again with PIN ${FIRST_PIN}.</p>`,
  foot: go('Save names'),
  submit: () => { const a = readNames(val('nm')), e = a.bad || useNames(a.out); if (!check(['nm', !e, e])) return; save(); finish('Names saved on this phone'); },
});
