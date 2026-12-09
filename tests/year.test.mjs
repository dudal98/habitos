import test from 'node:test';
import assert from 'node:assert/strict';
import { yearData, persona, yearOf, inSeason } from '../js/year.js';
const h = (id, o = {}) => ({ id, name: id, type: 'count', goal: 'pos', target: 1, unit: 'vez', period: 'day', sched: 'every', days: [], num: 3, start: '2026-01-01', ...o });
test('retrospectiva', () => {
  const habits = [
    { h: h('ler', { unit: 'páginas', target: 10, start: '2025-06-01' }), logs: { '2025-12-31': 10, '2026-03-02': 10, '2026-03-03': 12, '2026-03-04': 10, '2026-05-05': 5 } },
    { h: h('doce', { goal: 'neg', start: '2026-12-08' }), logs: { '2026-12-08': 9, '2026-12-09': 9 } },
    { h: h('futuro', { start: '2027-02-01' }), logs: {} },
  ];
  const d = yearData({ habits, todos: [{ done: '2026-02-01', due: '2026-02-01' }, { done: '2026-02-03', due: '2026-02-01' }, { done: '2025-02-01', due: '2025-02-01' }], notes: ['2026-01-01'], moods: [{ date: '2026-01-01', value: 40 }, { date: '2026-01-02', value: 80 }] }, 2026, '2026-12-09');
  assert.equal(d.total, 4); assert.equal(d.days, 4); assert.equal(d.month, 2); assert.equal(d.months[2], 3); assert.equal(d.partial, true);
  assert.deepEqual([d.champ.h.id, d.champ.days, d.champ.sum], ['ler', 4, 37]);
  assert.deepEqual([d.run.h.id, d.run.n, d.run.unit], ['ler', 3, 'dias']);
  assert.deepEqual([d.tasks, d.notes, d.mood, d.empty], [2, 1, 60, false]);
  assert.deepEqual([d.onTime, d.taskMonth, d.peak], [0.5, 1, { date: '2026-03-02', n: 1 }]);
  assert.deepEqual([d.tops.length, d.kinds, persona(d)[1]], [1, 1, 'Passo a passo']);
  const e = yearData({ habits, todos: [], notes: [], moods: [] }, 2024, '2026-12-09');
  assert.equal(e.empty, true); assert.equal(e.champ, null); assert.equal(e.run, null); assert.equal(e.partial, false);
});
test('época da retrospectiva', () => {
  assert.equal(yearOf('2027-01-10'), 2026); assert.equal(yearOf('2026-12-09'), 2026);
  assert.deepEqual(['2026-12-01', '2027-01-15', '2027-01-16', '2026-11-30'].map(inSeason), [true, true, false, false]);
});
