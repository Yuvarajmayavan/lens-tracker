/* Scanner: live camera first, photo or typing as backup. */
import { $, S, OFFICE, esc, save } from './core.js';
import { PHOTO, keepPhoto, resize } from './photos.js';

/* A made-up DataMatrix that says LENSTEST42, to prove that the phone's own reader works */
const SELFTEST = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEgAAABIAQAAAAB9lo7qAAAAc0lEQVR4Xq2SsQ0DMQwDz8H39Abef6xsQE/AwMinDYtEalQIR1LQCHc9PsNP08V8c/ydRxSckKa7p5lb1ZUMrGfZI3ISp+oCe6xReciyVXjktGl5z10kaLwL9jba1Z9kosYj4JOl38UgVtW936nwxp//7wX1ZTSZKJR54AAAAABJRU5ErkJggg==';
const FORMATS = ['data_matrix', 'qr_code', 'code_128'];

/* ---------- Reading codes: phone's own reader when it passes the test, else our reader in a worker ---------- */
let worker = null, jobs = new Map(), jobNo = 0, mainReader = null, native = null, frame = 0;
function startWorker() {
  if (worker || worker === false) return;
  try {
    worker = new Worker(new URL('./scan-worker.js', import.meta.url));
    const broken = () => { worker = false; jobs.forEach((j) => j.no(new Error('worker'))); jobs.clear(); };
    worker.onerror = broken;
    worker.onmessage = ({ data: d }) => { if (d.ready) return; if (d.failed && d.id == null) return broken(); const j = jobs.get(d.id); jobs.delete(d.id); d.codes ? j?.ok(d.codes) : j?.no(new Error(d.failed)); };
  } catch { worker = false; }
}
const script = (s) => new Promise((ok, no) => { const e = document.createElement('script'); e.src = s; e.onload = ok; e.onerror = () => no(new Error('The scanner file did not load')); document.head.append(e); });
const onMain = () => mainReader ||= (async () => {
  if (!window.BarcodeDetectionAPI) await script('barcode-ponyfill.js');
  BarcodeDetectionAPI.setZXingModuleOverrides({ wasmBinary: await (await fetch('zxing_reader.wasm')).arrayBuffer() });
  return new BarcodeDetectionAPI.BarcodeDetector({ formats: FORMATS });
})().catch((e) => { mainReader = null; throw e; });
async function readOwn(canvas) {
  startWorker();
  if (worker) {
    try { const bmp = await createImageBitmap(canvas), id = ++jobNo; return await new Promise((ok, no) => { jobs.set(id, { ok, no }); worker.postMessage({ id, bmp }, [bmp]); }); }
    catch { /* try on the main thread below */ }
  }
  return (await onMain()).detect(canvas);
}
/* On Android the phone's reader can say "nothing found" until Google Play finishes a download, so it must pass a real test first. */
async function testNative() {
  if (native || !('BarcodeDetector' in window)) return;
  try {
    const img = new Image(); img.src = SELFTEST; await img.decode(); const d = new window.BarcodeDetector({ formats: FORMATS });
    if ((await d.detect(img)).some((c) => c.rawValue === 'LENSTEST42')) native = d;
  } catch { /* not supported here */ }
}
async function detect(canvas) {
  if (native && ++frame % 4) { try { const c = await native.detect(canvas); if (c.length) return c.map((x) => ({ rawValue: x.rawValue, format: x.format })); return []; } catch { native = null; } }
  return readOwn(canvas);
}
/* Loads the reader before it is needed */
export const warmUp = () => { startWorker(); testNative(); };

function pickCode(codes) {
  const p = codes.map((c) => IOLParser.parse(c.rawValue, c.format)).filter((x) => x.kind !== 'bad'), sns = [...new Set(p.filter((x) => x.serial).map((x) => x.serial))];
  if (sns.length > 1) return { many: true };
  const f = (k) => p.map((x) => x[k]).find((v) => v != null && v !== '');
  // An OVD has a LOT and no serial number. It is told apart from a lens code that was read only half.
  if (!sns.length) return p.some((x) => x.kind === 'udi' && x.lot && x.gtin) ? { serial: '', gtin: f('gtin') || '', power: null, expiry: f('expiry') || '', lot: f('lot') || '' } : null;
  return { serial: sns[0], gtin: f('gtin') || '', power: f('power') ?? null, expiry: f('expiry') || '', lot: f('lot') || '' };
}

/* ---------- The scan screen ---------- */
let since = 0, turn = 0;
let job = null, stream = null, track = null, loop = 0, testing = 0, torch = false, camOff = '', lastSn = '', lastT = 0, holdT = 0, ac = null, slow = 0;
const framed = (() => { try { return window.top !== window.self; } catch { return true; } })();
/* o: {title, hint, slots() html, samples() list, onCode(code) result, ask(what, code, photo)}
   A result is {ok, text, warn, keep, done, ask}. keep gets the id of the saved photo. done runs after the screen has closed.
   ask: a person must say what the code does not say. */
