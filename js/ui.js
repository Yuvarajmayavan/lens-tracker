/* Parts that every screen uses: icons, lens lines, form fields, messages, sheets and motion. */
import { $, esc, ini, span, days, nDays, now, evName, rupees, METHODS, LIMIT, OFFICE, wish, settling, payable, letterOpen } from './core.js';
import { item, isOvd, modelNo, extras, full } from './items.js';
import { fillPhotos } from './photos.js';

export const calm = matchMedia('(prefers-reduced-motion: reduce)');
const wide = matchMedia('(min-width: 60rem)'), mouse = matchMedia('(pointer: fine)');

/* ---------- Icons, names and lenses ---------- */
export const icon = (n) => `<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`;
export const av = (n) => `<span class="av" aria-hidden="true">${esc(ini(n))}</span>`;
export const tag = (t, c = '') => `<span class="tag ${c}">${t}</span>`;
/* what: read by screen readers only, so ten "Confirm" buttons do not all sound the same */
export const btn = (a, t, id = '', c = '', ic = '', what = '') => `<button type="button" class="b ${c}" data-a="${a}" data-id="${esc(id)}">${ic && icon(ic)}${t}${what && `<span class="vh"> ${esc(what)}</span>`}</button>`;
export const groupLens = (ls) => { const m = new Map(); ls.forEach((l) => { const k = [l.i, l.power, l.cyl || 0, l.size || '', l.axis || '', l.kind, l.price ?? '', l.price != null && l.gst ? 1 : 0].join('|'), g = m.get(k) || { ...l, n: 0 }; g.n += l.n || 1; m.set(k, g); }); return [...m.values()]; };
const disc = (l) => isOvd(l) ? '<span class="disc ovd">OVD</span>' : `<span class="disc${l.kind === 'standby' ? ' sby' : ''}">${l.power < 0 ? '\u2212' : ''}${Math.abs(l.power).toFixed(1)}</span>`;
/* Model number first, because that is what stands on the box */
export const lensLine = (l, n = 1, small = '') => { const m = modelNo(l), name = item(l.i).name, x = extras(l), c = l.n && n < 2 ? l.n : n; return `<span class="lr">${disc(l)}<span class="ln"><b>${esc(m || name)}</b>${c > 1 ? `<em>× ${c}</em>` : ''}${l.kind === 'standby' ? tag('Standby', 'y') : ''}${m || x ? `<small class="cy">${esc([m && name, x].filter(Boolean).join(', '))}</small>` : ''}${small && `<small>${small}</small>`}</span></span>`; };
export const priceText = (l) => l.price == null ? 'Default price' : 'Custom price ' + rupees(l.price) + (l.gst ? ' with GST' : ' without GST');
/* price: only for people who may see it. A default price is not shown as a number. */
export const lensList = (ls, price) => `<div class="lrs">${groupLens(ls).map((g) => lensLine(g, g.n, price && g.price != null ? priceText(g) : '')).join('')}</div>`;
export const lensText = (ls, brk = '\n') => groupLens(ls.map((l) => ({ ...l, price: null }))).map((g) => g.n + ' × ' + full(g) + (g.kind === 'standby' ? ' standby' : '')).join(brk);

