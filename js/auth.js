// Login por e-mail e senha no Supabase.
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
const KEY = 'habitos.sessao';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
let listeners = [];
export const onAuth = f => listeners.push(f);
const store = s => {
  if (s) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY);
  listeners.forEach(f => f());
};
export const user = () => { const s = read(); return s?.uid ? { id: s.uid, email: s.email } : null; };

const MSG = {
  invalid_credentials: 'E-mail ou senha incorretos.', email_not_confirmed: 'Este e-mail ainda não foi confirmado.',
  user_already_exists: 'Já existe uma conta com este e-mail. Toque em Entrar.', email_exists: 'Já existe uma conta com este e-mail. Toque em Entrar.',
  signup_disabled: 'O cadastro de novas contas está fechado.', email_address_invalid: 'Este e-mail não é válido.', validation_failed: 'Confira o e-mail e a senha.',
  weak_password: 'Senha fraca. Use uma mais longa.', same_password: 'A nova senha precisa ser diferente da atual.',
  over_email_send_rate_limit: 'Muitos e-mails pedidos. Espere um pouco.', over_request_rate_limit: 'Muitas tentativas. Espere um pouco.',
};
export async function api(path, { method = 'POST', body, token, headers } = {}) {
  const r = await fetch(SUPABASE_URL + path, {
    method, cache: 'no-store', body: body && JSON.stringify(body),
    headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }), ...headers },
  });
  const text = await r.text();
  let j = null;
  try { j = text ? JSON.parse(text) : null; } catch { /* resposta sem JSON */ }
  if (!r.ok) throw Object.assign(new Error(MSG[j?.error_code] ?? (j?.code === 'P0001' ? j.message : null) ?? (r.status === 429 ? 'Muitas tentativas. Espere um pouco.' : `O servidor respondeu com erro ${r.status}.`)), { status: r.status });
  return j;
}
const toSession = j => ({ uid: j.user.id, email: j.user.email, access: j.access_token, refresh: j.refresh_token, exp: Date.now() + j.expires_in * 1000 });

export async function login(email, password) {
  store(toSession(await api('/auth/v1/token?grant_type=password', { body: { email, password } })));
}
export async function signup(email, password) {
  const j = await api('/auth/v1/signup', { body: { email, password } });
  if (!j?.access_token) throw new Error('Conta criada. Confirme pelo link enviado ao seu e-mail e depois entre.');
  store(toSession(j));
}
export async function logout() {
  const s = read();
  store(null);
  if (s) await api('/auth/v1/logout?scope=local', { token: s.access }).catch(() => {});
}
export const recover = email => api(`/auth/v1/recover?redirect_to=${encodeURIComponent(location.origin + location.pathname)}`, { body: { email } });
export const setPassword = (password, token) => api('/auth/v1/user', { method: 'PUT', body: { password }, token });

// Token válido, renovado quando perto de vencer. A trava evita duas abas renovando juntas.
export async function token(force = false) {
  const before = read();
  if (!before) return null;
  const fresh = s => s.exp - Date.now() > 60000;
  if (!force && fresh(before)) return before.access;
  const renew = async () => {
    const s = read();
    if (!s) return null;
    if (s.access !== before.access && fresh(s)) return s.access;
    try {
      const n = toSession(await api('/auth/v1/token?grant_type=refresh_token', { body: { refresh_token: s.refresh } }));
      if (read()?.uid !== s.uid) return null; // saiu da conta enquanto renovava
      localStorage.setItem(KEY, JSON.stringify(n));
      return n.access;
    } catch (e) {
      if ([400, 401, 403].includes(e.status) && read()?.refresh === s.refresh) { store(null); return null; }
      throw e;
    }
  };
  return navigator.locks ? navigator.locks.request('habitos.sessao', renew) : renew();
}

// Link do e-mail de "esqueci a senha". Serve só para trocar a senha; não abre a conta sozinho.
export function takeRecovery() {
  const p = new URLSearchParams(location.hash.slice(1));
  const out = p.get('type') === 'recovery' && p.get('access_token') ? { token: p.get('access_token') } : p.get('error_code') ? { error: true } : null;
  if (out || p.get('access_token')) history.replaceState(null, '', location.pathname + '#/hoje');
  return out;
}
addEventListener('storage', e => { if (e.key === KEY) listeners.forEach(f => f()); });
