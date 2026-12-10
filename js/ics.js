// Evento para o calendário do celular: arquivo .ics ou link do Google Agenda.
import { pad, ymd, parse, addDays, dow, monthEnd } from './logic.js';

const DAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const compact = s => s.replaceAll('-', '');
// ev: { id, title, date, time, dur, days?, mdays?, gap? } — sem days, mdays e gap, o evento não se repete.
export function rule(ev) {
  if (ev.gap) return `FREQ=DAILY;INTERVAL=${ev.gap}`;
  if (ev.mdays?.length) return `FREQ=MONTHLY;BYMONTHDAY=${[...ev.mdays].sort((a, b) => a - b).map(d => (d === 31 ? -1 : d)).join(',')}`;
  if (!ev.days?.length) return '';
  return ev.days.length === 7 ? 'FREQ=DAILY' : `FREQ=WEEKLY;BYDAY=${[...ev.days].sort((a, b) => a - b).map(d => DAY[d]).join(',')}`;
}
// A primeira data, a partir de `from`, em que o evento acontece.
export function firstDate(ev, from) {
  if (ev.gap) { const n = Math.round((parse(from) - parse(ev.since)) / 864e5) % ev.gap; return n ? addDays(from, n > 0 ? ev.gap - n : -n) : from; }
  for (let d = from, i = 0; i < 70; d = addDays(d, 1), i++) {
    if (ev.mdays?.length) { if (ev.mdays.includes(+d.slice(8)) || (ev.mdays.includes(31) && d === monthEnd(d))) return d; } else if (!ev.days?.length || ev.days.includes(dow(d))) return d;
  }
  return from;
}
function span(ev) {
  if (!ev.time) return [compact(ev.date), compact(addDays(ev.date, 1))];
  const [h, m] = ev.time.split(':').map(Number), e = parse(ev.date);
  e.setHours(h, m + (ev.dur || 30), 0, 0);
  return [`${compact(ev.date)}T${pad(h)}${pad(m)}00`, `${compact(ymd(e))}T${pad(e.getHours())}${pad(e.getMinutes())}00`];
}
const text = s => String(s).replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');
// Linhas de no máximo 75 bytes, sem partir um caractere no meio.
function fold(line) {
  let out = '', n = 0;
  for (const c of line) { const b = new TextEncoder().encode(c).length; if (n + b > 74) { out += '\r\n '; n = 1; } out += c; n += b; }
  return out;
}
export function toICS(ev, now = new Date()) {
  const [a, b] = span(ev), r = rule(ev), kind = ev.time ? '' : ';VALUE=DATE';
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Habitos//PT', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
    `UID:${ev.id}@habitos`, `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART${kind}:${a}`, `DTEND${kind}:${b}`, ...(r ? [`RRULE:${r}`] : []),
    `SUMMARY:${text(ev.title)}`, ...(ev.time ? ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${text(ev.title)}`, 'TRIGGER:PT0M', 'END:VALARM'] : []),
    'END:VEVENT', 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
}
export function googleLink(ev, zone = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  const q = new URLSearchParams({ action: 'TEMPLATE', text: ev.title, dates: span(ev).join('/') }), r = rule(ev);
  if (ev.time && zone) q.set('ctz', zone);
  if (r) q.set('recur', 'RRULE:' + r);
  return 'https://calendar.google.com/calendar/render?' + q;
}
