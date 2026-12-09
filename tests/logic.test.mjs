import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic.js';
const h = o => ({ type: 'count', goal: 'pos', target: 1, period: 'day', sched: 'every', days: [], num: 3, start: '2026-11-01', ...o });
const T = '2026-12-09'; // quarta-feira
test('datas', () => {
  assert.equal(L.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(L.weekStart(T), '2026-12-06');
  assert.equal(L.monthEnd('2028-02-10'), '2028-02-29');
});
test('sequência diária: hoje pendente não quebra', () => {
  const l = { '2026-12-08': 1, '2026-12-07': 1, '2026-12-05': 1 };
  assert.equal(L.streak(h(), l, T), 2);
  assert.equal(L.streak(h(), { ...l, [T]: 1 }, T), 3);
});
test('dias específicos pulam os demais', () => {
  const x = h({ sched: 'days', days: [1, 3] });
  assert.equal(L.isDue(x, '2026-12-08'), false);
  assert.equal(L.streak(x, { '2026-12-07': 1, '2026-12-02': 1 }, T), 2);
});
test('X dias por semana', () => {
  const l = { '2026-11-30': 1, '2026-12-01': 1, '2026-12-02': 1 };
  assert.equal(L.streak(h({ sched: 'num', num: 3 }), l, T), 1);
});
test('meta semanal soma a semana', () => {
  const x = h({ period: 'week', target: 10 });
  assert.equal(L.isDone(x, { '2026-12-06': 4, [T]: 6 }, '2026-12-12'), true);
  assert.equal(L.streak(x, { '2026-12-01': 10 }, T), 1);
});
test('meta negativa', () => {
  const x = h({ goal: 'neg', target: 2, start: '2026-12-08' });
  assert.equal(L.streak(x, {}, T), 2);
  assert.equal(L.streak(x, { [T]: 3 }, T), 0);
});
test('mensal e início no meio do mês', () => {
  assert.equal(L.streak(h({ period: 'month', target: 5, start: '2026-11-20' }), { '2026-11-25': 5 }, T), 1);
});
test('taxa', () => {
  const x = h({ start: '2026-12-07' });
  assert.equal(L.rate(x, { '2026-12-07': 1 }, '2026-01-01', '2026-12-31', T), 0.5);
  assert.equal(L.rate(x, {}, '2025-01-01', '2025-12-31', T), null);
});
test('mesclagem: mais recente vence, exclusão incluída, ordem indiferente', () => {
  const a = { x: { id: 'x', updatedAt: 1, v: 1 } }, b = { x: { id: 'x', updatedAt: 2, deleted: true }, y: { id: 'y', updatedAt: 1 } };
  assert.deepEqual(L.merge(a, b), L.merge(b, a));
  assert.equal(L.merge(a, b).x.deleted, true);
});
test('registros inválidos são descartados', () => {
  assert.deepEqual(L.validItems({ a: null, b: { id: 'c', updatedAt: 1, kind: 'log' }, d: 3 }), {});
});
