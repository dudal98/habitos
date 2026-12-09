// Contas da retrospectiva do ano. Sem DOM, testável no Node.
import * as L from './logic.js';
export const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const WEEKDAYS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
// Em janeiro, o ano que interessa ainda é o anterior.
export const yearOf = today => Number(today.slice(0, 4)) - (today.slice(5, 7) === '01' ? 1 : 0);
export const inSeason = today => today.slice(5) >= '12-01' || today.slice(5) <= '01-15';
const top = list => list.reduce((b, v, i) => (v > list[b] ? i : b), 0);

// habits: [{ h, logs }]; todos: datas de conclusão; notes: datas; moods: [{ date, value }].
export function yearData({ habits, todos, notes, moods }, year, today) {
  const from = `${year}-01-01`, end = `${year}-12-31`, to = today < end ? today : end, inside = d => d >= from && d <= to;
  const months = Array(12).fill(0), week = Array(7).fill(0), days = new Set();
  let champ = null, run = null;
  for (const { h, logs } of habits) {
    // Em "parar" e "no máximo", um registro é um deslize, não uma conquista.
    if (h.type !== 'quit' && h.goal !== 'neg') {
      const done = Object.entries(logs).filter(([d, v]) => inside(d) && (h.type === 'mood' || h.type === 'weight' ? v != null : v > 0));
      for (const [d] of done) { months[+d.slice(5, 7) - 1]++; week[L.dow(d)]++; days.add(d); }
      if (done.length > (champ?.days ?? 0)) champ = { h, days: done.length, sum: h.type === 'count' && h.unit !== 'vez' ? done.reduce((s, [, v]) => s + Number(v), 0) : null };
    }
    if (h.start > to) continue;
    const n = L.bestStreak({ ...h, start: h.start > from ? h.start : from }, logs, to), unit = L.medals(h, {}, h.start).unit;
    const size = n * ({ semana: 7, 'mês': 30 }[unit[0]] ?? 1);
    if (n > 0 && size > (run?.size ?? 0)) run = { h, n, unit: unit[n === 1 ? 0 : 1], size };
  }
  const mood = moods.filter(m => inside(m.date)).map(m => Number(m.value));
  const total = months.reduce((a, b) => a + b, 0), tasks = todos.filter(inside).length, pages = notes.filter(inside).length;
  return {
    year, to, partial: to < end, total, days: days.size, months, month: top(months), week, weekday: top(week), champ, run, tasks, notes: pages,
    mood: mood.length ? mood.reduce((a, b) => a + b, 0) / mood.length : null, empty: !total && !tasks && !pages,
  };
}
