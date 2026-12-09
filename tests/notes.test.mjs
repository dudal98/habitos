import test from 'node:test';
import assert from 'node:assert/strict';
import { changes } from '../js/notes.js';
const D = '2026-12-09', copy = x => structuredClone(x);
const base = () => ({ me: { id: 'eu', name: 'Eu' }, cheers: [], friends: [{ id: 'bia', name: 'Bia', accepted: false, mine: true }],
  teams: [{ id: 'g', name: 'Academia', mode: 'each', target: 2, period: 'week', start: '2026-12-01', joined: true, owner: 'eu', ownerName: 'Eu', members: [{ id: 'eu', name: 'Eu', joined: true, progress: {} }, { id: 'ana', name: 'Ana', joined: true, progress: {} }, { id: 'caio', name: 'Caio', joined: false, progress: {} }] }] });
const texts = (a, b) => changes(a, b, D).map(x => `${x.icon} ${x.name} ${x.text}`);
test('avisos: nada mudou, outra conta ou só eu mexi', () => {
  const a = base(), b = base();
  assert.deepEqual(texts(a, b), []);
  b.teams[0].members[0].progress[D] = 5;
  assert.deepEqual(texts(a, b), []);
  assert.deepEqual(texts({ me: null, friends: [], teams: [] }, b), []);
});
test('avisos: cutucada, progresso, meta, entrada e amizade', () => {
  const a = base(), b = base();
  b.cheers = [{ team: 'g', teamName: 'Academia', from: 'ana', name: 'Ana', emoji: '👉', day: D }, { team: 'g', teamName: 'A', from: 'x', name: 'X', emoji: '<img>', day: D }];
  b.friends[0].accepted = true; b.friends.push({ id: 'd', name: 'Dani', accepted: false, mine: false });
  b.teams[0].members[1].progress[D] = 1; b.teams[0].members[2].joined = true;
  b.teams.push({ id: 'h', name: 'Corrida', joined: false, owner: 'ana', ownerName: 'Ana', members: [] });
  assert.deepEqual(texts(a, b), ['👉 Ana cutucou você em Academia', '🤝 Bia aceitou seu pedido de amizade', '👋 Dani quer ser seu amigo no app', '✅ Ana registrou progresso em Academia', '👋 Caio entrou em Academia', '✉️ Ana convidou você para Corrida']);
  const c = copy(b); c.teams[0].members[1].progress[D] = 2;
  assert.deepEqual(texts(b, c), ['🎉 Ana cumpriu a meta em Academia']);
  assert.deepEqual(texts(b, copy(b)), []);
  const s0 = base(), s1 = base(); s0.teams[0].mode = s1.teams[0].mode = 'sum'; s1.teams[0].members[1].progress[D] = 2;
  assert.deepEqual(texts(s0, s1), ['✅ Ana registrou progresso em Academia', '🎉 Academia cumpriu a meta do grupo']);
});
test('reação com mensagem', () => {
  const b = base(); b.cheers = [{ team: 'g', teamName: 'Academia', from: 'ana', name: 'Ana', emoji: '🦄', msg: 'Bora!', day: D }];
  assert.equal(changes(base(), b, D)[0].text, '“Bora!” em Academia');
});