/* ---------- Status and time ---------- */
const KIND = {
  ordered: ['clip'], confirmed: ['check'], invoiced: ['receipt'], packed: ['box'], dispatched: ['truck'], delivered: ['hospital'], closed: ['done', 'done'],
  hold: ['pause', 'wait'], rejected: ['x', 'stop'], cancelled: ['x', 'stop'], wrong: ['alert', 'stop'], assigned: ['users'], unconfirmed: ['undo'], informed: ['bell'],
  used: ['eye'], notused: ['undo'], later: ['clock'], sentback: ['truck'], collected: ['box'], usedbill: ['receipt'], back: ['undo'],
  sbyask: ['alert', 'wait'], sbyans: ['chat'],
  pay: ['receipt'], payok: ['done'], payno: ['alert'], letter: ['clip'], allowed: ['check'], retask: ['undo'], retpic: ['camera'], retok: ['check'], retno: ['x'], retsent: ['truck'], credit: ['receipt'], repl: ['lens'],
};
export const kindIcon = (k, method) => k === 'dispatched' && method ? { hand: 'hand', bus: 'bus', courier: 'truck' }[method] : KIND[k][0];
export const tone = (o) => KIND[o.status][1] || '';
export const statusText = (o) => o.status === 'dispatched' ? 'Dispatched ' + METHODS[o.ship.method].toLowerCase() : o.status === 'packed' ? 'Packed' : settling(o) ? payable(o).length ? 'Payment open' : letterOpen(o) ? 'Letter open' : 'Return open' : evName(o, o.status);
/* The ring has six parts, one for each step from ordered to closed */
export const ring = (o, n, c = '', label = '') => `<span class="ring ${c}" style="--v:${n}"${label ? '' : ' aria-hidden="true"'}><progress max="6" value="${n}"${label && ` aria-label="Progress" aria-valuetext="${esc(label)}"`}></progress>${icon(kindIcon(o.status, o.ship?.method))}</span>`;
export const ago = (t) => { const m = now() - t; return m < 6e4 ? 'Just now' : span(m) + ' ago'; };
export const waited = (t) => { const d = days(t); return d >= LIMIT.manager ? tag('Late, ' + nDays(d), 'r') : d >= LIMIT.remind ? tag(nDays(d), 'a') : `<time datetime="${new Date(t).toISOString()}">${ago(t)}</time>`; };
/* What the salesperson asked for: before what time, and by hand, bus or courier */
export const wishLine = (o) => { const w = wish(o); return w ? `<p class="wish ${w[1]}">${icon(o.due ? 'clock' : METHOD_ICON[o.way])}<span>${esc(w[0])}${w[1] === 'r' ? '. <b>Time is over</b>' : ''}</span></p>` : ''; };
const METHOD_ICON = { hand: 'hand', bus: 'bus', courier: 'truck' };
export const lateTag = (u) => u.left ? tag(u.left, u.late === 2 ? 'r' : u.late ? 'a' : '') : u.late === 2 ? tag('Late, ' + nDays(u.d), 'r') : u.late ? tag(nDays(u.d), 'a') : `<span class="sm mut">${u.d ? nDays(u.d) : 'Today'}</span>`;

