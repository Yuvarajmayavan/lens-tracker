/* Every lens (IOL) and OVD that can be ordered, with its model number, and which product number on a box is which lens. */

/* ---------- The list. Model numbers as printed by the maker. Put the ones that are sold most at the top of their group. ---------- */
const T8 = [1, 1.5, 2.25, 3, 3.75, 4.5, 5.25, 6], NO = ['05', '10', '20', '30', '35', '40', '50', '60'];
const steps = (a, b) => Array.from({ length: (b - a) * 2 + 1 }, (_, i) => a + i / 2);
const lens = (id, name, x) => ({ id, name, kind: 'iol', from: 0, to: 35, ...x }), ovd = (id, name, small, x) => ({ id, name, small, kind: 'ovd', ...x });
const toricNo = (id) => ({ cyl: T8, coded: 1, no: (l) => id + (l.cyl ? '-' + NO[T8.indexOf(l.cyl)] : ''), small: `${id}-05 to ${id}-60` }), sizes = (a, z, l) => l.map((s) => [a + s + z, (s / 10).toFixed(1) + ' mm, ' + a + s + z]);
const BASE = [
  lens('ASHFY600', 'Eyecryl Plus Natural HD', { from: -10, to: 40 }), lens('HSAS600', 'Eyecryl Plus Clear', { from: -10, to: 40 }),
  lens('HFY', 'Eyecryl Toric', toricNo('HFY')), lens('DIHFY600', 'Eyecryl ACTV'), lens('HFYD', 'Eyecryl ACTV Toric', toricNo('HFYD')),
  lens('PLHFD6', 'Eyecryl SERT, preloaded'), lens('HFD6', 'Eyecryl SERT, not preloaded'), lens('PLHFD6T', 'Eyecryl SERT Toric, preloaded', { cyl: T8 }), lens('HFD6T', 'Eyecryl SERT Toric, not preloaded', { cyl: T8 }),
  lens('MFA6', 'Optiflex Genesis'), lens('3FLA6', 'Optiflex Trio'), lens('3FLA6T', 'Optiflex Trio Toric', { cyl: T8 }), lens('LMF20E', 'Optiflex Xtense Comfort Plus'), lens('LMF20ET', 'Optiflex Xtense Comfort Plus Toric', { cyl: T8 }),
  lens('PKC', 'Eyecryl Phakic', { from: -25, to: 10, sizes: sizes('PKC', 'NH', [120, 125, 130, 135]), no: (l) => l.size || 'PKC', small: 'PKC120NH to PKC135NH' }),
  lens('PCT', 'Eyecryl Phakic Toric', { from: -25, to: 8, cyl: steps(.5, 5), sizes: sizes('PC', 'T', [110, 115, 120, 125, 130, 135, 140]), axis: ['A00', 'A03', 'A06', 'A09', 'A12', 'A15'], no: (l) => l.size || 'PC-T', small: 'PC110T to PC140T' }),
  lens('600', 'Eyecryl Plus', { more: 1 }), lens('LMFA6', 'Optiflex Genesis Comfort NY', { more: 1, from: -10, to: 40 }), lens('LMFAC6E', 'Optiflex Genesis Comfort Plus', { more: 1 }), lens('LMFAC6ET', 'Optiflex Genesis Comfort Plus Toric', { more: 1, cyl: T8 }),
  lens('L3FLA6', 'Optiflex Trio Comfort', { more: 1 }), lens('L3FLA6T', 'Optiflex Trio Comfort Toric', { more: 1, cyl: T8 }), lens('3FLA6E', 'Optiflex Trio Plus', { more: 1 }), lens('3FLA6ET', 'Optiflex Trio Plus Toric', { more: 1, cyl: T8 }),
  ...'B60125C B65135C B60125S B60130S B50120C B55125C I55120C I55125S FSQ525C FSQ605C FSQ613C FSQ655C SQ605C 65135JM'.split(' ').map((m) => lens(m, 'Bio Vision PMMA', { more: 1, from: -10, to: 40 })),
  ovd('BH10', 'Bio-Hyalur 1.0%', '10 mg, 1 ml'), ovd('BH14', 'Bio-Hyalur Plus 1.4%', '14 mg, 1 ml'), ovd('BHCS', 'Bio-Hyalur CS', '1 ml'), ovd('BHLVD', 'Bio-Hyalur LVD', '1 ml'), ovd('BHHV', 'Bio-Hyalur HV 2.4%', '1 ml'), ovd('BHSV', 'Bio-Hyalur SV 3.0%', '1 ml'), ovd('BHDUO', 'Bio-Hyalur DUO', '1.0% and 2.4%'),
  ovd('EV2', 'Eyevisc PFS 2 ml', 'HPMC 2%'), ovd('EV3', 'Eyevisc PFS 3 ml', 'HPMC 2%'),
  ovd('BBLUE', 'Bio-Blue', 'Trypan blue, 1 ml'), ovd('OCTANE', 'Bio Octane', '5 ml vial'), ovd('SIL1300', 'Biosil 1300 cst', 'Silicone oil, 10 ml'), ovd('SIL5000', 'Biosil 5000 cst', 'Silicone oil, 10 ml'), ovd('FLAVIN', 'Flavin isotonic', 'Riboflavin, 3 ml'),
];
let extra = [], byId = new Map(BASE.map((x) => [x.id, x]));
/* Items that the office added in its Sheet: model number, name, IOL or OVD, toric or not */
export function setExtra(rows) {
  extra = rows.filter((r) => !BASE.some((x) => x.id === r[0])).map(([id, name, type, toric]) => /ovd|other|pharma/i.test(type) ? ovd(id, name, '') : lens(id, name, { from: -10, to: 40, ...(/^(y|t|1)/i.test(toric) && { cyl: T8 }) }));
  byId = new Map([...BASE, ...extra].map((x) => [x.id, x]));
}
export const items = () => [...extra, ...BASE];
export const item = (id) => byId.get(id) || { id, name: id || 'Unknown item', kind: 'iol', from: 0, to: 35 };
export const isOvd = (l) => item(l.i).kind === 'ovd';