let odd = null;                                 // the box that waits for such an answer
export const answer = () => { if (odd) job.ask(...odd); };
export function openScan(o) {
  job = o; lastSn = ''; odd = null; $('eyeB').hidden = true; const d = $('scan');
  $('scanT').textContent = o.title; $('hint').textContent = o.hint; $('smsg').className = 'msg'; $('smsg').textContent = ''; $('tsn').value = '';
  draw(); if (!d.open) d.showModal(); d.querySelector('.panel').scrollTop = 0;
  try { ac ||= new AudioContext(); ac.resume(); } catch { /* no sound */ }
  startWorker();
  if (!navigator.mediaDevices?.getUserMedia) camOff ||= 'This browser has no live camera.';
  if (camOff) note(camOff); else if (!framed || S.camOk) startCam(); else note('', true);
  const mouse = matchMedia('(pointer: fine)').matches; $('samplebox').open = !!camOff || mouse;
  if (mouse) $('tsn').focus();                    // a USB scanner types here
}
function draw() {
  const s = $('slots'); s.innerHTML = job.slots?.() || '';
  const n = s.querySelector('.slot:not(.ok)'); if (n) s.scrollLeft = n.offsetLeft - 16;   // the next box to scan is in view
  $('samples').parentElement.hidden = OFFICE;   // sample boxes are only for the demo
  $('samples').innerHTML = OFFICE ? '' : job.samples().map((x) => `<button type="button" class="b" data-a="samplebox" data-id="${esc(x.raw)}">${esc(x.label)}</button>`).join('');
}
function note(t, button) {
  const m = $('cmsg'); m.textContent = '';
  if (button) m.innerHTML = '<button type="button" class="b y big" data-a="startcam">Start live camera</button>'; else m.textContent = t;
  $('cam').classList.toggle('off', !!t && !button && t !== STARTING);
}
const STARTING = 'Starting camera…';
export async function startCam() {
  if (stream) return; note(STARTING); let st;
  try { st = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } } }); }
  catch (e) {
    S.camOk = false; save(); $('samplebox').open = true;
    camOff = e.name === 'NotFoundError' ? 'No camera was found on this device.' : e.name === 'NotReadableError' ? 'Another app is using the camera. Close it and open this screen again.'
      : framed ? 'Live camera is blocked here. Open this page in Chrome, or use "Take photo".' : 'The camera is not allowed. Allow it in the browser settings, or use "Take photo".';
    note(camOff); if (!framed || e.name === 'NotReadableError') camOff = ''; return;
  }
  if (!$('scan').open) return st.getTracks().forEach((t) => t.stop());
  stream = st; track = st.getVideoTracks()[0]; if (!S.camOk) { S.camOk = true; save(); }
  const v = $('vid'); v.srcObject = st; await v.play().catch(() => {}); if (stream !== st) return;
  const c = track.getCapabilities?.() || {}, set = (x) => track?.applyConstraints({ advanced: [x] }).catch(() => {});
  if (c.focusMode?.includes('continuous')) set({ focusMode: 'continuous' });
  const max = c.zoom && c.zoom.max > c.zoom.min ? Math.min(5, c.zoom.max) : 0, steps = [1, 1.5, 2, 3].filter((z) => max && z >= c.zoom.min && z <= max);
  $('zooms').hidden = steps.length < 2;
  if (steps.length > 1) { const z = steps.includes(S.zoom) ? S.zoom : steps[1]; $('zooms').innerHTML = steps.map((x) => `<button type="button" data-a="zoomcam" data-id="${x}" aria-pressed="${x === z}">${x}×</button>`).join(''); set({ zoom: z }); }
  torch = false; $('torch').hidden = !c.torch; $('torch').setAttribute('aria-pressed', 'false'); $('cam').classList.add('live'); note('');
  since = Date.now(); testing = setInterval(() => { if (native) clearInterval(testing); else testNative(); }, 5000); testNative(); step(st);
}
export function zoomCam(z) { S.zoom = +z; track?.applyConstraints({ advanced: [{ zoom: +z }] }).catch(() => {}); $('zooms').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === String(z))); }
export function flipTorch() { torch = !torch; track?.applyConstraints({ advanced: [{ torch }] }).catch(() => {}); $('torch').setAttribute('aria-pressed', torch); }
/* Takes only the area inside the frame, so only the box you point at is read */
function aimed(v) {
  const a = v.getBoundingClientRect(), f = $('aim').getBoundingClientRect(), k = Math.max(a.width / v.videoWidth, a.height / v.videoHeight), pad = f.width * .12;
  const x = Math.max(0, (f.left - pad - a.left) / k + (v.videoWidth - a.width / k) / 2), y = Math.max(0, (f.top - pad - a.top) / k + (v.videoHeight - a.height / k) / 2);
  const w = Math.min(v.videoWidth - x, (f.width + 2 * pad) / k), h = Math.min(v.videoHeight - y, (f.height + 2 * pad) / k), s = Math.min(1, 1100 / Math.max(w, h)), c = document.createElement('canvas');
  c.width = Math.max(1, w * s); c.height = Math.max(1, h * s); c.getContext('2d').drawImage(v, x, y, w, h, 0, 0, c.width, c.height); return c;
}
async function step(st) {
  if (stream !== st) return; const v = $('vid');
  try {
    if (v.readyState >= 2 && v.videoWidth && Date.now() > holdT && !$('ask').open) {
      // Reads inside the frame. If that finds nothing for a while, every second look takes the whole picture.
      const all = Date.now() - since > 2500 && (turn ^= 1), p = pickCode(await detect(all ? resize(v, v.videoWidth, v.videoHeight, 1600) : aimed(v)));
      if (p && !p.many && stream === st && !$('ask').open && (p.gtin + (p.serial || p.lot) !== lastSn || Date.now() - lastT > 4000)) { lastSn = p.gtin + (p.serial || p.lot); lastT = since = Date.now(); holdT = lastT + 900; gotCode(p, resize(v, v.videoWidth, v.videoHeight, PHOTO.side)); }
      slow = 0;
    }
  } catch { if (++slow > 5) { closeCam(); note('The scanner stopped. Use "Take photo" or type the serial number.'); return; } }
  if (stream === st) loop = setTimeout(() => step(st), native ? 30 : 60);
}
export function closeCam() { clearTimeout(loop); clearInterval(testing); stream?.getTracks().forEach((t) => t.stop()); stream = track = null; torch = false; $('cam').classList.remove('live'); $('zooms').hidden = $('torch').hidden = true; }
export const closeScan = () => { closeCam(); if ($('scan').open) $('scan').close(); };
export const resumeCam = () => { if ($('scan').open && S.camOk) startCam(); };

