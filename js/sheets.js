/* Everything that opens from below: order details, forms and the scan steps. */
import {
  $, S, STAFF, ROLE, HOSPITALS, TYPES, HOLD, REJECT, METHODS, STEPS, EV, FIRST_PIN, esc, pw, me, role, now, iso, day, when, plural, span, srhT, find, allLenses, openLenses, log, save, act, duty,
  isOpen, isBox, stepNo, waitingText, readNames, useNames, hash,
} from './core.js';
import { CYLS, cy, full, toric, lensNames, lensRows, addLenses, dropLens, clearLenses, readRows, sampleNo } from './lenslist.js';
import { thumb, fillPhotos, usage } from './photos.js';
import { openScan, gotCode, say } from './scan.js';
import {
  icon, av, tag, btn, lensLine, lensList, lensText, kindIcon, tone, statusText, ring, lateTag, opts, errP, field, input, val, radio, seg, photoBox, mark, notWrong, check, sheet, finish, touched, form,
} from './ui.js';
import { countTasks } from './views.js';

const head = (o) => `${o.id}, ${esc(o.hospital)}`;
/* A form for one order. If the order changed meanwhile, in another window for example, nothing is saved. */
function orderForm(o, s) {
  const n = o.events.length, { submit } = s;
  sheet({ sub: head(o), ...s, submit: () => { const c = find(o.id); if (!c || c.events.length !== n) return finish(CHANGED); submit(c); } });
}
const CHANGED = 'This order was changed meanwhile. Please check it again';
const go = (t, c = 'p') => `<button class="b w big ${c}">${t}</button>`;

/* ---------- Share ---------- */
export const share = { text: '' };
export const message = (o) => {
  const e = o.events.at(-1);
  return `*${o.id}* ${TYPES[o.type]} order by ${o.owner}${o.srh ? '\nSRH: ' + o.srh : ''}\n${o.hospital}\n${lensText(o.lenses)}\nStatus: ${EV[o.status]}${o.status === 'hold' ? ' (' + o.hold.reason + ', expected ' + day(o.hold.date) + ')' : o.status === 'rejected' ? ' (' + o.reason + ')' : ''}${o.doc ? '\n' + o.doc.kind + ': ' + o.doc.no : ''}${o.pack && !['delivered', 'closed'].includes(o.status) ? '\n' + act.team(o) : ''}${o.ship ? '\n' + METHODS[o.ship.method] + (o.ship.pod ? ', POD ' + o.ship.pod : '') : ''}\n${when(e.t)}${e.who ? ' by ' + e.who : ''}`;
};
const shareRow = (txt, main) => { share.text = txt; return `<div class="acts"><a class="b ${main ? 'p' : ''}" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(txt)}">${icon('chat')}Share on WhatsApp</a>${btn('copy', 'Copy', '', '', 'copy')}</div>`; };

