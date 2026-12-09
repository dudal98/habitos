// Login e sincronização contra um Supabase simulado.
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = {};
globalThis.localStorage = { getItem: k => mem[k] ?? null, setItem: (k, v) => (mem[k] = String(v)), removeItem: k => delete mem[k] };
globalThis.addEventListener = () => {};
globalThis.location = { origin: 'https://x', pathname: '/', hash: '' };
globalThis.history = { replaceState() {} };
const db = { rows: {}, rev: 0, access: 'a1', refresh: 'r1', online: true, pushes: 0, during: null };
const res = (status, body) => new Response(body === undefined ? null : JSON.stringify(body), { status });
const session = () => ({ user: { id: 'u1', email: 'eu@ex.com' }, access_token: db.access, refresh_token: db.refresh, expires_in: 3600 });
const save = r => { const o = db.rows[r.id]; if (!o || r.updatedAt > o.data.updatedAt) db.rows[r.id] = { data: r, rev: ++db.rev }; };
globalThis.fetch = async (url, o) => {
  if (!db.online) throw new TypeError('offline');
  const u = new URL(url), b = o.body && JSON.parse(o.body), auth = o.headers.Authorization;
  if (u.pathname === '/auth/v1/token') {
    if (u.searchParams.get('grant_type') === 'password') return b.password === 'certa' ? res(200, session()) : res(400, { error_code: 'invalid_credentials' });
    if (b.refresh_token !== db.refresh) return res(400, { error_code: 'refresh_token_not_found' });
    db.access += 'x'; db.refresh += 'x'; return res(200, session());
  }
  if (u.pathname === '/auth/v1/signup') return b.email === 'eu@ex.com' ? res(422, { error_code: 'user_already_exists' }) : res(200, b.email === 'semconf@ex.com' ? { id: 'u9' } : { ...session(), user: { id: 'u2', email: b.email } });
  if (u.pathname === '/auth/v1/logout') return res(204);
  if (auth !== 'Bearer ' + db.access) return res(401, {});
  if (u.pathname.endsWith('push_records')) { db.pushes++; b.items.forEach(save); db.during?.(); db.during = null; return res(204); }
  const from = +u.searchParams.get('rev').slice(3);
  return res(200, Object.values(db.rows).filter(r => r.rev > from).sort((x, y) => x.rev - y.rev).slice(0, +u.searchParams.get('limit')));
};
mem['habitos.dados'] = JSON.stringify({ z: { id: 'z', kind: 'habit', name: 'Antigo', updatedAt: 5 } });
mem['habitos.sync'] = JSON.stringify({ token: 'segredo' });
const S = await import('../js/store.js');
const Auth = await import('../js/auth.js');
const settle = async () => { for (let i = 0; i < 50 && S.status.state !== 'ok' && S.status.state !== 'err'; i++) await new Promise(r => setTimeout(r, 5)); };

test('sem login não há dados nem envio', async () => {
  await S.syncNow();
  assert.deepEqual(S.all('habit'), []); assert.equal(db.pushes, 0); assert.ok(mem['habitos.dados']);
});
test('senha errada é recusada', async () => {
  await assert.rejects(Auth.login('eu@ex.com', 'errada'), /incorretos/); assert.equal(Auth.user(), null);
});
test('no primeiro login os hábitos antigos vão para a conta e o token do GitHub some', async () => {
  await Auth.login('eu@ex.com', 'certa'); await settle();
  assert.equal(S.get('z').name, 'Antigo'); assert.equal(db.rows.z.data.name, 'Antigo');
  assert.equal(mem['habitos.dados'], undefined); assert.equal(mem['habitos.sync'], undefined);
});
test('acentos, emoji e exclusão chegam ao banco', async () => {
  S.put({ id: 'a', kind: 'habit', name: 'Água 😊' }); await S.syncNow();
  assert.equal(db.rows.a.data.name, 'Água 😊');
  S.del(['a']); await S.syncNow(); assert.equal(db.rows.a.data.deleted, true);
});
test('sem mudanças não envia nada', async () => { const n = db.pushes; await S.syncNow(); assert.equal(db.pushes, n); });
test('mudança de outro aparelho chega; a mais antiga é ignorada', async () => {
  save({ id: 'c', kind: 'todo', title: 'outro', updatedAt: Date.now() });
  await S.syncNow(); assert.equal(S.get('c').title, 'outro');
  db.rows.c = { data: { id: 'c', kind: 'todo', title: 'velho', updatedAt: 1 }, rev: ++db.rev };
  await S.syncNow(); assert.equal(S.get('c').title, 'outro');
});
test('edição durante o envio não se perde', async () => {
  S.put({ id: 'd', kind: 'todo', title: '1' });
  db.during = () => S.put({ id: 'd', kind: 'todo', title: '2' });
  await S.syncNow(); assert.equal(db.rows.d.data.title, '2'); assert.equal(S.pending(), 0);
});
test('sem internet guarda e envia depois', async () => {
  db.online = false; S.put({ id: 'e', kind: 'todo', title: 'off' }); await S.syncNow();
  assert.equal(S.status.state, 'err'); assert.equal(S.pending(), 1); assert.ok(Auth.user());
  db.online = true; await S.syncNow(); assert.equal(db.rows.e.data.title, 'off'); assert.equal(S.pending(), 0);
});
test('mais de mil registros chegam todos', async () => {
  for (let i = 0; i < 2300; i++) save({ id: 'n' + i, kind: 'todo', title: 'x', updatedAt: 10 });
  await S.syncNow(); assert.ok(S.get('n0') && S.get('n2299'));
});
test('sessão vencida é renovada sozinha', async () => {
  db.access = 'trocado'; await S.syncNow(); assert.equal(S.status.state, 'ok'); assert.ok(Auth.user());
});
test('sessão revogada volta ao login sem perder o que falta enviar', async () => {
  db.access = 'outro'; const good = db.refresh; db.refresh = 'revogado';
  S.put({ id: 'f', kind: 'todo', title: 'pendente' }); await S.syncNow();
  assert.equal(Auth.user(), null); assert.equal(S.get('f'), null);
  db.refresh = good; await Auth.login('eu@ex.com', 'certa'); await settle(); await S.syncNow();
  assert.equal(db.rows.f.data.title, 'pendente');
});
test('sair apaga a cópia local', async () => {
  S.forget(); await Auth.logout();
  assert.equal(Object.keys(mem).filter(k => k.includes('u1') || k === 'habitos.sessao').length, 0);
});
test('inscrição: cria e já entra, recusa repetida e avisa se precisar confirmar', async () => {
  await assert.rejects(Auth.signup('eu@ex.com', '12345678'), /Já existe/);
  await assert.rejects(Auth.signup('semconf@ex.com', '12345678'), /Confirme/);
  assert.equal(Auth.user(), null);
  await Auth.signup('novo@ex.com', '12345678');
  assert.equal(Auth.user().id, 'u2'); assert.equal(S.get('z'), null);
  S.forget(); await Auth.logout();
});