function beep(ok) {
  try { navigator.vibrate?.(ok ? 60 : [120, 80, 120]); } catch { /* no vibration */ }
  try { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = ok ? 1250 : 240; g.gain.setValueAtTime(.18, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + (ok ? .14 : .45)); o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + .5); } catch { /* no sound */ }
}
export function say(r, quiet) {
  const m = $('smsg'); m.className = 'msg ' + (r.ok ? (r.warn ? 'warn' : 'ok') : 'bad'); m.textContent = r.text;
  if (quiet) return;
  $('cam').dataset.r = r.ask ? '' : r.ok ? 'ok' : 'bad'; clearTimeout(say.t); say.t = setTimeout(() => { $('cam').dataset.r = ''; }, 1200); beep(r.ok && !r.ask);
}
export function gotCode(p, pic, hand) {
  if (job.over) return;                         // the last box is done, the screen is closing
  const r = job.onCode(p); odd = r.ask ? [r.ask, p, pic] : null; $('eyeB').hidden = r.ask !== 'eye'; say(r); save(); draw();
  if (r.ask === 'new' || (r.ask && hand)) return answer();
  if (r.keep && pic) keepPhoto(pic).then((id) => { r.keep(id); save(); }).catch(() => { say({ ok: true, warn: true, text: 'Serial ' + p.serial + ' is saved, but the photo is not. Storage is full or blocked.' }); });
  if (r.done) { job.over = true; setTimeout(() => { closeScan(); r.done(); }, r.warn ? 1900 : 900); }
}
/* What a person types, or what a USB scanner types: a serial number or the full code of the label */
export function typed(v) {
  const p = IOLParser.parse(v.trim(), ''); if (p.kind === 'bad' || !p.serial) return say({ text: 'Enter the full serial number from the box.' });
  gotCode({ serial: p.serial, gtin: p.gtin, power: p.power, expiry: p.expiry, lot: p.lot }, null, true);
}
/* gallery: the photo was not taken now. The history says so. */
export async function photoCode(file, gallery) {
  say({ ok: true, warn: true, text: 'Reading the label…' }, true);
  try {
    const bmp = await createImageBitmap(file), W = bmp.width, H = bmp.height;
    const cut = (x, y, w, h, max) => { const k = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas'); c.width = w * k; c.height = h * k; c.getContext('2d').drawImage(bmp, x, y, w, h, 0, 0, c.width, c.height); return c; };
    for (const [x, y, w, h, m] of [[0, 0, W, H, 1600], [0, 0, W, H, 3200], [W * .2, H * .2, W * .6, H * .6, 2400], [0, 0, W, H, 800]]) {
      const p = pickCode(await readOwn(cut(x, y, w, h, m)));
      if (p?.many) return say({ text: 'More than one box is in the photo. Take one box at a time.' });
      if (p) return gotCode(gallery ? { ...p, gal: 1 } : p, resize(bmp, W, H, PHOTO.side));
    }
    say({ text: 'No code found. Go closer to the square code and keep the phone steady, or type the serial number.' });
  } catch { say({ text: 'The photo could not be read. Type the serial number.' }); }
}
