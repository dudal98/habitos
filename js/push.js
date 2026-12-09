// Lembretes: liga e desliga as notificações deste aparelho.
import * as Auth from './auth.js';
const ios = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
let on = false, listeners = [];
export const onChange = f => listeners.push(f);
const set = v => { if (v !== on) { on = v; listeners.forEach(f => f()); } };
export const isOn = () => on;
export const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
// Por que não dá para ligar aqui, ou vazio.
export const obstacle = () => (!supported() ? (ios() && !installed() ? 'ios' : 'sem') : Notification.permission === 'denied' ? 'negado' : '');

async function rpc(name, body = {}) { return Auth.api('/rest/v1/rpc/' + name, { body, token: await Auth.token() }); }
const reg = () => navigator.serviceWorker.getRegistration();
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const bytes = s => Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
const send = s => rpc('save_sub', { p_endpoint: s.endpoint, p_p256dh: b64(s.getKey('p256dh')), p_auth: b64(s.getKey('auth')), p_tz: Intl.DateTimeFormat().resolvedOptions().timeZone });

// Na abertura, confirma no banco que este aparelho continua inscrito.
export async function check() {
  if (!supported() || !Auth.user() || Notification.permission !== 'granted') return set(false);
  const s = await (await reg())?.pushManager.getSubscription();
  set(!!s);
  if (s) send(s).catch(() => {});
}
export async function enable() {
  if (await Notification.requestPermission() !== 'granted') throw new Error('O aparelho não deixou mostrar notificações. Libere nas configurações do navegador.');
  const key = await rpc('push_key').catch(e => { throw e.status === 404 ? new Error('Os lembretes ainda não estão disponíveis.') : e; });
  if (!key) throw new Error('Os lembretes ainda não estão disponíveis.');
  const pm = (await navigator.serviceWorker.ready).pushManager, old = await pm.getSubscription();
  if (old && b64(old.options.applicationServerKey) !== key) await old.unsubscribe();
  let s;
  try { s = await pm.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) }); } catch { throw new Error('Este navegador não conseguiu ligar as notificações.'); }
  await send(s);
  set(true);
}
export async function disable() {
  if (!supported()) return;
  const s = await (await reg())?.pushManager.getSubscription();
  if (s) { await rpc('delete_sub', { p_endpoint: s.endpoint }).catch(() => {}); await s.unsubscribe(); }
  set(false);
}
export const test = () => rpc('push_test');
