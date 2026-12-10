// Dados do usuário: cópia local por conta + sincronização com o banco.
import { validItems, nextHits, hitsTotal, ymd, pad } from './logic.js';
import * as Auth from './auth.js';
const OLD = 'habitos.dados', OLD_SYNC = 'habitos.sync';
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
let uid = null, items = {}, pend = new Set(), cursor = 0;
let listeners = [], timer, busy = false, again = false, idx = null;
export let status = { state: 'off', msg: '' };
export const onChange = f => listeners.push(f);
const emit = why => { idx = null; listeners.forEach(f => f(why)); };
const dataKey = (u = uid) => `habitos.dados.${u}`, metaKey = (u = uid) => `habitos.meta.${u}`;
const persistMeta = () => localStorage.setItem(metaKey(), JSON.stringify({ pend: [...pend], cursor }));
// A lista de pendências vai primeiro: se algo falhar no meio, o pior caso é reenviar.
const persist = () => { persistMeta(); localStorage.setItem(dataKey(), JSON.stringify(items)); };

function open(u) {
  uid = u; items = {}; pend = new Set(); cursor = 0;
  status = { state: 'off', msg: '' };
  clearTimeout(timer);
  if (!uid) return;
  items = validItems(read(dataKey(), {}));
  const m = read(metaKey(), {});
  pend = new Set(m.pend ?? []); cursor = m.cursor ?? 0;
  // Hábitos salvos antes de existir login entram na conta.
  const old = localStorage.getItem(OLD);
  if (old) {
    for (const r of Object.values(validItems(read(OLD, {})))) if (!items[r.id] || r.updatedAt > items[r.id].updatedAt) { items[r.id] = r; pend.add(r.id); }
    persist();
    localStorage.removeItem(OLD);
  }
  localStorage.removeItem(OLD_SYNC); // token antigo do GitHub
}
open(Auth.user()?.id ?? null);
Auth.onAuth(() => { const u = Auth.user()?.id ?? null; if (u !== uid) { open(u); emit('auth'); syncNow(); } });

export const pending = () => pend.size;
// Apaga a cópia deste aparelho, usada ao sair da conta.
export function forget() { const u = uid; open(null); localStorage.removeItem(dataKey(u)); localStorage.removeItem(metaKey(u)); }

export const uidNew = () => crypto.randomUUID();
export const get = id => (Object.hasOwn(items, id) && !items[id].deleted ? items[id] : null);
export const all = kind => Object.values(items).filter(r => r.kind === kind && !r.deleted);
function write(list) {
  for (const r of list) { items[r.id] = { ...r, updatedAt: Math.max(Date.now(), (items[r.id]?.updatedAt ?? 0) + 1) }; pend.add(r.id); }
  persist(); schedule(); emit('local');
}
export const put = r => write([r]);
export const putAll = list => { if (list.length) write(list); };
// Folga: registros do hábito fictício 'off'.
export const daysOff = () => Object.keys(logsOf({ id: 'off' }));
export const setOff = (days, on) => write(days.map(date => { const id = `log:off:${date}`; return on ? { id, kind: 'log', habitId: 'off', date, value: 1 } : { id, kind: 'log', deleted: true }; }));
export const del = ids => write(ids.filter(id => items[id]).map(id => ({ id, kind: items[id].kind, deleted: true })));
export const setLog = (habitId, date, value) => {
  const id = `log:${habitId}:${date}`;
  // A hora só vale para o que foi registrado no próprio dia.
  const n = new Date(), t = ymd(n) === date ? `${pad(n.getHours())}:${pad(n.getMinutes())}` : '';
  put(value == null ? { id, kind: 'log', deleted: true } : { id, kind: 'log', habitId, date, value, hits: nextHits(get(id), value, t) });
};
// Corrige ou apaga um dos horários do dia.
export function setHits(log, hits) {
  put(hits.length ? { ...log, value: hitsTotal(hits), hits: hits.sort((a, b) => a.t.localeCompare(b.t)) } : { id: log.id, kind: 'log', deleted: true });
}
// Índice { hábito: { data: valor } }; o hábito tipo diário conta as entradas escritas.
export function logsOf(h) {
  if (!idx) {
    idx = {};
    const n = {}, when = {};
    // O humor pode ter vários registros no dia: vale a média.
    for (const l of all('log')) {
      const m = (idx[l.habitId] ??= {}), k = l.habitId + l.date;
      n[k] = (n[k] ?? 0) + 1;
      // No peso, vale o último registro do dia.
      if (get(l.habitId)?.type === 'weight') { if (n[k] === 1 || (l.time ?? '') >= when[k]) { m[l.date] = Number(l.value); when[k] = l.time ?? ''; } continue; }
      m[l.date] = n[k] === 1 || get(l.habitId)?.type !== 'mood' ? Number(l.value) : m[l.date] + (Number(l.value) - m[l.date]) / n[k];
    }
    for (const e of all('entry')) if (get(e.habitId)?.type === 'journal') { const m = (idx[e.habitId] ??= {}); m[e.date] = (m[e.date] ?? 0) + 1; }
  }
  return idx[h.id] ?? {};
}
export const moodLogs = hid => all('log').filter(l => l.habitId === hid).sort((a, b) => (b.date + (b.time ?? '')).localeCompare(a.date + (a.time ?? '')));
export const exportData = () => JSON.stringify({ v: 1, items }, null, 1);
export function importData(text) {
  const d = JSON.parse(text);
  if (!d.items) throw new Error('Arquivo inválido');
  const v = Object.values(validItems(d.items));
  for (const r of v) if (!items[r.id] || r.updatedAt > items[r.id].updatedAt) { items[r.id] = r; pend.add(r.id); }
  persist(); schedule(); emit('remote');
  return v.length;
}