/* ---------- Order details ---------- */
const stamp = (o, k, t) => o.id + '_' + k + '_' + new Date(t).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ /g, '-');
const pics = (o, e) => e.k === 'invoiced' ? o.lenses.map((l) => thumb(l.photo, stamp(o, 'Label-' + l.sn, e.t))).join('') : thumb(e.photo, stamp(o, e.k === 'dispatched' ? (o.ship?.method === 'bus' ? 'Bus-slip' : 'POD') : e.k === 'delivered' ? 'Signed-copy' : 'Photo', e.t));
/* What this person can do with this order now */
function next(o) {
  const r = role(), n = me(), s = o.status, out = [];
  if (r === 'sales' && o.owner === n) {
    if (s === 'rejected' && !o.seen) out.push(btn('again', 'Correct and order again', o.id, 'p big'));
    if (s === 'dispatched' && o.ship.method !== 'hand') out.push(btn('deliver', 'Mark delivered', o.id, 'p big'));
    if (o.lenses.some((l) => l.state === 'at')) out.push(btn('reply', 'Lens used or not?', o.id, 'p big'));
  }
  if (r === 'office') {
    if (s === 'ordered') out.push(btn('confirm', 'Confirm', o.id, 'p big', 'check'), btn('hold', 'Hold', o.id, 'big'), btn('reject', 'Reject', o.id, 'd big'));
    if (s === 'hold') out.push(btn('confirm', 'Stock is ready, confirm', o.id, 'p big'), btn('reject', 'Reject', o.id, 'd big'));
    if (s === 'confirmed') out.push(btn('bill', 'Scan and bill', o.id, 'p big', 'scan'));
    if (o.lenses.some((l) => l.state === 'used')) out.push(btn('usedbill', 'Add invoice number', o.id, 'p big', 'receipt'));
    if (o.lenses.some((l) => l.state === 'at' && l.kind === 'standby' && !l.informed)) out.push(btn('inform', 'Inform ' + esc(o.owner), o.id, 'p big', 'bell'));
  }
  if (r === 'delivery') {
    if (s === 'invoiced' && o.pack === n) out.push(btn('dispatch', o.deliv === n ? 'Scan and dispatch' : 'Scan and pack', o.id, 'p big', 'scan'));
    if (s === 'packed' && o.deliv === n) out.push(btn('dispatch', 'Take and dispatch', o.id, 'p big', 'box'));
    if (s === 'dispatched' && o.ship.method === 'hand' && o.deliv === n) out.push(btn('deliver', 'Mark delivered', o.id, 'p big'));
    const l = o.lenses.find((x) => x.state === 'collect' && duty(o, x).who === n); if (l) out.push(btn('collect', 'Scan to collect', o.id + '/' + l.sn, 'p big', 'scan'));
  }
  return out.join('');
}
export function detail(id) {
  const o = find(id); if (!o) return; const r = role(), last = o.events.at(-1), c = tone(o), n = stepNo(o) + 1, stop = c === 'stop', acts = next(o);
  const name = (k) => k === 'dispatched' && o.pack !== o.deliv ? 'Dispatched' : EV[k], main = [...STEPS.map((s) => s[0]), 'packed'];
  const line = (e, i) => {
    const gap = i ? e.t - o.events[i - 1].t : 0, k = e.k, cls = k === 'closed' ? 'end' : ['rejected', 'cancelled', 'wrong'].includes(k) ? 'stop' : main.includes(k) ? 'main' : 'side';
    return `<li class="${cls}"><span class="dot">${icon(kindIcon(k, k === 'dispatched' ? o.ship?.method : ''))}</span><div class="tx"><b>${name(k)}</b><p><time datetime="${new Date(e.t).toISOString()}">${when(e.t)}</time>${e.who ? ', ' + esc(e.who) : ''}${gap > 6e4 ? `, after ${span(gap)}` : ''}</p>${e.note ? `<p class="nt">${esc(e.note)}</p>` : ''}<div class="pics">${pics(o, e)}</div></div></li>`;
  };
  const rest = stop ? [] : STEPS.slice(stepNo(o) + 1).map((s) => `<li class="todo"><span class="dot">${icon(kindIcon(s[0]))}</span><div class="tx"><b>${name(s[0])}</b></div></li>`);
  const lensRow = (l) => {
    const u = isOpen(l) && duty(o, l);
    return `<li class="lens">${lensLine(l, 1, l.sn ? `Serial ${esc(l.sn)}${l.expiry ? '<br>Expiry ' + esc(l.expiry) : ''}${l.eye ? '<br>Checked by eye' : ''}${u ? `<br>Now with ${esc(u.name)}: ${esc(u.why)}` : l.inv ? '<br>Invoice ' + esc(l.inv) : ''}` : 'Not scanned yet')}${u ? lateTag(u) : l.how ? tag(esc(l.how[0].toUpperCase() + l.how.slice(1)), 'g') : ''}</li>`;
  };
  const scanned = o.lenses.some((l) => l.sn);
  sheet({
    title: esc(o.hospital), sub: `${o.id}, ${TYPES[o.type].toLowerCase()} order by ${esc(o.owner)}`,
    body: `<div class="now ${c}">${ring(o, stop || c === 'wait' ? 1 : n, 'lg', stop ? 'Stopped' : `Step ${n} of 6`)}<div><b>${statusText(o)}</b><p>${esc(waitingText(o))}</p>${['closed', 'cancelled', 'rejected'].includes(o.status) ? '' : `<p>${span(now() - last.t)} at this step</p>`}</div></div>
      ${o.type === 'sample' ? `<p>${tag(o.srh ? esc(srhT(o)) : 'SRH number missing', o.srh ? '' : 'r')}</p>` : ''}
      <section><h2>${scanned ? 'Lenses' : 'Ordered lenses'}</h2>${scanned ? `<ul class="det">${o.lenses.map(lensRow).join('')}</ul>` : lensList(o.lenses)}</section>
      ${o.pack && !stop ? `<section><div class="hd"><h2>Delivery</h2>${r === 'office' && act.canAssign(o) ? `<button type="button" class="lnk" data-a="assign" data-id="${o.id}">Change<span class="vh"> delivery person</span></button>` : ''}</div><div class="who2"><p>${o.pack === o.deliv ? `${av(o.pack)}<span>${esc(o.pack)}<small>Packs and delivers</small></span>` : `${av(o.pack)}<span>${esc(o.pack)}<small>Packs</small></span></p><p>${av(o.deliv)}<span>${esc(o.deliv)}<small>Delivers</small></span>`}</p></div></section>` : ''}
      <section><h2>Timeline</h2><ol class="tl">${o.events.map(line).concat(rest).join('')}</ol></section>
      ${o.ship && /^https:\/\//.test(o.ship.link || '') ? `<a class="b" target="_blank" rel="noopener" href="${esc(o.ship.link)}">${icon('link')}Open courier tracking</a>` : ''}
      ${shareRow(message(o))}
      ${r === 'office' && act.canUnconfirm(o) ? btn('unconfirm', 'Undo confirm', o.id, '', 'undo') : ''}${o.owner === me() && ['ordered', 'hold', 'confirmed'].includes(o.status) ? btn('cancel', 'Cancel order', o.id, 'd') : ''}`,
    foot: acts && `<div class="acts">${acts}</div>`,
  });
}

/* ---------- New order ---------- */
const num = (i) => i.toFixed(1), powers = (a, b) => Array.from({ length: (b - a) * 2 + 1 }, (_, i) => [a + i / 2, num(a + i / 2)]);
const POWERS = [['Most used', powers(18, 25.5)], ['Lower', powers(0, 17.5)], ['Higher', powers(26, 35)]];
const GRID = globalThis.CSS?.supports('appearance', 'base-select');   // else the phone shows its own list
const powerPick = (id, v, first, more = '') => `<select id="${id}" name="${id}" class="power${first === 'Select' ? '' : ' any'}" ${more}><option value="">${first}</option>${POWERS.map(([t, l]) => `<optgroup label="${t}">${GRID ? `<legend>${t}</legend>` : ''}${opts(l, v)}</optgroup>`).join('')}</select>`;
let D = null;                                   // the order being written, also saved as a draft
export const draft = () => D;
const blank = () => ({ type: 'commercial', srh: '', hospital: '', area: 'local', other: '', items: [{ model: '', power: '', cyl: '', qty: 1 }], standby: true, sp: '', sc: '', note: '', by: me() });
export function newOrder() { D = S.draft?.by === me() ? S.draft : blank(); orderSheet(); }
export function orderAgain(id) {
  const o = find(id), m = new Map(); o.lenses.filter((l) => l.kind === 'order').forEach((l) => { const k = full(l); m.has(k) ? m.get(k).qty++ : m.set(k, { model: l.model, power: l.power, cyl: l.cyl || '', qty: 1 }); });
  const s = o.lenses.find((l) => l.kind === 'standby');
  D = { ...blank(), type: o.type, srh: o.srh, hospital: o.isNew ? 'other' : o.hospital, other: o.isNew ? o.hospital : '', area: o.area, items: [...m.values()], standby: !!s, sp: s ? s.power : '', sc: s?.cyl || '', note: o.note, from: o.id }; orderSheet();
}
const cylPick = (id, v, first, more = '') => `<select id="${id}" name="${id}" ${more}><option value="">${first}</option>${opts(CYLS.map((c) => [c, cy(c)]), v)}</select>`;
const namePick = (id, v, more = '') => `<select id="${id}" name="${id}" required ${more}><option value="">Select</option>${opts(lensNames(), v)}`;
const lineRow = (it, i) => `<div class="line" role="group" aria-label="Lens ${i + 1}">${field('m' + i, 'Lens name', namePick('m' + i, it.model, `data-line="${i}" data-k="model"`) + '</select>')}${field('p' + i, 'Power', powerPick('p' + i, it.power, 'Select', `data-line="${i}" data-k="power" required`))}
  ${field('c' + i, 'Cylinder', cylPick('c' + i, it.cyl ?? '', 'Select', `data-line="${i}" data-k="cyl" required`), { hide: !toric(it.model) })}
  ${field('q' + i, 'Quantity', `<div class="step"><button type="button" data-a="less" data-id="${i}" aria-label="One less">${icon('minus')}</button><input id="q${i}" name="q${i}" data-line="${i}" data-k="qty" type="number" inputmode="numeric" min="1" max="50" value="${esc(it.qty)}" required><button type="button" data-a="more" data-id="${i}" aria-label="One more">${icon('plus')}</button></div>`)}${D.items.length > 1 ? `<button type="button" class="ib x" data-a="delline" data-id="${i}" aria-label="Remove lens ${i + 1}">${icon('x')}</button>` : ''}</div>`;
