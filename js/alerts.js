/* Alerts for new work, also when the app is closed. Only in the office app.
   The browser gives this phone an address, and the office Sheet wakes the phone through it. The text itself comes from the Sheet. */
import { link, saveLink, ask } from './sync.js';

export const iPhone = /iPhone|iPad/.test(navigator.userAgent);
export const canAlert = 'PushManager' in window && 'Notification' in window && 'serviceWorker' in navigator;
/* on, off, blocked (in the settings of the phone), or no: this browser has no alerts */
export const alerts = () => !canAlert ? 'no' : Notification.permission === 'denied' ? 'blocked' : link?.ep && Notification.permission === 'granted' ? 'on' : 'off';
/* The service worker cannot read localStorage, so it gets its own copy of the login */
const BOX = 'lt-link';
async function forWorker(v) { try { const c = await caches.open(BOX); if (v) await c.put('link', new Response(JSON.stringify(v))); else await caches.delete(BOX); } catch { /* the alert then has no details */ } }
const bytes = (k) => Uint8Array.from(atob(k.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const same = (a, b) => !!a && a.byteLength === b.length && new Uint8Array(a).every((x, i) => x === b[i]);
async function connect() {
  const { k } = await ask({ a: 'alert' }); if (!k) throw new Error('no key'); const key = bytes(k), reg = await navigator.serviceWorker.ready;
  let s = await reg.pushManager.getSubscription(); if (s && !same(s.options.applicationServerKey, key)) { await s.unsubscribe(); s = null; }
  s ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  const r = await ask({ a: 'alert', ep: s.endpoint }); if (!r.ok) throw new Error(r.error || 'not saved');
  saveLink({ ...link, ep: s.endpoint }); await forWorker({ id: link.id, t: link.t });
}
/* Call this from a tap, because the phone asks the person. Returns 'on', 'blocked', 'later' or 'error'. */
export async function alertsOn() {
  const p = await Notification.requestPermission(); if (p !== 'granted') return p === 'denied' ? 'blocked' : 'later';
  try { await connect(); return 'on'; } catch { return 'error'; }
}
const drop = async () => { await forWorker(null); try { await (await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription())?.unsubscribe(); } catch { /* nothing to stop */ } };
export async function alertsOff() { if (link?.ep) { const { ep, ...rest } = link; saveLink({ ...rest, later: 1 }); try { await ask({ a: 'alert', ep: '' }); } catch { /* the address stops working anyway */ } } await drop(); }
/* After a log out this phone must not show the alerts of that person */
export const alertsGone = () => { if (link?.ep) { const { ep, ...rest } = link; saveLink(rest); } if (canAlert) drop(); };
/* At every start: browsers sometimes change the address */
export async function checkAlerts() {
  if (!canAlert || !link?.t || Notification.permission !== 'granted' || !link.ep) return;
  try { const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription(); if (s?.endpoint !== link.ep) await connect(); else await forWorker({ id: link.id, t: link.t }); } catch { /* tried again at the next start */ }
}