/* ---------- Names ---------- */
export const pw = (v) => IOLParser.fmtPower(v), cy = (v) => pw(v).slice(1);
/* The model number of one lens, with the cylinder in it where the maker does that: HFYD-10 */
export const modelNo = (l) => { const x = item(l.i); return x.kind === 'ovd' ? '' : x.no ? x.no(l) : x.id; };
export const extras = (l) => [l.cyl && 'cylinder ' + cy(l.cyl), l.axis && 'axis ' + l.axis].filter(Boolean).join(', ');
/* The whole name in one line: HFYD-10 Eyecryl ACTV Toric +21.0D, cylinder 1.5D */
export const full = (l) => [modelNo(l), item(l.i).name, l.power == null ? '' : pw(l.power)].filter(Boolean).join(' ') + (extras(l) && ', ' + extras(l));
export const short = (l) => [modelNo(l) || item(l.i).name, l.power == null ? '' : pw(l.power)].filter(Boolean).join(' ');

/* Short, but with cylinder and axis, for a decision about one lens */
export const brief = (l) => (short(l) + ' ' + extras(l).replace(',', '')).trim();

/* ---------- Product numbers (GTIN). The square code on the FRONT of a box has one, the code on the back has none. ---------- */
export const LKEY = 'lenstrack-lenses-1';
const OLD = { 'Eyecryl SERT': 'PLHFD6', 'Eyecryl Plus': 'ASHFY600', 'Eyecryl Toric': 'HFY', 'Eyecryl ACTV': 'DIHFY600', 'Optiflex Xtense Plus': 'LMF20E', 'Eyecryl ACTV Toric': 'HFYD', 'Eyecryl SERT Toric': 'PLHFD6T' };
export const oldId = (name) => OLD[name] || BASE.find((x) => x.name === name)?.id || name;   // the first versions of the app saved only names
let list = {};                                  // {number: {i: item, p: power, c: cylinder, s: size, x: axis, by, t, ask: 1 when a person answered the question}}
let send = null;                                // in the office app the list is shared with all phones
export const shareBoxes = (f) => { send = f; };
export const setBoxes = (rows) => { list = Object.fromEntries(rows.map(([no, i, p, c, s, x, by, t, ask]) => [no, { i, p, c, s, x, by, t, ask }])); };
export function readLenses() {
  try { list = JSON.parse(localStorage.getItem(LKEY)) || {}; } catch { list = {}; }
  Object.values(list).forEach((x) => { if (x.m) { x.i = oldId(x.m); delete x.m; } });
}
/* Returns a problem as text, or '' */
function change(more) {
  if (send) { Object.assign(list, more); for (const k in more) if (!more[k]) delete list[k]; send(more); return ''; }
  readLenses(); const old = JSON.stringify(list); Object.assign(list, more); for (const k in more) if (!more[k]) delete list[k];
  try { localStorage.setItem(LKEY, JSON.stringify(list)); return ''; } catch { list = JSON.parse(old); return 'The lens list could not be saved. This phone has no space left for the app, or the browser blocks saving.'; }
}
export const addLenses = (more) => change(more), dropLens = (no) => change({ [no]: null });
export const lensRows = () => Object.entries(list).map(([no, x]) => ({ no, ...x }));

