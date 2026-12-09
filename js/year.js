// Contas da retrospectiva do ano. Sem DOM, testável no Node.
import * as L from './logic.js';
export const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const WEEKDAYS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
// Em janeiro, o ano que interessa ainda é o anterior.
export const yearOf = today => Number(today.slice(0, 4)) - (today.slice(5, 7) === '01' ? 1 : 0);
export const inSeason = today => today.slice(5) >= '12-01' || today.slice(5) <= '01-15';
const top = list => list.reduce((b, v, i) => (v > list[b] ? i : b), 0);

// habits: [{ h, logs }]; todos: [{ done, due }] com as datas; notes: datas; moods: [{ date, value }].
export function yearData({ habits, todos, notes, moods }, year, today) {
  const from = `${year}-01-01`, end = `${year}-12-31`, to = today < end ? today : end, inside = d => d >= from && d <= to;
  const months = Array(12).fill(0), week = Array(7).fill(0), days = {};
  const tops = [];
  let run = null;
  for (const { h, logs } of habits) {
    // Em "parar" e "no máximo", um registro é um deslize, não uma conquista.
    if (h.type !== 'quit' && h.goal !== 'neg') {
      const done = Object.entries(logs).filter(([d, v]) => inside(d) && (h.type === 'mood' || h.type === 'weight' ? v != null : v > 0));
      for (const [d] of done) { months[+d.slice(5, 7) - 1]++; week[L.dow(d)]++; days[d] = (days[d] ?? 0) + 1; }
      if (done.length) tops.push({ h, days: done.length, sum: h.type === 'count' && h.unit !== 'vez' ? done.reduce((s, [, v]) => s + Number(v), 0) : null });
    }
    if (h.start > to) continue;
    const n = L.bestStreak({ ...h, start: h.start > from ? h.start : from }, logs, to), unit = L.medals(h, {}, h.start).unit;
    const size = n * ({ semana: 7, 'mês': 30 }[unit[0]] ?? 1);
    if (n > 1 && size > (run?.size ?? 0)) run = { h, n, unit: unit[n === 1 ? 0 : 1], size };
  }
  tops.sort((a, b) => b.days - a.days);
  const mood = moods.filter(m => inside(m.date)).map(m => Number(m.value));
  const total = months.reduce((a, b) => a + b, 0), tasks = todos.filter(t => inside(t.done)), when = Array(12).fill(0), timed = tasks.filter(t => t.due), pages = notes.filter(inside).length;
  for (const t of tasks) when[+t.done.slice(5, 7) - 1]++;
  const peak = Object.entries(days).reduce((b, [date, n]) => (n > (b?.n ?? 0) ? { date, n } : b), null);
  return {
    year, to, partial: to < end, total, days: Object.keys(days).length, peak, months, month: top(months), week, weekday: top(week), champ: tops[0] ?? null, tops: tops.slice(0, 5), kinds: tops.length, run, tasks: tasks.length, taskMonth: top(when), onTime: timed.length ? timed.filter(t => t.done <= t.due).length / timed.length : null, notes: pages,
    mood: mood.length ? mood.reduce((a, b) => a + b, 0) / mood.length : null, empty: !total && !tasks.length && !pages,
  };
}

// Estilo do ano: [emoji, nome, por quê].
export function persona(d) {
  const passed = Math.round((L.parse(d.to) - L.parse(`${d.year}-01-01`)) / 864e5) + 1;
  if (d.run?.size >= 60) return ['🔥', 'Força da natureza', `${d.run.n} ${d.run.unit} em sequência não é para qualquer um.`];
  if (d.total >= 20 && (d.week[0] + d.week[6]) / d.total > 0.42) return ['🏖️', 'Fim de semana', 'Sábado e domingo é quando você rende mais.'];
  if (d.notes >= 50) return ['📖', 'Alma de poeta', `Foram ${d.notes} notas no diário.`];
  if (d.tasks >= 50) return ['⚡', 'Modo turbo', `Foram ${d.tasks} tarefas riscadas da lista.`];
  if (d.days / passed >= 0.7) return ['💎', 'Constância pura', `Você apareceu em ${d.days} dos ${passed} dias do ano.`];
  if (d.kinds >= 6) return ['🎪', 'Mil talentos', `Deu conta de ${d.kinds} hábitos diferentes.`];
  if (d.run?.size >= 14) return ['🚀', 'Em plena subida', `${d.run.n} ${d.run.unit} em sequência. Que fase!`];
  return ['🌱', 'Passo a passo', 'Um dia de cada vez também chega longe.'];
}
