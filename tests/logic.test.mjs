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
test('grupo: meta somada soma todos; individual conta quem cumpriu', () => {
  const m = (id, progress, joined = true) => ({ id, name: id, joined, progress });
  const t = { mode: 'sum', target: 10, period: 'week', start: '2026-12-01', members: [m('eu', { [T]: 4, '2026-12-05': 9 }), m('ana', { '2026-12-07': 6 }), m('léo', { [T]: 50 }, false)] };
  const v = L.teamView(t, T, 'eu');
  assert.equal(v.total, 10); assert.equal(v.mine, 4); assert.equal(v.done, true); assert.equal(v.rows[0].id, 'ana');
  const e = L.teamView({ ...t, mode: 'each', target: 5 }, T, 'eu');
  assert.equal(e.doneCount, 1); assert.equal(e.done, false); assert.equal(e.percent, 50);
  const tot = L.teamView({ ...t, period: 'total', end: '2026-12-31' }, T, 'eu');
  assert.equal(tot.total, 19);
  assert.equal(L.teamActive({ start: '2026-12-01', end: '2026-12-08' }, T), false);
});
test('dias fixos do mês, inclusive nos meses curtos, e registro fora do dia marcado', () => {
  const x = h({ type: 'weight', sched: 'mdays', mdays: [5, 31], start: '2026-01-01' });
  assert.equal(L.isDue(x, '2026-12-05'), true); assert.equal(L.isDue(x, '2026-12-06'), false);
  assert.equal(L.isDue(x, '2026-11-30'), true); assert.equal(L.isDue(x, '2026-12-30'), false);
  assert.equal(L.isDue(x, '2026-02-28'), true);
  const l = { '2026-11-05': 80, '2026-11-30': 79, '2026-12-05': 78, '2026-12-06': 78 };
  assert.equal(L.streak(x, l, T), 3);
  assert.equal(L.cell(x, l, '2026-12-06', T), 1); assert.equal(L.cell(x, l, '2026-12-07', T), null);
  assert.equal(L.rate(x, l, '2026-11-01', T, T), 1);
  assert.equal(L.streak(h({ type: 'weight', sched: 'num', num: 1 }), { '2026-12-06': 80, '2026-12-01': 81 }, T), 2);
});
test('peso: estatísticas, variação e meta', () => {
  const p = (date, value) => ({ date, value }), l = [p('2026-11-01', 100), p('2026-12-04', 98), p('2026-12-09', 97)];
  assert.equal(L.weightChange(l, '2026-12-03'), -3); assert.equal(L.weightChange(l, '2026-12-10'), 0); assert.equal(L.weightChange([], T), 0);
  assert.deepEqual(L.weightStats(l.slice(1)), { avg: 97.5, min: 97, max: 98, diff: -1 });
  assert.equal(L.weightStats([]).avg, null);
  assert.equal(L.goalReached(l, 97), true); assert.equal(L.goalReached(l, 90), false); assert.equal(L.goalReached(l, 105), false);
  assert.deepEqual(L.periodRange('month', '2026-02-10'), ['2026-02-01', '2026-02-28']);
  assert.equal(L.shiftPeriod('month', '2026-12-09', -1), '2026-11-30'); assert.equal(L.shiftPeriod('year', '2026-12-09', 1), '2027-01-01');
});
test('folga não quebra nem soma na sequência', () => {
  const d = (...x) => Object.fromEntries(x.map(y => [y, 1]));
  try {
    L.setOff(['2026-12-07']);
    assert.equal(L.streak(h(), d('2026-12-06', '2026-12-08', T), T), 3);
    assert.equal(L.streak(h(), d('2026-12-06', '2026-12-07', '2026-12-08', T), T), 4);
    assert.equal(L.streak(h(), d('2026-12-05', '2026-12-08', T), T), 2);
    assert.equal(L.rate(h(), d('2026-12-06', '2026-12-08', T), '2026-12-06', T, T), 1);
    L.setOff([T]);
    assert.equal(L.streak(h(), d('2026-12-07', '2026-12-08'), T), 2);
    // Semana inteira de folga é pulada; metade da semana pede metade da meta.
    const w = h({ sched: 'num', num: 4, start: '2026-11-22' });
    const old = d('2026-11-22', '2026-11-23', '2026-11-24', '2026-11-25');
    L.setOff(L.range('2026-11-29', '2026-12-05'));
    assert.equal(L.streak(w, old, T), 1);
    L.setOff(L.range('2026-11-29', '2026-12-02'));
    assert.equal(L.streak(w, old, T), 0);
    assert.equal(L.streak(w, { ...old, ...d('2026-12-03') }, T), 2);
    const km = h({ period: 'week', target: 14, start: '2026-11-29' });
    assert.equal(L.streak(km, { '2026-12-03': 6 }, T), 1);
    assert.equal(L.streak(km, { '2026-12-03': 5 }, T), 0);
  } finally { L.setOff([]); }
});
test('maior sequência e medalhas', () => {
  const l = Object.fromEntries(L.range('2026-11-01', '2026-11-09').map(d => [d, 1]));
  assert.equal(L.bestStreak(h(), l, T), 9);
  assert.equal(L.medals(h(), l, T).won, 1);
  assert.equal(L.bestStreak(h({ sched: 'days', days: [0] }), { '2026-11-01': 1, '2026-11-08': 1, '2026-11-22': 1 }, T), 2);
  assert.equal(L.bestStreak(h({ period: 'week', target: 2 }), { '2026-11-01': 2, '2026-11-09': 2 }, T), 2);
  assert.equal(L.bestStreak(h({ sched: 'num', num: 1 }), { '2026-11-02': 1, '2026-11-09': 1, '2026-11-30': 1 }, T), 2);
});
test('comparação de humor', () => {
  assert.equal(L.contrast([[80, true], [70, true], [40, false], [40, false], [40, false]]), null);
  assert.deepEqual(L.contrast([[80, true], [70, true], [60, true], [40, false], [50, false], [60, false]]), { yes: 70, no: 50, diff: 20 });
});
test('emoji personalizado', () => {
  for (const e of ['🦄', '❤️', '👨‍👩‍👧‍👦', '🇧🇷', '👍🏽', '⚡', '🫡']) assert.ok(L.isEmoji(e), e);
  for (const e of ['', 'oi', '👏oi', '<b>', '🦄🦄', '1', '→', null]) assert.ok(!L.isEmoji(e), String(e));
});
test('sequência do grupo', () => {
  const m = (id, progress, since = '2026-11-01') => ({ id, name: id, joined: true, since, progress });
  const t = (members, o = {}) => ({ mode: 'each', target: 3, period: 'week', start: '2026-11-01', end: null, members, ...o });
  const full = { '2026-11-16': 3, '2026-11-24': 3, '2026-12-01': 3 };
  let s = L.teamStreak(t([m('ana', full), m('eu', full)]), T);
  assert.deepEqual([s.n, s.best, s.now, s.missing.length], [3, 3, false, 2]);
  s = L.teamStreak(t([m('ana', { ...full, [T]: 3 }), m('eu', { ...full, [T]: 2 })]), T);
  assert.deepEqual([s.n, s.missing.map(x => x.id)], [3, ['eu']]);
  s = L.teamStreak(t([m('ana', full), m('eu', { ...full, '2026-11-24': 1 })]), T);
  assert.deepEqual([s.n, s.best], [1, 1]);
  // Quem entrou agora não apaga a sequência.
  s = L.teamStreak(t([m('ana', { ...full, [T]: 3 }), m('nova', {}, T)]), T);
  assert.deepEqual([s.n, s.now], [4, true]);
  s = L.teamStreak(t([m('ana', full), m('eu', full)], { mode: 'sum', target: 6 }), T);
  assert.deepEqual([s.n, s.left], [3, 6]);
  assert.equal(L.teamStreak(t([m('ana', full)], { period: 'total' }), T), null);
  // Grupo encerrado: o último período incompleto quebra.
  assert.equal(L.teamStreak(t([m('ana', { '2026-11-16': 3 })], { end: '2026-11-28' }), T).n, 0);
});
test('horários do dia: soma, junta, diminui e aproveita registro antigo', () => {
  const l = (value, hits) => ({ date: T, value, hits });
  assert.deepEqual(L.nextHits(null, 1, '12:00'), [{ t: '12:00', v: 1 }]);
  assert.deepEqual(L.nextHits(l(1, [{ t: '12:00', v: 1 }]), 2, '12:06'), [{ t: '12:00', v: 1 }, { t: '12:06', v: 1 }]);
  assert.deepEqual(L.nextHits(l(1, [{ t: '12:00', v: 1 }]), 2.5, '12:00'), [{ t: '12:00', v: 2.5 }]);
  assert.deepEqual(L.nextHits(l(3, [{ t: '12:00', v: 1 }, { t: '12:06', v: 2 }]), 0.5, '13:00'), [{ t: '12:00', v: 0.5 }]);
  assert.deepEqual(L.nextHits(l(0, [{ t: '12:00', v: 0 }]), 0, '13:00'), [{ t: '12:00', v: 0 }]);
  assert.deepEqual(L.hitsOf({ date: T, value: 4, updatedAt: new Date(2026, 11, 9, 8, 5).getTime() }), [{ t: '08:05', v: 4 }]);
  assert.deepEqual(L.hitsOf({ date: T, value: 4, updatedAt: new Date(2026, 11, 10, 8, 5).getTime() }), [{ t: '', v: 4 }]);
  assert.deepEqual(L.hitsOf(l(4, 'x')), [{ t: '', v: 4 }]);
});
test('de 15 em 15 dias', () => {
  const x = h({ sched: 'gap', gap: 15, since: '2026-11-09', start: '2026-10-01' });
  for (const d of ['2026-10-25', '2026-11-09', '2026-11-24', '2026-12-09', '2027-03-09']) assert.equal(L.isDue(x, d), true, d);
  assert.equal(L.isDue(x, '2026-12-08'), false); assert.equal(L.isDue(x, '2026-09-25'), false);
  const l = { '2026-10-25': 1, '2026-11-09': 1, '2026-11-24': 1 };
  assert.equal(L.streak(x, l, T), 3); assert.equal(L.streak(x, l, '2026-12-10'), 0);
  assert.equal(L.streak(x, { ...l, [T]: 1 }, '2026-12-20'), 4);
  assert.equal(L.rate(x, l, '2026-11-01', T, T), 1);
  const m = L.medals(x, l, T);
  assert.deepEqual([m.best, m.won, m.unit[1]], [3, 1, 'vezes']);
  assert.equal(L.isDue({ ...x, period: 'week' }, '2026-12-08'), true);
});