/* Sample boxes have made-up numbers that start with 0952, which are kept free for examples. They are always known. */
const digit = (b) => b + (10 - [...b].reduce((s, d, i) => s + d * (i % 2 ? 1 : 3), 0) % 10) % 10;
export function sampleNo(l) {
  const n = BASE.findIndex((x) => x.id === l?.i); if (n < 0) return digit('095299' + String(Math.floor(Math.random() * 1e7)).padStart(7, '0'));
  const x = BASE[n], at = (a, v, d = 1) => String(Math.max(0, (a || []).indexOf(v) + 1)).padStart(d, '0');
  return digit('0952' + String(n).padStart(2, '0') + at(x.cyl, l.cyl, 2) + at(x.sizes?.map((s) => s[0]), l.size) + at(x.axis, l.axis) + String((l.power + 50) * 2).padStart(3, '0'));
}
export function product(no) {
  if (!no) return null; const x = Object.hasOwn(list, no) && list[no]; if (x) return { i: x.i, power: x.p ?? null, cyl: x.c || null, size: x.s || '', axis: x.x || '' };
  const d = /^0952(\d\d)(\d\d)(\d)(\d)(\d{3})\d$/.exec(no), m = d && BASE[+d[1]];
  return m ? { i: m.id, power: d[5] / 2 - 50, cyl: m.cyl?.[d[2] - 1] || null, size: m.sizes?.[d[3] - 1]?.[0] || '', axis: m.axis?.[d[4] - 1] || '' } : null;
}