export const drawLines = () => { $('lines').innerHTML = D.items.map(lineRow).join(''); notWrong($('lines')); fitOrder(); };
/* Shows only the fields this order needs, and the total */
export function fitOrder() {
  const std = D.type !== 'consignment', n = D.items.reduce((a, i) => a + (+i.qty || 0), 0), any = D.items.some((i) => i.power !== '');
  $('srhF').hidden = D.type !== 'sample'; $('otherF').hidden = $('areaF').hidden = D.hospital !== 'other'; $('stbyF').hidden = !std; $('consT').hidden = std; $('spF').hidden = !D.standby;
  D.items.forEach((it, i) => { $('c' + i + 'F').hidden = !toric(it.model); }); $('scF').hidden = !D.standby || !toric(D.items[0].model);
  $('sum').textContent = any ? plural(n, 'lens') + (std && D.standby ? ' and 1 standby' : '') : ''; S.draft = D; save();
}
function orderSheet() {
  sheet({
    title: D.from ? 'Order again' : 'New order', sub: D.from ? 'Corrects ' + D.from : '',
    body: `${seg('otype', 'Order type', Object.entries(TYPES), D.type)}
      ${field('srh', 'SRH number', input('srh', D.srh, 'autocapitalize="characters" autocorrect="off" spellcheck="false" required'), { hint: 'A sample order cannot go without it' })}
      ${field('hos', 'Hospital', `<select id="hos" name="hos" required><option value="">Select hospital</option>${opts(HOSPITALS.map((h) => h[0]), D.hospital)}<option value="other"${D.hospital === 'other' ? ' selected' : ''}>Not in this list</option></select>`)}
      ${field('other', 'Hospital name and city', input('other', D.other, 'required'))}${field('area', 'Area', `<select id="area" name="area">${opts([['local', 'Local'], ['out', 'Outstation']], D.area)}</select>`)}
      <div><div class="lines" id="lines"></div><button type="button" class="lnk" data-a="addline">${icon('plus')}Add another lens</button></div>
      <div class="group2" id="stbyF"><label class="switch" for="stby">Send 1 standby lens<input type="checkbox" role="switch" id="stby" name="stby"${D.standby ? ' checked' : ''}></label>${field('sp', 'Standby power', powerPick('sp', D.sp, 'Same as first lens'))}${field('sc', 'Standby cylinder', cylPick('sc', D.sc ?? '', 'Same as first lens'))}</div>
      <p class="mut sm" id="consT">Consignment has no standby. Every lens stays open under the hospital until it is invoiced or returned.</p>
      ${field('note', 'Note for office', input('note', D.note), { opt: true })}`,
    foot: `<p class="sum" id="sum" aria-live="polite"></p>${go('Place order')}`,
    submit: placeOrder,
  });
  drawLines();
}
function placeOrder() {
  const srh = D.srh.trim().toUpperCase(), other = D.hospital === 'other', std = D.type !== 'consignment';
  if (!check(['srh', D.type !== 'sample' || srh.length >= 3, 'Enter the SRH number.'], ['hos', !!D.hospital, 'Select the hospital.'], ['other', !other || D.other.trim(), 'Enter the hospital name and city.'],
    ...D.items.flatMap((i, n) => [['m' + n, !!i.model, 'Select the lens name.'], ['p' + n, i.power !== '', 'Select the power.'], ['c' + n, !toric(i.model) || !!i.cyl, 'Select the cylinder.'], ['q' + n, Number.isInteger(+i.qty) && +i.qty >= 1 && +i.qty <= 50, 'Enter 1 to 50.']]))) return;
  const h = HOSPITALS.find((x) => x[0] === D.hospital);
  const o = act.create({ type: D.type, srh, hospital: other ? D.other.trim() : D.hospital, area: other ? D.area : h[1], isNew: other, note: D.note.trim(), items: D.items.map((i) => ({ model: i.model, power: +i.power, cyl: toric(i.model) ? +i.cyl : null, qty: +i.qty })), standby: std && D.standby, standbyPower: D.sp === '' ? undefined : +D.sp, standbyCyl: toric(D.items[0].model) && D.sc ? +D.sc : undefined });
  const f = D.from && find(D.from); if (f) f.seen = true;
  S.draft = D = null; save();
  sheet({ title: 'Order placed', sub: o.id, body: `<div class="now done">${ring({ status: 'closed' }, 6, 'lg')}<div><b>The office has it now</b><p>${esc(STAFF.office.join(', '))} can all see it.</p></div></div><p class="quote">${esc(message(o))}</p>`, foot: shareRow(message(o), true) });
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
    hold ? act.hold(c, r, val('exp'), val('rem')) : act.reject(c, r, val('rem')); save(); finish(c.owner + ' will see this in his tasks');
  },
}); };
const safe = () => $('sheet').querySelector('.sf button').focus();   // the harmless answer comes first
export const cancelSheet = (id) => { sheet({ title: 'Cancel this order?', sub: head(find(id)), body: '<p>It will stop here. The record stays in the list and cannot be deleted.</p>', foot: `<div class="acts">${btn('close', 'Keep the order', '', 'p big')}${btn('cancelyes', 'Cancel order', id, 'd big')}</div>` }); safe(); };
/* Delivery people to choose from, with how busy each one is now */
const people = (id, legend, v, same) => `<fieldset class="people" id="${id}"><legend>${legend}</legend>${same ? `<label><input type="radio" name="${id}" value=""${v === '' ? ' checked' : ''}><span class="av" aria-hidden="true">${icon('user')}</span><b>Same person</b></label>` : ''}${STAFF.delivery.map((n) => { const c = countTasks('delivery', n); return `<label><input type="radio" name="${id}" value="${esc(n)}"${v === n ? ' checked' : ''}>${av(n)}<span><b>${esc(n)}</b><small>${c ? plural(c, 'task') : 'Free now'}</small></span></label>`; }).join('')}${errP(id)}</fieldset>`;
export const assignSheet = (id) => { const o = find(id), packed = o.status !== 'invoiced'; orderForm(o, {
  title: 'Change delivery person', body: `${packed ? `<p>Packed by <b>${esc(o.pack)}</b></p>` : people('pk', 'Who packs?', o.pack)}${people('dl', 'Who delivers?', !packed && o.deliv === o.pack ? '' : o.deliv, !packed)}`, foot: go('Save'),
  submit: (c) => { const p = packed ? c.pack : radio('pk'), d = radio('dl') || p; if (!check(['dl', p !== c.pack || d !== c.deliv, 'Nothing is changed. Choose another person.'])) return; act.assign(c, p, d); save(); finish(act.team(c)); },
}); };

