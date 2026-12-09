// Amigos e grupos de metas. Ações pedem internet; o progresso marcado sem internet fica em fila.
import * as Auth from './auth.js';
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const EMPTY = { me: null, friends: [], teams: [] };
let uid = null, state = EMPTY, queue = {}, loaded = false, run = null;
let listeners = [];
export const onChange = f => listeners.push(f);
const emit = (err) => listeners.forEach(f => f(err));
const key = (u = uid) => `habitos.social.${u}`;
const persist = () => localStorage.setItem(key(), JSON.stringify({ state, queue }));

function open(u) {
  uid = u; loaded = false;
  const c = u ? read(key(u), {}) : {};
  state = c.state ?? EMPTY; queue = c.queue ?? {};
}
open(Auth.user()?.id ?? null);
Auth.onAuth(() => { const u = Auth.user()?.id ?? null; if (u !== uid) { open(u); refresh(); } });

export const me = () => state.me;
export const isLoaded = () => loaded || !!state.me;
export const friends = () => state.friends.filter(f => f.accepted);
export const requests = () => state.friends.filter(f => !f.accepted && !f.mine);
export const sent = () => state.friends.filter(f => !f.accepted && f.mine);
export const teams = () => state.teams.filter(t => t.joined);
export const invites = () => state.teams.filter(t => !t.joined);
export const team = id => state.teams.find(t => t.id === id && t.joined) ?? null;
export const pending = () => Object.keys(queue).length;
export function forget() { const u = uid; open(null); if (u) localStorage.removeItem(key(u)); }

// O que está na fila aparece na tela antes de chegar ao banco.
function overlay() {
  for (const [k, v] of Object.entries(queue)) {
    const [id, day] = k.split('|'), m = team(id)?.members.find(x => x.id === uid);
    if (!m) continue;
    if (v) m.progress[day] = v; else delete m.progress[day];
  }
}
async function rpc(name, body = {}) {
  const me = uid;
  for (let i = 0; ; i++) {
    const t = await Auth.token(i > 0);
    if (!t || uid !== me) throw new Error('Entre na sua conta.');
    try {
      const r = await Auth.api('/rest/v1/rpc/' + name, { body, token: t });
      if (uid !== me) throw new Error('Entre na sua conta.');
      return r;
    } catch (e) { if (e.status !== 401 || i) throw e; }
  }
}
async function load() {
  const mine = uid;
  do {
    for (const [k, v] of Object.entries(queue)) {
      const [p_team, p_day] = k.split('|');
      let err = null;
      try { await rpc('set_progress', { p_team, p_day, p_value: v }); } catch (e) {
        // Recusa definitiva sai da fila; falha passageira tenta de novo depois.
        if (!(e.status >= 400 && e.status < 500) || e.status === 401 || e.status === 429) throw e;
        err = e;
      }
      if (queue[k] === v) delete queue[k];
      persist();
      if (err) emit(err);
    }
    const next = await rpc('social_state');
    if (uid !== mine) return;
    const before = JSON.stringify(state), first = !loaded;
    state = { ...EMPTY, ...next }; loaded = true;
    overlay(); persist();
    if (first || JSON.stringify(state) !== before) emit();
  } while (Object.keys(queue).length);
}
export function refresh() {
  if (!uid) return Promise.resolve();
  return (run ??= load().catch(() => {}).finally(() => { run = null; }));
}
export async function act(name, body) {
  const r = await rpc(name, body);
  await run;
  await refresh();
  return r;
}
export function setProgress(id, day, value) {
  queue[`${id}|${day}`] = value;
  overlay(); persist(); emit();
  refresh();
}