/* ---------- Rows copied from Excel, or a CSV file: product number, model or name, power, cylinder ---------- */
const HEAD = { no: /gtin|\bean\b|\bupc\b|udi|bar ?code|product (no|num|code|id)/i, m: /model|name|lens|brand|descr|product$/i, p: /power|sph|diop|\bse\b/i, c: /cyl/i, s: /size|length/i };
const clean = (s) => s.replace(/[™®©]/g, '').replace(/\s+/g, ' ').trim(), norm = (s) => clean(s).toLowerCase().replace(/[^a-z0-9.%]+/g, '');
export function cut(line, sep) {
  const out = []; let cell = '', quoted = false;
  for (const c of line) if (c === '"') quoted = !quoted; else if (c === sep && !quoted) { out.push(clean(cell)); cell = ''; } else cell += c;
  return [...out, clean(cell)];
}
/* Finds the item for a model number or a name, as people write it: "HFYD-10", "PC125T", "eyecryl actv toric" */
export function findItem(txt) {
  const n = norm(txt); if (!n) return null; const all = items(), hit = all.find((x) => norm(x.id) === n) || all.find((x) => norm(x.name) === n); if (hit) return { i: hit.id };
  for (const x of all) { if (x.no && x.cyl === T8) { const k = NO.findIndex((c) => n === norm(x.id + c)); if (k >= 0) return { i: x.id, cyl: T8[k] }; } const s = x.sizes?.find((z) => norm(z[0]) === n); if (s) return { i: x.id, size: s[0] }; }
  return OLD[clean(txt)] ? { i: OLD[clean(txt)] } : null;
}
/* Every way to write the model number of an item, for the search box */
export const codes = (x) => x.sizes ? x.sizes.map((s) => s[0]).join(' ') : x.coded ? NO.map((c) => x.id + '-' + c + ' ' + x.id + c).join(' ') : '';
const diopter = (s) => !s || /^[-–]$/.test(s) ? null : /^[+-]?\d{1,2}([.,]\d{1,2})?\s*d?$/i.test(s) ? parseFloat(s.replace(',', '.')) : NaN;
const step = (v) => v === null || (v >= -30 && v <= 50 && v * 4 % 1 === 0);
export function readRows(txt) {
  const lines = txt.replace(/\r\n?/g, '\n').split('\n'), sep = txt.includes('\t') ? '\t' : (txt.match(/;/g) || []).length > lines.length ? ';' : ',';
  const out = {}, from = {}, bad = []; let at = { no: 0, m: 1, p: 2, c: 3, s: 4 }, first = true;
  lines.forEach((line, i) => {
    const r = cut(line, sep); if (r.every((x) => !x)) return; const no = (r[at.no] || '').replace(/[\s'’]/g, ''), say = (t) => { bad.push(`Line ${i + 1}: ${t}`); };
    if (first) {
      first = false; const find = (k) => r.findIndex((x) => HEAD[k].test(x)), h = { no: find('no'), p: find('p'), c: find('c'), s: find('s') }; h.m = r.findIndex((x, n) => HEAD.m.test(x) && ![h.no, h.p, h.c, h.s].includes(n));
      if (!r.some((x) => /\d{8}/.test(x))) { if (h.no < 0 || h.m < 0) { say('this title row needs "Product number" and "Model no"'); return; } at = h; return; }
    }
    if (/\de\+?\d/i.test(no)) return say('Excel has shortened the product number. Set that column to Text or Number, then copy again');
    const g = /^(\d{8}|\d{12,14})$/.test(no) ? no.padStart(14, '0') : '', m = findItem(r[at.m] || ''), power = diopter(r[at.p]), cyl = diopter(r[at.c]) ?? m?.cyl ?? null;
    if (!IOLParser.gtinOk(g)) return say(no ? `"${no}" is not a correct product number` : 'the product number is missing');
    if (!m) return say(r[at.m] ? `"${r[at.m]}" is not in the item list` : 'the model number is missing');
    if (!step(power)) return say(`"${r[at.p]}" is not a power`);
    if (!step(cyl) || cyl < 0) return say(`"${r[at.c]}" is not a cylinder`);
    if (item(m.i).cyl && !cyl) return say(item(m.i).name + ' needs a cylinder');
    const x = { i: m.i, p: power, c: cyl || null, s: m.size || item(m.i).sizes?.find((z) => norm(z[0]) === norm(r[at.s] || ''))?.[0] || '' };
    if (out[g] && JSON.stringify(out[g]) !== JSON.stringify(x)) return say(`this product number is also in line ${from[g]}, for another lens`);
    out[g] = x; from[g] ??= i + 1;
  });
  return { out, bad, n: Object.keys(out).length };
}