/* ---- Sincronização ---- */
const PAGE = 1000, BATCH = 300, OVERLAP = 100;
function schedule() { clearTimeout(timer); timer = setTimeout(syncNow, 1200); }
const setStatus = (state, msg) => { status = { state, msg }; listeners.forEach(f => f('status')); };
class Switched extends Error {}

export async function syncNow() {
  if (!uid) return;
  if (busy) { again = true; return; }
  busy = true; again = false; clearTimeout(timer); setStatus('busy', 'Sincronizando…');
  const me = uid;
  const call = async (path, opt) => {
    for (let i = 0; ; i++) {
      const t = await Auth.token(i > 0);
      if (!t || uid !== me) throw new Switched();
      try { const r = await Auth.api(path, { ...opt, token: t }); if (uid !== me) throw new Switched(); return r; } catch (e) { if (e.status !== 401 || i) throw e; }
    }
  };
  try {
    while (pend.size) {
      const ids = [...pend].slice(0, BATCH), sent = ids.map(id => items[id]).filter(Boolean);
      if (sent.length) await call('/rest/v1/rpc/push_records', { body: { items: sent } });
      const ok = new Set(sent);
      for (const id of ids) if (!items[id] || ok.has(items[id])) pend.delete(id); // editado durante o envio: continua pendente
      persistMeta();
    }
    let from = Math.max(0, cursor - OVERLAP), changed = false;
    for (;;) {
      const rows = await call(`/rest/v1/records?select=data,rev&id=not.like.photo:*&rev=gt.${from}&order=rev.asc&limit=${PAGE}`, { method: 'GET' });
      for (const r of Object.values(validItems(Object.fromEntries(rows.map(x => [x.data?.id, x.data]))))) {
        if (!items[r.id] || r.updatedAt > items[r.id].updatedAt) { items[r.id] = r; pend.delete(r.id); changed = true; }
      }
      if (rows.length) from = rows.at(-1).rev;
      cursor = Math.max(cursor, from);
      if (rows.length < PAGE) break;
    }
    persist();
    if (changed) emit('remote');
    setStatus('ok', 'Tudo sincronizado');
  } catch (e) {
    if (!(e instanceof Switched)) setStatus('err', e instanceof TypeError ? 'Sem conexão. Suas mudanças estão salvas neste aparelho.' : e.status === 404 ? 'O banco ainda não foi preparado.' : e.message);
    again = again && e instanceof Switched;
  } finally {
    busy = false;
    if (again || (status.state === 'ok' && pend.size)) schedule();
  }
}
// Outra aba aberta neste aparelho.
addEventListener('storage', e => {
  if (!uid || e.key !== dataKey() || !e.newValue) return;
  let changed = false;
  for (const r of Object.values(validItems(read(dataKey(), {})))) if (!items[r.id] || r.updatedAt > items[r.id].updatedAt) { items[r.id] = r; pend.add(r.id); changed = true; }
  if (changed) { persistMeta(); schedule(); emit('remote'); }
});
