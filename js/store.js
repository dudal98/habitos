import { merge, validItems, sameItems } from './logic.js';
const KEY = 'habitos.dados', SKEY = 'habitos.sync';
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
let items = validItems(read(KEY, {}));
let listeners = [], timer, busy = false, dirty = false, idx;
export let status = { state: 'off', msg: '' };
export const onChange = f => listeners.push(f);
const emit = why => { idx = null; listeners.forEach(f => f(why)); };
const persist = () => localStorage.setItem(KEY, JSON.stringify(items));

export const uid = () => crypto.randomUUID();
export const get = id => (items[id] && !items[id].deleted ? items[id] : null);
export const all = kind => Object.values(items).filter(r => r.kind === kind && !r.deleted);
export function put(r) {
  items[r.id] = { ...r, updatedAt: Math.max(Date.now(), (items[r.id]?.updatedAt ?? 0) + 1) };
  persist(); schedule(); emit('local');
}
export function del(ids) {
  for (const id of ids) if (items[id]) items[id] = { id, kind: items[id].kind, deleted: true, updatedAt: Math.max(Date.now(), items[id].updatedAt + 1) };
  persist(); schedule(); emit('local');
}
export const setLog = (habitId, date, value) => {
  const id = `log:${habitId}:${date}`;
  put(value == null ? { id, kind: 'log', deleted: true } : { id, kind: 'log', habitId, date, value });
};
// Índice { hábito: { data: valor } }; o hábito tipo diário conta as entradas escritas.
export function logsOf(h) {
  if (!idx) {
    idx = {};
    for (const l of all('log')) (idx[l.habitId] ??= {})[l.date] = Number(l.value);
    for (const e of all('entry')) if (get(e.habitId)?.type === 'journal') { const m = (idx[e.habitId] ??= {}); m[e.date] = (m[e.date] ?? 0) + 1; }
  }
  return idx[h.id] ?? {};
}
export const exportData = () => JSON.stringify({ v: 1, items }, null, 1);
export function importData(text) {
  const d = JSON.parse(text), v = validItems(d.items);
  if (!d.items) throw new Error('Arquivo inválido');
  items = merge(items, v); persist(); schedule(); emit('remote');
  return Object.keys(v).length;
}

/* ---- Sincronização: um arquivo dados.json em um repositório privado do GitHub ---- */
export const syncCfg = () => read(SKEY, null);
export function setSync(c) {
  if (c) localStorage.setItem(SKEY, JSON.stringify(c)); else localStorage.removeItem(SKEY);
  status = { state: 'off', msg: '' };
  if (c) return syncNow();
}
function schedule() { dirty = true; if (syncCfg()) { clearTimeout(timer); timer = setTimeout(syncNow, 2500); } }
const b64 = s => { let o = ''; for (const c of new TextEncoder().encode(s)) o += String.fromCharCode(c); return btoa(o); };
const unb64 = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)));
function explain(code) {
  return { 401: 'Token inválido ou vencido.', 403: 'O token não tem permissão de escrita, ou o limite do GitHub foi atingido.', 404: 'Repositório não encontrado ou fora do alcance do token.' }[code] ?? `Erro ${code} do GitHub.`;
}
export async function syncNow() {
  const c = syncCfg();
  if (!c) return;
  if (busy) { dirty = true; return; }
  busy = true; clearTimeout(timer); setStatus('busy', 'Sincronizando…');
  const base = `https://api.github.com/repos/${encodeURIComponent(c.owner)}/${encodeURIComponent(c.repo)}`;
  const call = (path, opt = {}) => fetch(base + path, {
    cache: 'no-store', ...opt,
    headers: { Authorization: `Bearer ${c.token}`, Accept: 'application/vnd.github+json', ...opt.headers },
  });
  try {
    const info = await call('');
    if (!info.ok) throw new Error(explain(info.status));
    if (!(await info.json()).private) throw new Error('Este repositório é público. Use um privado para proteger seus dados.');
    for (let i = 0; i < 4; i++) {
      const g = await call('/contents/dados.json');
      let sha, remote = {};
      if (g.ok) {
        const f = await g.json(); sha = f.sha;
        let text;
        if (f.encoding === 'base64' && f.content) text = unb64(f.content);
        else { const r = await call('/contents/dados.json', { headers: { Accept: 'application/vnd.github.raw+json' } }); if (!r.ok) throw new Error(explain(r.status)); text = await r.text(); }
        // Arquivo ilegível interrompe a sincronização em vez de ser sobrescrito.
        try { const j = JSON.parse(text); if (!j.items) throw 0; remote = validItems(j.items); } catch { throw new Error('O arquivo dados.json está ilegível. Nada foi alterado.'); }
      } else if (g.status !== 404) throw new Error(explain(g.status));
      const before = items;
      items = merge(items, remote); dirty = false;
      if (!sameItems(before, items)) { persist(); emit('remote'); }
      if (sha && sameItems(items, remote)) return setStatus('ok', 'Tudo sincronizado');
      const p = await call('/contents/dados.json', { method: 'PUT', body: JSON.stringify({ message: 'Atualiza hábitos', content: b64(JSON.stringify({ v: 1, items })), sha }) });
      if (p.ok) return setStatus('ok', 'Tudo sincronizado');
      if (p.status !== 409 && p.status !== 422) throw new Error(explain(p.status));
    }
    throw new Error('Outro aparelho está salvando agora. Tente de novo.');
  } catch (e) {
    setStatus('err', e instanceof TypeError ? 'Sem conexão. Tento de novo depois.' : e.message);
    dirty = false;
  } finally {
    busy = false;
    if (dirty) schedule();
  }
}
function setStatus(state, msg) { status = { state, msg }; listeners.forEach(f => f('status')); }
// Outra aba aberta neste aparelho.
addEventListener('storage', e => { if (e.key === KEY) { items = merge(items, validItems(read(KEY, {}))); emit('remote'); } });
