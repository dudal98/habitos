// Amigos e grupos de metas. Ações pedem internet; o progresso marcado sem internet fica em fila.
import * as Auth from './auth.js';
import { ymd } from './logic.js';
import { changes } from './notes.js';
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const EMPTY = { me: null, friends: [], teams: [], photos: {}, cheers: [], cheered: null };
let uid = null, state = EMPTY, queue = {}, pics = {}, loaded = false, run = null;
let listeners = [], watchers = [];
// Novidades de grupos e amigos, para os avisos na tela.
export const onNews = f => watchers.push(f);
export const onChange = f => listeners.push(f);
const emit = (err) => listeners.forEach(f => f(err));
const key = (u = uid) => `habitos.social.${u}`;
const persist = () => localStorage.setItem(key(), JSON.stringify({ state, queue, pics }));

function open(u) {
  uid = u; loaded = false;
  const c = u ? read(key(u), {}) : {};
  state = { ...EMPTY, ...c.state }; queue = c.queue ?? {}; pics = c.pics ?? {};
}
open(Auth.user()?.id ?? null);
Auth.onAuth(() => { const u = Auth.user()?.id ?? null; if (u !== uid) { open(u); refresh(); } });

export const me = () => state.me;
export const photo = id => (Object.hasOwn(pics, id) ? pics[id].src : null);
export const isLoaded = () => loaded || !!state.me;
export const friends = () => state.friends.filter(f => f.accepted);
export const requests = () => state.friends.filter(f => !f.accepted && !f.mine);
export const sent = () => state.friends.filter(f => !f.accepted && f.mine);
export const teams = () => state.teams.filter(t => t.joined);
export const invites = () => state.teams.filter(t => !t.joined);
export const team = id => state.teams.find(t => t.id === id && t.joined) ?? null;
// `cheered` só vem quando o banco já conhece as reações.
export const cheers = () => state.cheers;
export const canCheer = () => state.cheered != null;
export const cheered = (id, to, emoji) => !!state.cheered?.some(c => c.team === id && c.to === to && c.emoji === emoji);
export const sentTo = (id, to) => (state.cheered ?? []).filter(c => c.team === id && c.to === to).map(c => c.emoji);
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
// Baixa só as fotos que mudaram e esquece as que a pessoa não pode mais ver.
const JPEG = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
async function loadPhotos() {
  const want = state.photos, old = JSON.stringify(Object.keys(pics));
  pics = Object.fromEntries(Object.entries(pics).filter(([id]) => want[id]));
  const ids = Object.keys(want).filter(id => pics[id]?.v !== want[id]);
  if (ids.length) {
    try {
      for (const [id, src] of Object.entries(await rpc('get_photos', { p_ids: ids }))) if (JPEG.test(src)) pics[id] = { v: want[id], src };
    } catch { /* tenta de novo na próxima atualização */ }
  }
  return ids.length > 0 || old !== JSON.stringify(Object.keys(pics));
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
    const before = JSON.stringify(state), first = !loaded, old = JSON.parse(before);
    state = { ...EMPTY, ...next }; loaded = true;
    const news = await loadPhotos();
    if (uid !== mine) return;
    const fresh = changes(old, state, ymd(new Date()));
    overlay(); persist();
    if (fresh.length) watchers.forEach(f => f(fresh));
    if (first || news || JSON.stringify(state) !== before) emit();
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
