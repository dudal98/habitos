// Sincronização contra um GitHub simulado.
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = {};
globalThis.localStorage = { getItem: k => mem[k] ?? null, setItem: (k, v) => (mem[k] = v), removeItem: k => delete mem[k] };
globalThis.addEventListener = () => {};
const gh = { text: null, sha: 0, isPrivate: true, beforePut: null, status: 0, puts: 0 };
const res = (status, body) => ({ ok: status < 300, status, json: async () => body, text: async () => JSON.stringify(body) });
globalThis.fetch = async (url, o = {}) => {
  if (gh.status) return res(gh.status);
  if (!url.includes('/contents/')) return res(200, { private: gh.isPrivate });
  if (o.method === 'PUT') {
    gh.beforePut?.(); gh.beforePut = null;
    const b = JSON.parse(o.body);
    if ((b.sha ?? 0) !== gh.sha) return res(409);
    gh.text = Buffer.from(b.content, 'base64').toString(); gh.sha = 's' + ++gh.puts;
    return res(201, {});
  }
  return gh.text == null ? res(404) : res(200, { sha: gh.sha, encoding: 'base64', content: Buffer.from(gh.text).toString('base64') });
};
const S = await import('../js/store.js');
const cfg = { owner: 'o', repo: 'r', token: 't' };
const remote = () => JSON.parse(gh.text).items;

test('cria o arquivo e preserva acentos e emoji', async () => {
  S.put({ id: 'a', kind: 'habit', name: 'Água 😊' });
  await S.setSync(cfg);
  assert.equal(S.status.state, 'ok');
  assert.equal(remote().a.name, 'Água 😊');
});
test('sem mudanças não grava de novo', async () => {
  const n = gh.puts; await S.syncNow(); assert.equal(gh.puts, n);
});
test('conflito com outro aparelho junta os dois lados', async () => {
  S.put({ id: 'b', kind: 'todo', title: 'local' });
  gh.beforePut = () => { const d = JSON.parse(gh.text); d.items.c = { id: 'c', kind: 'todo', title: 'outro', updatedAt: Date.now() }; gh.text = JSON.stringify(d); gh.sha = 'x'; };
  await S.syncNow();
  assert.equal(S.status.state, 'ok');
  assert.ok(S.get('b') && S.get('c') && remote().b && remote().c);
});
test('exclusão em outro aparelho chega aqui', async () => {
  const d = JSON.parse(gh.text); d.items.c = { id: 'c', kind: 'todo', deleted: true, updatedAt: Date.now() + 5 }; gh.text = JSON.stringify(d); gh.sha = 'y';
  await S.syncNow(); assert.equal(S.get('c'), null);
});
test('arquivo ilegível não é sobrescrito', async () => {
  const good = gh.text; gh.text = '{quebrado';
  await S.syncNow(); assert.equal(S.status.state, 'err'); assert.equal(gh.text, '{quebrado'); gh.text = good;
});
test('repositório público é recusado', async () => {
  gh.isPrivate = false; await S.syncNow(); assert.match(S.status.msg, /público/); gh.isPrivate = true;
});
test('token inválido mostra o motivo e mantém os dados', async () => {
  gh.status = 401; await S.syncNow(); assert.match(S.status.msg, /Token/); assert.ok(S.get('a')); gh.status = 0;
  S.setSync(null);
});