/* ---------- Form fields ---------- */
export const opts = (l, v) => l.map((x) => { const [k, t] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(k)}"${String(v) === String(k) ? ' selected' : ''}>${esc(t)}</option>`; }).join('');
export const errP = (id) => `<p class="err" id="${id}E"></p>`;
export const field = (id, label, control, { opt, hint, hide } = {}) => `<div class="f" id="${id}F"${hide ? ' hidden' : ''}><label for="${id}">${label}${opt ? ' <small>(optional)</small>' : ''}</label>${control}${hint ? `<small id="${id}H">${hint}</small>` : ''}${errP(id)}</div>`;
export const input = (id, v = '', more = '') => `<input id="${id}" name="${id}" value="${esc(v)}" autocomplete="off" ${more}>`;
export const val = (i) => $(i) ? $(i).value.trim() : '';
export const radio = (n) => document.querySelector(`#sheet input[name=${n}]:checked`)?.value;
export const seg = (name, legend, list, v) => `<fieldset><legend>${legend}</legend><div class="seg" style="--cols:${list.length}">${list.map(([k, t, ic]) => `<label><input type="radio" name="${name}" value="${k}"${v === k ? ' checked' : ''}>${ic ? icon(ic) : ''}<span>${t}</span></label>`).join('')}</div></fieldset>`;
/* n: '2' for a second photo in the same form. gallery: the picture may also come from the phone, such as the screenshot of a payment */
export const photoBox = (t, opt, gallery, n = '') => `<div class="photo" id="pfile${n}F"><b id="photoT${n}">${t}${opt ? ' <small>(optional)</small>' : ''}</b><div class="pprev" id="pprev${n}"></div><div class="row"><label class="b" for="pfile${n}">${icon('camera')}<span id="photoB${n}">Take photo</span><input class="file" type="file" id="pfile${n}" accept="image/*" capture="environment"></label>${gallery ? `<label class="b" for="pgal${n}">${icon('image')}From gallery<input class="file" type="file" id="pgal${n}" accept="image/*"></label>` : ''}${OFFICE ? '' : btn('samplephoto', 'Use sample photo', n)}</div>${errP('pfile' + n)}</div>`;

/* Firefox and Safari call an empty required field wrong from the start, unless told otherwise */
export const notWrong = (root) => root.querySelectorAll('[required]').forEach((x) => x.setAttribute('aria-invalid', 'false'));
const control = (id) => { const f = $(id); return f?.matches('fieldset') ? f.querySelector('input') : f; };
/* A field that opens a list with a search box. It looks like the other fields. */
export const pickField = (id, label, text, sub, a, data = '') => `<div class="f" id="${id}F"><span id="${id}L">${label}</span><button type="button" class="pf${text ? '' : ' none'}" id="${id}" data-a="${a}" data-id="${esc(data)}" aria-labelledby="${id}L ${id}V" aria-haspopup="dialog"><span id="${id}V"><b>${esc(text) || 'Select'}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>${icon('down')}</button>${errP(id)}</div>`;
export function mark(id, text) {
  const e = $(id + 'E'), c = control(id); if (!e || !c) return;
  if (e.textContent !== text) e.textContent = text;
  if (c.matches('.pf')) c.classList.toggle('bad', !!text); else c.setAttribute('aria-invalid', text ? 'true' : 'false');
  const d = [$(id + 'H') && id + 'H', text && id + 'E'].filter(Boolean).join(' '); d ? c.setAttribute('aria-describedby', d) : c.removeAttribute('aria-describedby');
}
/* Rules: [field id, is it fine?, what to do]. Shows every problem at once and goes to the first one. */
export function check(...rules) {
  const m = new Map(); rules.forEach(([id, ok, text]) => { if (!m.get(id)) m.set(id, ok ? '' : text); });
  let first = ''; m.forEach((text, id) => { mark(id, text); if (text && !first) first = id; });
  if (first) { control(first).focus({ preventScroll: true }); ($(first + 'F') || $(first)).scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' }); }
  return !first;
}

/* ---------- Motion ---------- */
let run = 0;
/* Draws a change with an animation where the browser can, and just draws it everywhere else */
export function vt(kind, draw) {
  if (!document.startViewTransition || calm.matches || document.hidden || document.querySelector('dialog[open]')) { draw(); return; }
  const r = document.documentElement, n = ++run; r.dataset.vt = kind;
  const t = document.startViewTransition(draw), end = () => { if (n === run) delete r.dataset.vt; };
  t.ready.catch(() => {}); t.finished.then(end, end);
}

/* ---------- Short messages ---------- */
const tell = (t) => { if (document.ariaNotify) document.ariaNotify(t); else $('live').textContent = t; };
let undo = null, timer = 0, before = null;
export function toast(text, more) {
  const t = $('toast'), b = $('toastB'); if (!t.contains(document.activeElement)) before = document.activeElement; undo = more?.go || null; $('toastT').textContent = text; b.hidden = !more; b.textContent = more?.label || '';
  if (t.showPopover) { if (t.matches(':popover-open')) t.hidePopover(); t.classList.toggle('top', !!more?.top); t.showPopover(); }   // top: new work from other phones, so it does not cover the buttons
  tell(text + (more ? '. Actions available' : '')); hideLater(more ? (more.stay ? 0 : 9000) : 4500);
}
const hideLater = (ms) => { clearTimeout(timer); if (ms) timer = setTimeout(() => { if ($('toast').matches(':is(:hover, :focus-within)')) hideLater(2000); else hideToast(); }, ms); };
export const hideToast = () => { const t = $('toast'); if (t.hidePopover && t.matches(':popover-open')) t.hidePopover(); };
export const runToast = () => { const f = undo; hideToast(); f?.(); };
/* Closing the message with the keyboard brings the focus back to where it was */
export const startToast = () => $('toast').addEventListener('beforetoggle', (e) => { if (e.newState === 'closed' && e.target.contains(document.activeElement)) (before?.isConnected && before !== document.body ? before : $('head')).focus({ preventScroll: true }); });

/* ---------- Sheets ---------- */
export let form = null;                         // the open sheet: {submit, typed, photo}
let after = null;                               // message to show when the sheet has closed
export function sheet({ title, sub = '', body, foot = '', submit, keep }) {
  const d = $('sheet'), top = keep && d.open ? d.querySelector('.sb').scrollTop : 0, t = submit ? 'form' : 'div';
  form = { submit, typed: !!(keep && form?.typed), photo: keep ? form?.photo || '' : '', photo2: keep ? form?.photo2 || '' : '' };
  d.innerHTML = `<${t} class="sc"${submit ? ' novalidate aria-labelledby="sheetT"' : ''}><header class="sh"><h1 id="sheetT" tabindex="-1" autofocus>${title}</h1>${sub && `<p>${sub}</p>`}<button type="button" class="ib" data-a="close" aria-label="Close">${icon('x')}</button></header><div class="sb">${body}</div>${foot && `<footer class="sf">${foot}</footer>`}</${t}>`;
  d.setAttribute('closedby', submit ? 'closerequest' : 'any');
  if (!d.open) { hideToast(); d.showModal(); } else if (!keep) $('sheetT').focus();
  notWrong(d);
  d.querySelector('.sb').scrollTop = top; fillPhotos(d);
  if (submit && !keep && mouse.matches) d.querySelector('.sb :is(input:not([type=file]), select, textarea):not([hidden] *)')?.focus();
}
export const touched = (v = true) => { if (form) form.typed = v; };
/* Close button, swipe down, Esc or the back button. Typed text is never lost without asking. */
export function leave() {
  const d = $('sheet'); if (!d.open) return;
  if (!form?.typed) return d.close();
  if (!$('leave')) {
    d.querySelector('.sf')?.setAttribute('hidden', '');
    d.querySelector('.sc').insertAdjacentHTML('beforeend', `<div class="leave" id="leave"><p id="leaveT">Close without saving? What you entered here will be lost.</p><div>${btn('stay', 'Keep editing', '', 'p')}${btn('drop', 'Close without saving', '', 'd')}</div></div>`);
    $('leave').querySelectorAll('button').forEach((b) => b.setAttribute('aria-describedby', 'leaveT'));
  }
  $('leave').querySelector('button').focus();
}
export const stay = () => { $('leave')?.remove(); $('sheet').querySelector('.sf')?.removeAttribute('hidden'); $('sheetT').focus(); };
/* Closes the sheet after a step is saved, then the list moves and the message shows. id: the order that must stay in view. */
export function finish(text, more, id) { after = text ? [text, more, id] : null; touched(false); $('sheet').close(); }
export function startSheet(draw) {
  const d = $('sheet'); let id = null, y = 0, t = 0, dy = 0, wait = 0;
  d.addEventListener('cancel', (e) => { if (e.target === d && form?.typed) { e.preventDefault(); leave(); } });
  d.addEventListener('close', () => { form = null; clearTimeout(wait); wait = setTimeout(() => { const [text, more, id] = after || []; after = null; vt('list', () => draw(id)); if (text) toast(text, more); }, calm.matches ? 0 : 230); });
  // Safari has no closedby yet, so a tap beside a sheet that is only for reading closes it here
  if (!('closedBy' in HTMLDialogElement.prototype)) d.addEventListener('click', (e) => { const r = d.getBoundingClientRect(); if (e.target === d && !form?.submit && (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right)) d.close(); });
  // Pull the top of the sheet down to close it
  d.addEventListener('pointerdown', (e) => { if (wide.matches || e.button || !e.target.closest('.sh') || e.target.closest('button')) return; id = e.pointerId; y = e.clientY; t = e.timeStamp; dy = 0; d.setPointerCapture(id); });
  d.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; dy = Math.max(0, e.clientY - y); d.style.transition = 'none'; d.style.translate = `0 ${dy}px`; });
  const end = (e) => { if (e.pointerId !== id) return; id = null; d.style.transition = d.style.translate = ''; if (e.type === 'pointerup' && (dy > d.offsetHeight * .3 || (dy > 40 && dy / (e.timeStamp - t) > .6))) leave(); };
  d.addEventListener('pointerup', end); d.addEventListener('pointercancel', end);
}
export const dialogOpen = () => !!document.querySelector('dialog[open]');
/* Work that can wait until the screen is ready */
export const later = (f) => globalThis.scheduler?.postTask ? scheduler.postTask(f, { priority: 'background' }) : setTimeout(f, 300);
