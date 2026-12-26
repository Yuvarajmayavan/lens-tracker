/* A full list with a search box, for hospitals and for items. It opens on top of the form. */
import { $, esc } from './core.js';
import { icon } from './ui.js';

let P = null;                                   // {title, hint, groups: [[title, [{id, main, sub, find}]]], done(id, typed), more: {text, go(typed)}, none}
const norm = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}.+]+/gu, ' ').trim();
export function openPick(o) {
  P = o; P.groups.forEach(([, l]) => l.forEach((x) => { x.f = ' ' + norm(x.main + ' ' + (x.sub || '') + ' ' + (x.find || '')); x.f += ' ' + x.f.replace(/ /g, ''); }));
  const d = $('pick');
  d.innerHTML = `<div class="sc"><header class="sh"><h1 id="pickT" tabindex="-1" autofocus>${o.title}</h1><button type="button" class="ib" data-a="nopick" aria-label="Close">${icon('x')}</button></header>
    <search class="pq"><div class="find">${icon('search')}<input id="pickQ" type="search" enterkeyhint="done" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="${o.hint}" aria-label="${o.hint}"></div></search><div class="sb" id="pickL"></div>${o.more ? `<footer class="sf"><button type="button" class="b w" data-a="pickmore">${icon('plus')}<span>${o.more.text}</span></button></footer>` : ''}</div>`;
  drawPick(); d.showModal(); if (matchMedia('(pointer: fine)').matches) $('pickQ').focus();
}
const hits = (l) => { const t = norm($('pickQ').value).split(' ').filter(Boolean); return t.length ? l.filter((x) => t.every((w) => x.f.includes(w))).sort((a, b) => b.f.startsWith(' ' + t[0]) - a.f.startsWith(' ' + t[0])) : l; };
export function drawPick() {
  const typed = !!$('pickQ').value.trim(), seen = new Set(), g = P.groups.map(([t, l]) => [t, hits(l).filter((x) => !typed || (!seen.has(x.id) && seen.add(x.id)))]).filter(([, l]) => l.length);
  $('pickL').innerHTML = g.map(([t, l]) => `<section><h2>${t}</h2><ul class="rows">${l.map((x) => `<li><button type="button" data-a="picked" data-id="${esc(x.id)}"><span><b>${esc(x.main)}</b>${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</span></button></li>`).join('')}</ul></section>`).join('') || `<p class="mut nores">${P.none}</p>`;
  $('pickL').scrollTop = 0;
}
export const picked = (id) => { const f = P.done, t = $('pickQ').value; $('pick').close(); f(id, t); };
export const pickMore = () => { const t = $('pickQ').value.trim(), f = P.more.go; $('pick').close(); f(t); };
/* Enter takes the first line when something is typed */
export const pickFirst = () => { if ($('pickQ').value.trim()) $('pickL').querySelector('button')?.click(); };
