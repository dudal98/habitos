import test from 'node:test';
import assert from 'node:assert/strict';
import * as I from '../js/ics.js';
const ev = o => ({ id: 'x', title: 'Ler', date: '2026-12-13', time: '08:00', dur: 30, ...o });
test('calendário: todo domingo', () => {
  const e = ev({ days: [0] });
  assert.equal(I.firstDate(e, '2026-12-09'), '2026-12-13');
  const s = I.toICS(e, new Date('2026-12-09T12:00:00Z'));
  for (const x of ['DTSTART:20261213T080000\r\n', 'DTEND:20261213T083000\r\n', 'RRULE:FREQ=WEEKLY;BYDAY=SU\r\n', 'DTSTAMP:20261209T120000Z\r\n']) assert.ok(s.includes(x), x);
  const q = new URL(I.googleLink(e, 'America/Sao_Paulo')).searchParams;
  assert.equal(q.get('dates'), '20261213T080000/20261213T083000'); assert.equal(q.get('recur'), 'RRULE:FREQ=WEEKLY;BYDAY=SU');
});
test('calendário: diário, mensal, dia todo e sem repetição', () => {
  assert.equal(I.rule(ev({ days: [0, 1, 2, 3, 4, 5, 6] })), 'FREQ=DAILY');
  assert.equal(I.rule(ev({ mdays: [31, 5] })), 'FREQ=MONTHLY;BYMONTHDAY=5,-1');
  assert.equal(I.firstDate(ev({ mdays: [31] }), '2027-02-10'), '2027-02-28');
  const s = I.toICS(ev({ time: '' }));
  assert.ok(s.includes('DTSTART;VALUE=DATE:20261213') && s.includes('DTEND;VALUE=DATE:20261214')); assert.ok(!s.includes('RRULE') && !s.includes('VALARM'));
});
test('calendário: vira o dia, escapa texto e quebra linhas longas', () => {
  const s = I.toICS(ev({ time: '23:45', title: 'Água, luz; gás ' + 'ção'.repeat(40) }));
  assert.ok(s.includes('DTEND:20261214T001500')); assert.ok(s.includes('Água\\, luz\\; gás'));
  for (const l of s.split('\r\n')) assert.ok(new TextEncoder().encode(l).length <= 75);
});
test('calendário: de 15 em 15 dias', () => {
  const e = ev({ gap: 15, since: '2026-12-10' });
  assert.equal(I.rule(e), 'FREQ=DAILY;INTERVAL=15');
  assert.deepEqual(['2026-12-10', '2026-12-11', '2026-12-01', '2027-01-09'].map(d => I.firstDate(e, d)), ['2026-12-10', '2026-12-25', '2026-12-10', '2027-01-09']);
});
