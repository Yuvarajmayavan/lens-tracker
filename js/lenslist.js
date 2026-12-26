/* Which lens is in the box? The square code on the FRONT of a box has a product number (GTIN). This list says which
   lens name, power and cylinder each product number stands for. The code on the back has no product number. */

/* New names go at the end: the sample boxes count on this order */
export const MODELS = ['Eyecryl SERT', 'Eyecryl Plus', 'Eyecryl Toric', 'Eyecryl ACTV', 'Optiflex Xtense Plus', 'Eyecryl ACTV Toric', 'Eyecryl SERT Toric'];
export const CYLS = [1, 1.5, 2.25, 3, 3.75, 4.5, 5.25, 6];
export const cy = (v) => IOLParser.fmtPower(v).slice(1);
/* The whole name of a lens in one line: Eyecryl ACTV Toric +21.0D, cylinder 1.5D */
export const full = (l) => l.model + (l.power == null ? '' : ' ' + IOLParser.fmtPower(l.power)) + (l.cyl ? ', cylinder ' + cy(l.cyl) : '');

/* ---------- The list, saved on this phone apart from the orders ---------- */
export const LKEY = 'lenstrack-lenses-1';
let list = {}, cylNames = new Set();            // {number: {m: name, p: power, c: cylinder, by, t, ask: 1 when a person answered the question}}
export function readLenses() {
  try { list = JSON.parse(localStorage.getItem(LKEY)) || {}; } catch { list = {}; }
  cylNames = new Set(Object.values(list).filter((x) => x.c).map((x) => x.m));
}
/* Reads the newest list first, so two open windows do not undo each other. Returns a problem as text, or ''. */
function change(f) {
  readLenses(); const old = JSON.stringify(list); f(list);
  try { localStorage.setItem(LKEY, JSON.stringify(list)); readLenses(); return ''; } catch { list = JSON.parse(old); return 'The lens list could not be saved. This phone has no space left for the app, or the browser blocks saving.'; }
}
export const addLenses = (more) => change((l) => Object.assign(l, more));
export const dropLens = (no) => change((l) => { delete l[no]; });
export const clearLenses = () => change((l) => { Object.keys(l).forEach((k) => delete l[k]); });
export const lensRows = () => Object.entries(list).map(([no, x]) => ({ no, ...x }));
export const lensNames = () => [...new Set([...MODELS, ...Object.values(list).map((x) => x.m)])].sort((a, b) => a.localeCompare(b));
export const toric = (m) => /\btoric\b/i.test(m || '') || cylNames.has(m);

/* Sample boxes have made-up numbers that start with 0952, which are kept free for examples. They are always known. */
const STEPS = [0, ...CYLS];
export function sampleNo(model, power, cyl) {
  const n = MODELS.indexOf(model), had = n < 0 && Object.keys(list).find((k) => list[k].m === model && list[k].p === power && (list[k].c || 0) === (cyl || 0)); if (had) return had;
  const b = '0952' + (n < 0 ? '99' + String(Math.floor(Math.random() * 1e7)).padStart(7, '0') : String(n).padStart(2, '0') + Math.max(0, STEPS.indexOf(cyl || 0)) + String(power * 2).padStart(6, '0'));
  return b + (10 - [...b].reduce((s, d, i) => s + d * (i % 2 ? 1 : 3), 0) % 10) % 10;
}
export function product(no) {
  if (!no) return null; const x = Object.hasOwn(list, no) && list[no]; if (x) return { model: x.m, power: x.p ?? null, cyl: x.c || null };
  const d = /^0952(\d\d)(\d)(\d{6})\d$/.exec(no), m = d && MODELS[+d[1]];
  return m ? { model: m, power: d[3] / 2, cyl: STEPS[d[2]] || null } : null;
}

/* ---------- Rows copied from Excel, or a CSV file: product number, lens name, power, cylinder ---------- */
const HEAD = { no: /gtin|\bean\b|\bupc\b|udi|bar ?code|product (no|num|code|id)/i, m: /name|lens|model|brand|descr|product$/i, p: /power|sph|diop|\bse\b/i, c: /cyl/i };
const clean = (s) => s.replace(/[™®©]/g, '').replace(/\s+/g, ' ').trim();
function cut(line, sep) {
  const out = []; let cell = '', quoted = false;
  for (const c of line) if (c === '"') quoted = !quoted; else if (c === sep && !quoted) { out.push(clean(cell)); cell = ''; } else cell += c;
  return [...out, clean(cell)];
}
const diopter = (s) => !s || /^[-–]$/.test(s) ? null : /^[+-]?\d{1,2}([.,]\d{1,2})?\s*d?$/i.test(s) ? parseFloat(s.replace(',', '.')) : NaN;
const step = (v) => v === null || (v >= -20 && v <= 45 && v * 4 % 1 === 0);
export function readRows(txt) {
  const lines = txt.replace(/\r\n?/g, '\n').split('\n'), sep = txt.includes('\t') ? '\t' : (txt.match(/;/g) || []).length > lines.length ? ';' : ',';
  const known = new Map(lensNames().map((n) => [n.toLowerCase(), n])), out = {}, from = {}, bad = []; let at = { no: 0, m: 1, p: 2, c: 3 }, first = true;
  lines.forEach((line, i) => {
    const r = cut(line, sep); if (r.every((x) => !x)) return; const no = (r[at.no] || '').replace(/[\s'’]/g, ''), say = (t) => { bad.push(`Line ${i + 1}: ${t}`); };
    if (first) {
      first = false; const find = (k) => r.findIndex((x) => HEAD[k].test(x)), h = { no: find('no'), p: find('p'), c: find('c') }; h.m = r.findIndex((x, n) => HEAD.m.test(x) && ![h.no, h.p, h.c].includes(n));
      if (!r.some((x) => /\d{8}/.test(x))) { if (h.no < 0 || h.m < 0) { say('this title row needs "Product number" and "Lens name"'); return; } at = h; return; }
    }
    const model = known.get((r[at.m] || '').toLowerCase()) || r[at.m] || '', power = diopter(r[at.p]), cyl = diopter(r[at.c]);
    if (/\de\+?\d/i.test(no)) return say('Excel has shortened the product number. Set that column to Text or Number, then copy again');
    const g = /^(\d{8}|\d{12,14})$/.test(no) ? no.padStart(14, '0') : '';
    if (!IOLParser.gtinOk(g)) return say(no ? `"${no}" is not a correct product number` : 'the product number is missing');
    if (model.length < 3 || model.length > 60 || !/[a-z]/i.test(model)) return say('the lens name is missing');
    if (!step(power)) return say(`"${r[at.p]}" is not a power`);
    if (!step(cyl) || cyl < 0) return say(`"${r[at.c]}" is not a cylinder`);
    if (toric(model) && !cyl) return say(model + ' needs a cylinder');
    const x = { m: model, p: power, c: cyl || null };
    if (out[g] && (out[g].m !== x.m || out[g].p !== x.p || out[g].c !== x.c)) return say(`this product number is also in line ${from[g]}, for another lens`);
    out[g] = x; from[g] ??= i + 1; known.set(model.toLowerCase(), model);
  });
  return { out, bad, n: Object.keys(out).length };
}