/* ---------- Office: scan and bill ---------- */
const slot = (l, ok, x = '') => `<li class="slot ${ok ? 'ok' : ''}">${lensLine(l, 1, l.sn ? 'Serial ' + esc(l.sn) : 'Not scanned yet')}<span class="end">${x}<span class="st">${icon('check')}<span class="vh">${ok ? 'Scanned' : 'Not scanned'}</span></span></span></li>`;
/* Sample boxes: the code on the front has the product number, the code on the back does not */
const newSn = () => String(900020000 + Math.floor(Math.random() * 79999)), year = () => new Date(now()).getFullYear();
const lotOf = (p) => 'HC26G' + String(Math.floor(1000 + Math.random() * 8999)) + String(Math.round(p * 100)).padStart(4, '0');
const front = (l, no = sampleNo(l.model, l.power, l.cyl)) => `01${no}11${year() % 100}010117${(year() + 3) % 100}083110${lotOf(l.power)}<GS>21${newSn()}`;
const back = (l) => `${newSn()} ${l.power.toFixed(1)} ${lotOf(l.power)} ${year() + 3}/08`;
const NEAR = { 'Eyecryl ACTV Toric': 'Eyecryl Toric', 'Eyecryl SERT Toric': 'Eyecryl Toric', 'Eyecryl Toric': 'Eyecryl ACTV Toric', 'Eyecryl Plus': 'Eyecryl SERT' };
export function billSheet(id) {
  const o = find(id), left = o.lenses.filter((l) => !l.sn).length, list = `<ul class="slots">${o.lenses.map((l, i) => slot(l, l.sn, l.sn ? btn('unscan', 'Undo', o.id + '/' + i, '', '', 'serial ' + l.sn) : '')).join('')}</ul>`;
  if (left) return sheet({ title: 'Scan and bill', sub: head(o), body: `${list}<p class="mut sm">Scan all boxes first. Then make the bill for the same serial numbers.</p>`, foot: btn('scanbill', `Scan box, ${left} left`, o.id, 'p w big', 'scan') });
  const kind = o.type === 'commercial' ? 'Invoice' : 'Delivery challan';
  orderForm(o, {
    title: 'Scan and bill',
    body: `${list}${seg('dkind', 'Document', [['Invoice', 'Invoice'], ['Delivery challan', 'Delivery challan']], kind)}${field('dno', 'Document number', input('dno', '', 'autocapitalize="characters" autocorrect="off" spellcheck="false" required'), o.lenses.some((l) => l.kind === 'standby') ? { hint: 'Do not bill the standby lens now. It is billed only if the hospital uses it.' } : {})}${people('pk', 'Who packs?')}${people('dl', 'Who delivers?', '', true)}`,
    foot: go('Save and send to delivery'),
    submit: (c) => {
      const no = val('dno'), p = radio('pk');
      if (!check(['dno', !!no, 'Enter the document number.'], ['dno', !act.docUsed(no), 'This number is already used in another order.'], ['pk', !!p, 'Choose who packs this order.'])) return;
      act.bill(c, radio('dkind'), no, p, radio('dl')); save(); finish(act.team(c));
    },
  });
}
export function unscan(x) { const [id, i] = x.split('/'), o = find(id); if (o.status !== 'confirmed') return finish(CHANGED); act.unscan(o.lenses[+i]); save(); billSheet(id); }
export function cancelOrder(id) { const o = find(id); if (!['ordered', 'hold', 'confirmed'].includes(o.status)) return finish(CHANGED); act.cancel(o); save(); finish('Order cancelled'); }
const AIM = 'Scan the square code on the FRONT of the box. Only that code has the lens name.';
export const scanBill = (id) => openScan({
  title: 'Scan box', hint: AIM, slots: () => find(id).lenses.map((l) => slot(l, l.sn)).join(''),
  samples: () => {
    const f = find(id).lenses.find((l) => !l.sn); if (!f) return []; const b = (label, raw) => ({ label, raw }), near = { ...f, model: NEAR[f.model] || 'Eyecryl Plus' }, up = { ...f, power: f.power + 1.5 };
    return [b('Correct box, ' + full(f), front(f)), b('Wrong name, ' + near.model + ' ' + pw(f.power), front(near)), b('Wrong power, ' + pw(up.power), front(up)),
      ...(f.cyl ? [b('Wrong cylinder', front({ ...f, cyl: CYLS[(CYLS.indexOf(f.cyl) + 1) % CYLS.length] }))] : []), b('New product number', front(f, sampleNo('', 0))), b('Code on the back', back(f))];
  },
  ask: (what, p, pic) => askLens(find(id), what, p, pic),
  onCode: (p) => { const o = find(id); if (o.status !== 'confirmed') return { text: CHANGED + '.' }; const r = act.fill(o, p, p.eye); if (r.lens) { billSheet(id); if (o.lenses.every((l) => l.sn)) r.done = () => $('dno')?.focus(); } return r; },
});

/* ---------- A person says what the code does not say. This opens on top of the scanner. ---------- */
let asked = null;                               // {isNew, p, pic, list}
export function askLens(o, what, p, pic) {
  const isNew = what === 'new', d = $('ask'), one = new Map(o.lenses.filter((l) => !l.sn && (p.power == null || l.power === p.power)).map((l) => [full(l), l]));
  asked = { isNew, p, pic, list: [...one.values()] };
  const body = isNew ? `<p>Read it from the box, not from the order. The app asks only once for each product number.</p>
      ${field('am', 'Lens name', namePick('am', '') + '<option value="other">Another name</option></select>')}${field('ao', 'Name on the box', input('ao', '', 'autocorrect="off" spellcheck="false" maxlength="60" required'), { hide: true })}
      <div class="two">${field('ap', 'Power', powerPick('ap', p.power ?? '', 'Select', 'required'))}${field('ac', 'Cylinder', cylPick('ac', '', 'Select', 'required'), { hide: true })}</div>`
    : `<fieldset class="pick" id="ab"><legend>What does the front of the box say?</legend>${asked.list.map((l, i) => `<label><input type="radio" name="ab" value="${i}">${lensLine({ ...l, kind: 'order' })}</label>`).join('')}<label><input type="radio" name="ab" value="no"><span>Something else</span></label>${errP('ab')}</fieldset>
      ${p.expiry ? '' : field('ae', 'Expiry on the box', '<input type="month" id="ae" name="ae" placeholder="2029-08" required>')}`;
  d.innerHTML = `<form class="sc" id="askF" novalidate aria-labelledby="askT"><header class="sh"><h1 id="askT" tabindex="-1" autofocus>${isNew ? 'Which lens is this?' : 'Check the box by eye'}</h1><p>${isNew ? 'Product number ' + esc(p.gtin) : 'Serial ' + esc(p.serial)}</p><button type="button" class="ib" data-a="noask" aria-label="Close">${icon('x')}</button></header><div class="sb">${body}</div><footer class="sf">${go('Save')}</footer></form>`;
  notWrong(d); if (!d.open) d.showModal();
}
/* Shows only the fields this lens needs */
export function fitAsk() { if (!$('am')) return; const v = val('am'), other = v === 'other'; $('aoF').hidden = !other; $('acF').hidden = !toric(other ? val('ao') : v); }
export function saveAsk() {
  const { isNew, p, pic, list } = asked;
  if (isNew) {
    const typed = val('ao').replace(/\s+/g, ' '), known = lensNames().find((n) => n.toLowerCase() === typed.toLowerCase()), m = val('am') === 'other' ? known || typed : val('am'), c = toric(m) && val('ac');
    if (!check(['am', !!val('am'), 'Select the lens name.'], ['ao', val('am') !== 'other' || typed.length > 2, 'Enter the name as it is on the box.'], ['ap', val('ap') !== '', 'Select the power.'], ['ac', !toric(m) || !!c, 'Select the cylinder.'])) return;
    const e = addLenses({ [p.gtin]: { m, p: +val('ap'), c: c ? +c : null, by: me(), t: now(), ask: 1 } }); if (!check(['am', !e, e])) return;
    $('ask').close(); return gotCode(p, pic);
  }
  const v = document.querySelector('#ask input[name=ab]:checked')?.value, exp = val('ae');
  if (!check(['ab', !!v, 'Look at the box and choose one.'], ['ae', !!p.expiry || v === 'no' || /^20\d\d-(0[1-9]|1[0-2])$/.test(exp), 'Enter the expiry month and year.'])) return;
  $('ask').close(); if (v === 'no') return say({ text: 'STOP. This box is not for this order. Put it back and take the right one.' });
  const { model, power, cyl } = list[v]; gotCode({ ...p, expiry: p.expiry || exp.replace('-', '/'), eye: { model, power, cyl } }, pic);
}

/* ---------- Delivery: check, pack and dispatch ---------- */
let pack = { id: '', seen: new Set(), wrong: new Set() };
export function startDispatch(id) { pack = { id, seen: new Set(), wrong: new Set() }; dispatchSheet(id); if (find(id).status === 'invoiced') scanDispatch(id); }
function dispatchSheet(id) {
  const o = find(id), taken = o.status === 'packed', hand = !taken && o.deliv !== me(), left = taken ? 0 : o.lenses.filter((l) => !pack.seen.has(l.sn)).length;
  const title = taken ? 'Take and dispatch' : hand ? 'Check and pack' : 'Check and dispatch', list = `<p class="mut sm">${esc(o.doc.kind + ' ' + o.doc.no)}</p><ul class="slots">${o.lenses.map((l) => slot(l, taken || pack.seen.has(l.sn))).join('')}</ul>`;
  if (left) { sheet({ title, sub: head(o), body: `${list}<p class="mut sm">You can pack only after every box matches.</p>`, foot: btn('scandisp', `Scan box, ${left} left`, o.id, 'p w big', 'scan') }); touched(pack.seen.size > 0); return; }
  if (hand) { orderForm(o, { title, body: `${list}<p>Every box matches. Pack them and give them to <b>${esc(o.deliv)}</b>.</p>`, foot: go('Packed, given to ' + esc(o.deliv)), submit: (c) => { act.packed(c); save(); finish(c.deliv + ' can dispatch now'); } }); touched(); return; }
  const t = new Date(now() + 6 * 36e5), dt = iso(t) + 'T' + String(t.getHours()).padStart(2, '0') + ':00';
  orderForm(o, {
    title,
    body: `${list}${taken ? `<fieldset class="pick" id="got"><legend>From ${esc(o.pack)}</legend><label><input type="checkbox" id="gotc" name="gotc"><span>I counted and received ${plural(o.lenses.length, 'box')}</span></label>${errP('got')}</fieldset>` : ''}
      ${seg('method', 'How is it going?', [['hand', 'By hand', 'hand'], ['bus', 'By bus', 'bus'], ['courier', 'By courier', 'truck']], 'hand')}
      <p id="handT">You carry it to the hospital. There you mark it delivered with a photo of the signed copy.</p>
      <div class="sb2" id="busT" hidden>${field('bus', 'Bus name', input('bus', '', 'required'))}${field('contact', 'Driver or office contact', input('contact', '', 'type="tel" required'))}${field('arrive', 'Expected arrival', `<input id="arrive" name="arrive" type="datetime-local" value="${dt}" required>`)}</div>
      <div class="sb2" id="courierT" hidden>${field('courier', 'Courier', input('courier', 'Professional Courier', 'required'))}${field('pod', 'POD number', input('pod', '', 'autocapitalize="characters" autocorrect="off" spellcheck="false" required'))}${field('link', 'Tracking link', input('link', '', 'type="url" inputmode="url" placeholder="https://" autocorrect="off" spellcheck="false"'), { opt: true })}</div>
      <div id="shipP" hidden>${photoBox('')}</div>`,
    foot: go(taken ? 'Mark dispatched' : 'Mark packed and dispatched'),
    submit: (c) => {
      const m = radio('method'), g = Object.fromEntries(['bus', 'contact', 'arrive', 'courier', 'pod', 'link'].map((i) => [i, val(i)])), bus = m === 'bus', cou = m === 'courier';
      if (!check(['got', !taken || $('gotc').checked, `Count the boxes from ${c.pack} and tick this.`], ['bus', !bus || g.bus, 'Enter the bus name.'], ['contact', !bus || g.contact, 'Enter a phone number.'], ['arrive', !bus || g.arrive, 'Enter the arrival time.'],
        ['courier', !cou || g.courier, 'Enter the courier name.'], ['pod', !cou || g.pod, 'Enter the POD number.'], ['link', !cou || !g.link || /^https:\/\//.test(g.link), 'The link must start with https://'], ['pfile', m === 'hand' || form.photo, bus ? 'Add a photo of the booking slip.' : 'Add a photo of the POD copy.'])) return;
      act.dispatch(c, { method: m, ...g, photo: m === 'hand' ? '' : form.photo }); save(); finish(m === 'hand' ? 'Dispatched. Mark it delivered at the hospital' : c.owner + ' will confirm the delivery');
    },
  }); touched(!taken);
}
/* Shows the fields for hand, bus or courier */
export function fitMethod(m) {
  $('handT').hidden = m !== 'hand'; $('busT').hidden = m !== 'bus'; $('courierT').hidden = m !== 'courier'; $('shipP').hidden = m === 'hand';
  $('photoT').textContent = m === 'bus' ? 'Photo of booking slip' : 'Photo of POD copy'; setPhoto('');
}
export const scanDispatch = (id) => openScan({
  title: 'Check before packing', hint: 'Scan every box. A box from another order is stopped.', slots: () => find(id).lenses.map((l) => slot(l, pack.seen.has(l.sn))).join(''),
  samples: () => { const f = find(id).lenses.find((l) => !pack.seen.has(l.sn)); return f ? [{ label: 'Correct box, serial ' + f.sn, raw: f.sn }, { label: 'Wrong box, serial 900099001', raw: '900099001' }] : []; },
  onCode: (p) => {
    const o = find(id), l = o.lenses.find((x) => isBox(x, p)), { seen, wrong } = pack; if (o.status !== 'invoiced') return { text: CHANGED + '.' };
    if (!l) { if (!wrong.has(p.serial)) { wrong.add(p.serial); log(o, 'wrong', 'delivery', 'Serial ' + (p.serial || 'not read') + ' does not belong to this order'); } return { text: 'STOP. Serial ' + (p.serial || '') + ' is not in this order. Do not pack it.' }; }
    if (seen.has(l.sn)) return { ok: true, warn: true, text: 'This box is already checked. Take the next box.' };
    seen.add(l.sn); dispatchSheet(id); const r = { ok: true, text: 'Match. Serial ' + l.sn + (l.kind === 'standby' ? ', standby.' : '.') }; if (o.lenses.every((x) => seen.has(x.sn))) r.done = () => {}; return r;
  },
});

/* ---------- Delivered ---------- */
export const deliverSheet = (id) => { const o = find(id), hand = o.ship.method === 'hand'; orderForm(o, {
  title: 'Mark delivered', body: `${lensList(o.lenses)}${field('rby', 'Received by, at the hospital', input('rby', '', 'required autocapitalize="words"'), { hint: 'Name or department' })}${photoBox(hand ? 'Photo of signed copy' : 'Photo from hospital', !hand)}`, foot: go('Mark delivered'),
  submit: (c) => {
    if (!check(['rby', !!val('rby'), 'Enter who received it.'], ['pfile', !hand || form.photo, 'Add a photo of the signed copy.'])) return;
    act.deliver(c, val('rby'), form.photo); save(); finish(c.status === 'closed' ? 'Delivered and closed' : 'Delivered. ' + plural(c.lenses.filter(isOpen).length, 'lens') + ' still open');
  },
}); };

/* ---------- Standby and consignment: used or not? ---------- */
export function informSheet(id) {
  const o = find(id), l = o.lenses.find((x) => x.state === 'at' && x.kind === 'standby' && !x.informed); if (!l) return finish(); act.inform(o); save();
  const t = `${o.owner}, ${o.id}, ${o.hospital}\nStandby lens ${full(l)}, serial ${l.sn}.\nPlease ask the hospital: used or not used?`;
  sheet({ title: esc(o.owner) + ' is informed', sub: head(o), body: `<p>The task is now under ${esc(o.owner)}. You can also send him this message.</p><p class="quote">${esc(t)}</p>`, foot: shareRow(t, true) });
}
const REPLY = [['used', 'Used'], ['collect', 'Not used, ready to collect'], ['sent', 'Not used, hospital sent it back'], ['later', 'Not ready yet']];
export function replySheet(id) {
  const o = find(id), sns = o.lenses.filter((l) => l.state === 'at').map((l) => l.sn), at = (c, sn) => c.lenses.find((l) => l.sn === sn && l.state === 'at'), many = sns.length > 1;
  orderForm(o, {
    title: 'Used or not used?',
    body: `<fieldset class="pick" id="which"><legend>${many ? 'Which lenses?' : 'Lens'}</legend>${sns.map((sn) => `<label><input type="checkbox" name="which" value="${esc(sn)}"${many ? '' : ' checked'}>${lensLine(at(o, sn), 1, 'Serial ' + esc(sn))}</label>`).join('')}${errP('which')}</fieldset>
      <fieldset class="pick" id="rk"><legend>What does the hospital say?</legend>${REPLY.map(([k, v]) => `<label><input type="radio" name="rk" value="${k}"><span>${v}</span></label>`).join('')}${errP('rk')}</fieldset>
      <div id="r-collect" hidden>${people('col', 'Who collects it?')}</div><div id="r-sent" hidden>${field('ref', 'Courier or bus details', input('ref', '', 'required'), { hint: 'Courier name and POD number' })}</div><div id="r-later" hidden>${field('fol', 'Next follow-up date', `<input type="date" id="fol" name="fol" min="${iso(now())}" required>`)}</div>`,
    foot: go('Save reply'),
    submit: (c) => {
      const w = [...document.querySelectorAll('#sheet input[name=which]:checked')].map((i) => at(c, i.value)).filter(Boolean), k = radio('rk'), x = { collect: radio('col'), sent: val('ref'), later: val('fol') }[k] || '';
      if (!check(['which', w.length, 'Select at least one lens.'], ['rk', !!k, 'Select what the hospital says.'], ['col', k !== 'collect' || x, 'Choose who collects it.'], ['ref', k !== 'sent' || x, 'Enter the courier or bus details.'], ['fol', k !== 'later' || x, 'Enter the next date.'])) return;
      act.reply(c, w, k, x); save(); finish({ used: 'The office will add the invoice', collect: x + ' will collect it', sent: 'It stays under your name until the office receives it', later: 'Saved with the follow-up date' }[k]);
    },
  });
}
export const fitReply = (k) => ['collect', 'sent', 'later'].forEach((x) => { $('r-' + x).hidden = x !== k; });
export const usedSheet = (id) => { const o = find(id), n = o.lenses.filter((l) => l.state === 'used').length; orderForm(o, {
  title: 'Invoice used lens', body: `<div class="lrs">${o.lenses.filter((l) => l.state === 'used').map((l) => lensLine(l, 1, 'Serial ' + esc(l.sn))).join('')}</div>${field('uno', 'Invoice number', input('uno', '', 'autocapitalize="characters" autocorrect="off" spellcheck="false" required'))}`, foot: go(`Save and close ${plural(n, 'lens')}`),
  submit: (c) => { const no = val('uno'); if (!check(['uno', !!no, 'Enter the invoice number.'], ['uno', !act.docUsed(no), 'This number is already used in another order.'])) return; act.invoiceUsed(c, c.lenses.filter((l) => l.state === 'used'), no); save(); finish('Invoiced and closed'); },
}); };
export const scanCollect = (x) => { const [id, sn] = x.split('/'); openScan({
  title: 'Collect lens', hint: 'Scan the box at ' + find(id).hospital + '.', samples: () => [{ label: 'Correct box, serial ' + sn, raw: sn }, { label: 'Wrong box, serial 900099001', raw: '900099001' }],
  slots: () => { const l = find(id).lenses.find((y) => y.sn === sn); return l ? slot(l, l.state === 'collected') : ''; },
  onCode: (p) => { const o = find(id), l = o.lenses.find((y) => y.sn === sn && y.state === 'collect'); if (!l) return { text: 'This lens is already collected.' }; if (!isBox(l, p)) return { text: 'Wrong box. You must collect serial ' + sn + '.' }; act.collect(o, l); return { ok: true, text: 'Collected. Give it to the office.', done: () => {} }; },
}); };
const CAN = ['at', 'collect', 'collected', 'returning'];
export const scanBack = () => openScan({
  title: 'Lens back in office', hint: 'Scan the box you received. This closes the lens as returned.',
  samples: () => openLenses().filter((x) => CAN.includes(x.l.state)).sort((a, b) => CAN.indexOf(b.l.state) - CAN.indexOf(a.l.state)).slice(0, 2).map((x) => ({ label: 'Serial ' + x.l.sn + ', ' + x.o.hospital, raw: x.l.sn })).concat({ label: 'Unknown box, serial 900099001', raw: '900099001' }),
  onCode: (p) => {
    const x = allLenses().filter((y) => isBox(y.l, p)).sort((a, b) => (a.l.state === 'closed') - (b.l.state === 'closed'))[0];
    if (!x) return { text: 'Serial ' + (p.serial || '') + ' was never sent from this app. Check with the office stock.' };
    if (x.l.state === 'closed') return { text: 'Serial ' + p.serial + ' is already closed as ' + x.l.how + ' in ' + x.o.id + '.' };
    if (x.l.state === 'used') return { text: x.o.owner + ' marked this lens as used. Ask him before you take it back.' };
    if (!CAN.includes(x.l.state)) return { text: 'This lens is not delivered yet. See ' + x.o.id + '.' };
    act.back(x.o, x.l); return { ok: true, text: 'Serial ' + p.serial + ' is back from ' + x.o.hospital + '. Closed.' };
  },
});

/* ---------- Photos in a form ---------- */
export function setPhoto(ref) {
  if (!form || !$('pprev')) return; form.photo = ref; mark('pfile', '');
  $('photoB').textContent = ref ? 'Take again' : 'Take photo';
  $('pprev').innerHTML = ref && thumb(ref, 'New photo') + '<span class="mut sm">Tap the photo and check that the text is readable</span>'; fillPhotos($('pprev'));
}

/* ---------- The person, PIN and staff names ---------- */
export const app = { version: 'dev', install: null, update: false };   // filled when the app starts
const row = (a, ic, t, small, id = '') => `<li><button type="button" data-a="${a}" data-id="${id}">${icon(ic)}<span>${t}<small>${small}</small></span>${icon('chev')}</button></li>`;
export function meSheet() {
  sheet({
    title: esc(me()), sub: ROLE[role()] + '. Every step you do is saved with your name, date and time.',
    body: `<ul class="rows">${app.update ? row('update', 'install', 'New version ready', 'Tap to update. Your orders stay.') : ''}${role() === 'office' ? row('lenslist', 'list', 'Lens list', lensRows().length ? plural(lensRows().length, 'product number') : 'Which product number is which lens') : ''}${row('pinform', 'key', 'Change my PIN', 'Four digits, only for this phone')}${app.install ? row('install', 'install', 'Install app', 'Opens from the home screen, also without internet') : ''}</ul>
      <section><h2>Demo tools</h2><ul class="rows">${row('skip', 'clock', 'Move the demo clock 1 day', 'Now ' + when(now()) + '. See what becomes late.')}${row('reset', 'reset', 'Reset the demo', 'Removes your test orders and photos')}</ul></section>
      <div class="mut sm"><p id="store">Checking the storage…</p><p>Version ${esc(app.version)}</p></div>`,
    foot: btn('logout', 'Log out', '', 'w big', 'out'),
  });
  usage().then((t) => { if ($('store')) $('store').textContent = t; });
}
/* ---------- Lens list: which product number is which lens ---------- */
export function lensListSheet() {
  const all = lensRows(), hand = all.filter((x) => x.ask).sort((a, b) => b.t - a.t), sets = new Map(); all.filter((x) => !x.ask).forEach((x) => sets.set(x.m, (sets.get(x.m) || 0) + 1));
  const line = (x) => `<li class="lens"><span class="ln"><b>${esc(full({ model: x.m, power: x.p, cyl: x.c }))}</b><small>${x.no}<br>${esc(x.by)}, ${when(x.t)}</small></span>${btn('droplens', 'Remove', x.no, 'd', '', x.no)}</li>`;
  sheet({
    title: 'Lens list', sub: all.length ? plural(all.length, 'product number') : 'Empty',
    body: `<p>The square code on the front of a box has a product number. This list says which lens it is, so a box with a wrong name, power or cylinder is stopped.</p>${all.length ? '' : '<p>Without a list the app asks once for each new product number: which lens is this?</p>'}
      ${hand.length ? `<section><h2>Answered while scanning</h2><ul class="det">${hand.map(line).join('')}</ul><p class="mut sm">Is an answer wrong? Remove it. The app asks again at the next box.</p></section>` : ''}
      ${sets.size ? `<section><h2>From Excel</h2><ul class="det">${[...sets].sort().map(([m, n]) => `<li class="lens"><b>${esc(m)}</b><span class="mut">${plural(n, 'number')}</span></li>`).join('')}</ul></section>` : ''}
      ${all.length ? btn('clearlens', 'Clear the whole list', '', 'd') : ''}`,
    foot: btn('addlens', 'Add from Excel', '', 'p w big', 'plus'),
  });
}
export const addLensSheet = () => sheet({
  title: 'Add from Excel', sub: 'Product number, lens name, power, cylinder',
  body: `<p>Copy these four columns in Excel and paste them here, or choose a CSV file.</p>${field('rows', 'Rows', '<textarea id="rows" name="rows" rows="8" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" required></textarea>', { hint: 'A title row is fine. Only toric lenses need the cylinder.' })}
    <label class="b" for="rfile">${icon('clip')}Choose CSV file<input class="file" type="file" id="rfile" accept=".csv,.txt,text/csv,text/plain"></label>`,
  foot: go('Save list'),
  submit: () => {
    const r = readRows($('rows').value), t = now(), more = r.bad.length - 3;
    if (!check(['rows', !r.bad.length, r.bad.slice(0, 3).join('. ') + (more > 0 ? `. And ${plural(more, 'more line')}` : '') + '.'], ['rows', r.n > 0, 'Paste the rows here.'])) return;
    const e = addLenses(Object.fromEntries(Object.entries(r.out).map(([no, x]) => [no, { ...x, by: me(), t }]))); if (!check(['rows', !e, e])) return;
    finish(plural(r.n, 'product number') + ' saved');
  },
});
export const clearLensSheet = () => { sheet({ title: 'Clear the lens list?', body: `<p>${plural(lensRows().length, 'product number')} will be removed. The app then asks for each product number again.</p>`, foot: `<div class="acts">${btn('close', 'Keep the list', '', 'p big')}${btn('clearlensyes', 'Clear the list', '', 'd big')}</div>` }); safe(); };
export const removeLens = (no) => { dropLens(no); lensListSheet(); };
export const clearList = () => { clearLenses(); finish('The lens list is empty now'); };

/* ---------- Demo reset, names and PIN ---------- */
export const resetSheet = () => { sheet({ title: 'Reset the demo?', body: '<p>Your test orders and photos will be removed and the sample orders come back. PINs, staff names and the lens list stay.</p>', foot: `<div class="acts">${btn('close', 'Keep my tests', '', 'p big')}${btn('resetyes', 'Reset demo', '', 'd big')}</div>` }); safe(); };
export const namesSheet = () => sheet({
  title: 'Staff names', sub: 'These names stay only on this phone.',
  body: `${field('nm', 'Names', `<textarea id="nm" name="nm" rows="9" autocomplete="off" autocorrect="off" spellcheck="false" required>${esc(Object.keys(ROLE).map((r) => ROLE[r] + ': ' + STAFF[r].join(', ')).join('\n\n'))}</textarea>`, { hint: 'Separate the names with commas.' })}<p class="mut sm">Names in the saved orders change too. A person with a changed name starts again with PIN ${FIRST_PIN}.</p>`,
  foot: go('Save names'),
  submit: () => { const a = readNames(val('nm')), e = a.bad || useNames(a.out); if (!check(['nm', !e, e])) return; save(); finish('Names saved on this phone'); },
});
export const pinSheet = () => { const pin = (id, t, h) => field(id, t, `<input id="${id}" name="${id}" type="password" inputmode="numeric" maxlength="4" autocomplete="new-password" required>`, h && { hint: h }); sheet({
  title: 'Change my PIN', body: pin('np1', 'New PIN', 'Four digits') + pin('np2', 'Same PIN again'), foot: go('Save PIN'),
  submit: async () => {
    const a = val('np1');
    if (!check(['np1', /^\d{4}$/.test(a), 'Enter 4 digits.'], ['np1', a !== FIRST_PIN, 'Choose a different PIN from ' + FIRST_PIN + '.'], ['np2', !/^\d{4}$/.test(a) || a === val('np2'), 'The two PINs are not the same.'])) return;
    S.pins[me()] = await hash(me(), a); save(); finish('PIN changed');
  },
}); };
