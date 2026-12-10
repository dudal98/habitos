// Regras puras: datas, metas, sequências e mesclagem. Sem DOM, testável no Node.
export const pad = n => String(n).padStart(2, '0');
export const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
// Meio-dia evita erros de horário de verão ao somar dias.
export const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
export const dow = s => parse(s).getDay();
export const weekStart = s => addDays(s, -dow(s));
export const monthStart = s => s.slice(0, 8) + '01';
export const monthEnd = s => { const d = parse(s); return ymd(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12)); };
export const range = (a, b) => { const r = []; for (let d = a; d <= b; d = addDays(d, 1)) r.push(d); return r; };

export const periodOf = h => (h.type === 'count' ? h.period || 'day' : 'day');
export function bounds(h, date) {
  const p = periodOf(h);
  if (p === 'week') return [weekStart(date), addDays(weekStart(date), 6)];
  if (p === 'month') return [monthStart(date), monthEnd(date)];
  return [date, date];
}
// logs: { [data]: valor }
export const total = (h, logs, date) => {
  const [a, b] = bounds(h, date);
  if (a === b) return logs[a] ?? 0;
  return range(a, b).reduce((s, d) => s + (logs[d] ?? 0), 0);
};
// Dia fixo do mês: 29, 30 e 31 caem no último dia dos meses mais curtos.
const onMonthDay = (days, date) => { const n = +date.slice(8), last = +monthEnd(date).slice(8); return days.some(d => Math.min(d, last) === n); };
// De tantos em tantos dias, contando a partir de `since`.
export const everyGap = h => periodOf(h) === 'day' && h.sched === 'gap' && h.gap >= 2;
const onGap = (h, date) => Math.round((parse(date) - parse(h.since || h.start)) / 864e5) % h.gap === 0;
export function isDue(h, date) {
  if (date < h.start) return false;
  if (periodOf(h) !== 'day') return true;
  if (h.sched === 'days') return h.days.includes(dow(date));
  if (h.sched === 'mdays') return onMonthDay(h.mdays ?? [], date);
  if (everyGap(h)) return onGap(h, date);
  return true;
}
export function isDone(h, logs, date) {
  if (h.type === 'mood' || h.type === 'weight') return logs[date] != null;
  if (h.type === 'quit') return date >= h.start && !logs[date];
  const t = total(h, logs, date);
  return h.goal === 'neg' ? t <= h.target : t >= h.target;
}
// Dias de folga: não contam contra ninguém. Quem faz mesmo assim, ganha o dia.
let off = new Set();
export const setOff = days => { off = new Set(days); };
export const isOff = date => off.has(date);
const worked = (a, b) => range(a, b).filter(d => !off.has(d)).length;
// Período sem folga: undefined. Com folga: true se a meta proporcional foi cumprida, null se não conta.
export function onLeave(h, logs, date) {
  if (h.type === 'quit' || !off.size) return undefined;
  const [a, b] = bounds(h, date), n = worked(a, b), all = range(a, b).length;
  if (n === all) return undefined;
  if (h.goal === 'neg') return isDone(h, logs, date) ? true : null;
  const need = Math.floor(h.target * n / all);
  return isDone(h, logs, date) || (need > 0 && h.type === 'count' && total(h, logs, date) >= need) ? true : null;
}
const weeklyCount = h => periodOf(h) === 'day' && h.sched === 'num';
const daysDone = (h, logs, ws) => range(ws, addDays(ws, 6)).filter(d => d >= h.start && isDone(h, logs, d)).length;

// O período atual ainda incompleto não quebra a sequência.
export function streak(h, logs, today) {
  let n = 0, first = true;
  if (weeklyCount(h)) {
    for (let w = weekStart(today); addDays(w, 6) >= h.start; w = addDays(w, -7)) {
      const need = Math.floor(h.num * worked(w, addDays(w, 6)) / 7), did = daysDone(h, logs, w);
      if (did >= h.num || (need > 0 && did >= need)) n++; else if (need > 0 && !first) break;
      first = false;
    }
    return n;
  }
  for (let d = today; ;) {
    const [a, b] = bounds(h, d);
    if (b < h.start) break;
    if (isDue(h, d) || a < b) {
      const leave = onLeave(h, logs, d);
      if (leave === null) { first = false; d = addDays(a, -1); continue; }
      if (leave || isDone(h, logs, d)) n++; else if (!first || h.goal === 'neg' || h.type === 'quit') break;
    }
    first = false;
    d = addDays(a, -1);
  }
  return n;
}

// Maior sequência de todos os tempos.
export function bestStreak(h, logs, today) {
  let run = 0, best = 0;
  const weekly = weeklyCount(h);
  for (let d = weekly ? weekStart(h.start) : h.start; d <= today;) {
    const e = weekly ? addDays(d, 6) : bounds(h, d)[1];
    let ok;
    if (weekly) {
      const need = Math.floor(h.num * worked(d, e) / 7), did = daysDone(h, logs, d);
      ok = did >= h.num || (need > 0 && did >= need) ? true : need ? false : null;
    } else if (!isDue(h, d)) ok = null;
    else { ok = onLeave(h, logs, d); if (ok === undefined) ok = isDone(h, logs, d); }
    if (ok) best = Math.max(best, ++run); else if (ok === false && (e < today || h.goal === 'neg' || h.type === 'quit')) run = 0;
    d = addDays(e, 1);
  }
  return best;
}
// Medalhas: bronze, prata, ouro e troféu.
export function medals(h, logs, today) {
  const p = weeklyCount(h) ? 'week' : periodOf(h), some = p === 'day' && (h.sched === 'days' || h.sched === 'mdays' || everyGap(h));
  const tiers = p === 'week' ? [4, 12, 26, 52] : p === 'month' || (some && (h.sched === 'mdays' || (everyGap(h) && h.gap > 7))) ? [3, 6, 12, 24] : [7, 30, 100, 365];
  const best = bestStreak(h, logs, today), unit = some ? ['vez', 'vezes'] : { day: ['dia', 'dias'], week: ['semana', 'semanas'], month: ['mês', 'meses'] }[p];
  return { best, tiers, unit, won: tiers.filter(t => best >= t).length };
}

// Taxa de 0 a 1 no intervalo, ou null quando não há nada a medir.
export function rate(h, logs, from, to, today) {
  const a = from > h.start ? from : h.start, b = to < today ? to : today;
  if (a > b) return null;
  if (weeklyCount(h)) {
    const days = range(a, b), need = days.filter(d => !off.has(d)).length * h.num / 7;
    return need ? Math.min(1, days.filter(d => isDone(h, logs, d)).length / need) : null;
  }
  let sum = 0, n = 0;
  for (let d = a; d <= b;) {
    const [, e] = bounds(h, d), leave = onLeave(h, logs, d), done = leave || isDone(h, logs, d);
    const open = e >= today && !done && h.goal !== 'neg' && h.type !== 'quit';
    if (leave !== null && (periodOf(h) !== 'day' || isDue(h, d)) && !open) {
      n++;
      sum += done ? 1 : h.type === 'count' && h.goal === 'pos' ? Math.min(1, total(h, logs, d) / h.target) : 0;
    }
    d = addDays(e, 1);
  }
  return n ? sum / n : null;
}

// Intensidade de 0 a 1 do quadradinho, ou null fora do período do hábito.
export function cell(h, logs, date, today) {
  if (date > today || date < h.start) return null;
  if (off.has(date) && periodOf(h) === 'day' && h.type !== 'quit' && (logs[date] == null || h.goal === 'neg')) return null;
  // Fora dos dias marcados, só aparece se foi feito mesmo assim.
  if (!isDue(h, date) && (logs[date] == null || h.goal === 'neg')) return null;
  if (h.type !== 'count' && h.type !== 'journal') return isDone(h, logs, date) ? 1 : 0;
  if (h.goal === 'neg') return isDone(h, logs, date) ? 1 : 0;
  const days = { day: 1, week: 7, month: 30 }[periodOf(h)];
  return Math.min(1, (logs[date] ?? 0) / (h.target / days));
}

// Mescla por registro: vence a edição mais recente; empate é decidido de forma estável.
export function merge(a, b) {
  const out = { ...a };
  for (const [id, r] of Object.entries(b)) {
    const l = out[id];
    if (!l || r.updatedAt > l.updatedAt ||
      (r.updatedAt === l.updatedAt && JSON.stringify(r) > JSON.stringify(l))) out[id] = r;
  }
  return out;
}
export const validItems = x => Object.fromEntries(Object.entries(x && typeof x === 'object' ? x : {})
  .filter(([id, r]) => id !== '__proto__' && r && typeof r === 'object' && r.id === id && Number.isFinite(r.updatedAt) &&
    ['habit', 'todo', 'entry', 'log'].includes(r.kind)));
export const sameItems = (a, b) => {
  const k = Object.keys(a);
  return k.length === Object.keys(b).length && k.every(i => b[i] && b[i].updatedAt === a[i].updatedAt && JSON.stringify(a[i]) === JSON.stringify(b[i]));
};

/* ---- Grupos de metas ---- */
export const teamRange = (t, date) => (t.period === 'total' ? [t.start, t.end] : bounds({ type: 'count', period: t.period }, date));
export const teamActive = (t, date) => date >= t.start && (!t.end || date <= t.end);
export function teamView(t, date, meId) {
  const [a, b] = teamRange(t, date);
  const rows = t.members.filter(m => m.joined)
    .map(m => ({ id: m.id, name: m.name, value: Object.entries(m.progress ?? {}).reduce((s, [d, v]) => (d >= a && d <= b ? s + Number(v) : s), 0) }))
    .sort((x, y) => y.value - x.value || x.name.localeCompare(y.name));
  const total = rows.reduce((s, m) => s + m.value, 0), mine = rows.find(m => m.id === meId)?.value ?? 0;
  const doneCount = rows.filter(m => m.value >= t.target).length;
  return { rows, total, mine, doneCount, percent: t.mode === 'sum' ? total / t.target * 100 : rows.length ? doneCount / rows.length * 100 : 0, done: (t.mode === 'sum' ? total : mine) >= t.target };
}

// Sequência do grupo: períodos seguidos em que todos cumpriram (ou a soma chegou lá).
// Quem entrou no meio de um período só é cobrado a partir do seguinte.
export function teamStreak(t, today) {
  const people = t.members.filter(m => m.joined);
  if (t.period === 'total' || !people.length) return null;
  const over = !!t.end && t.end < today, last = over ? t.end : today, old = addDays(today, -390);
  let n = 0, best = 0, now = false, missing = [], left = 0;
  for (let d = t.start > old ? t.start : old; d <= last;) {
    const [a, b] = teamRange(t, d), days = range(a, b);
    const all = people.map(m => ({ id: m.id, name: m.name, since: m.since ?? t.start, value: days.reduce((s, x) => s + Number(m.progress?.[x] ?? 0), 0) })).filter(m => m.since <= b);
    const must = all.filter(m => m.since <= a), open = b >= today && !over;
    left = t.target - all.reduce((s, m) => s + m.value, 0);
    missing = (must.length ? must : all).filter(m => m.value < t.target);
    now = t.mode === 'sum' ? left <= 0 : all.length > 0 && !missing.length;
    if (now) best = Math.max(best, ++n); else if (!open && (t.mode === 'sum' || must.length)) n = 0;
    d = addDays(b, 1);
  }
  return { n, best, now, missing, left, over };
}

/* ---- Peso ---- */
export const stamp = (date, time) => new Date(`${date}T${time}`).getTime();
export function periodRange(mode, d) {
  if (mode === 'year') return [d.slice(0, 5) + '01-01', d.slice(0, 5) + '12-31'];
  if (mode === 'month') return [monthStart(d), monthEnd(d)];
  if (mode === 'week') return [weekStart(d), addDays(weekStart(d), 6)];
  return [d, d];
}
export function shiftPeriod(mode, d, n) { const [a, b] = periodRange(mode, d); return n > 0 ? addDays(b, 1) : addDays(a, -1); }
// list: registros em ordem de data.
export function weightStats(list) {
  if (!list.length) return { avg: null, min: null, max: null, diff: 0 };
  const v = list.map(m => Number(m.value));
  return { avg: v.reduce((a, b) => a + b, 0) / v.length, min: Math.min(...v), max: Math.max(...v), diff: v.at(-1) - v[0] };
}
// Quanto mudou desde `from`, partindo do último peso anterior (ou do primeiro no intervalo).
export function weightChange(list, from) {
  const inside = list.filter(m => m.date >= from);
  if (!inside.length) return 0;
  return inside.at(-1).value - (list.filter(m => m.date < from).at(-1) ?? inside[0]).value;
}
export const goalReached = (list, goal) => (list[0].value > goal ? list.at(-1).value <= goal : list.at(-1).value >= goal);

// list: [valor, aconteceu?]. Precisa de pelo menos 3 de cada lado.
export function contrast(list) {
  const a = list.filter(x => x[1]).map(x => x[0]), b = list.filter(x => !x[1]).map(x => x[0]);
  if (a.length < 3 || b.length < 3) return null;
  const mean = v => v.reduce((s, x) => s + x, 0) / v.length, yes = mean(a), no = mean(b);
  return { yes, no, diff: yes - no };
}

// Um único emoji (bandeiras e famílias contam como um).
const EMOJI = /^[\u200d\u20e3\u2190-\u2bff\u3030\u303d\u3297\u3299\ufe0f\u{1f000}-\u{1faff}\u{e0020}-\u{e007f}]{1,16}$/u;
export const isEmoji = s => typeof s === 'string' && EMOJI.test(s) && /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(s) && [...new Intl.Segmenter('pt-BR').segment(s)].length === 1;

/* ---- Cada toque em "registrar" ---- */
// O registro do dia guarda o total e, em `hits`, o que entrou em cada horário: [{ t: '12:06', v: 1 }].
const r2 = n => Math.round(n * 100) / 100;
export const hitsTotal = hits => r2(hits.reduce((a, x) => a + x.v, 0));
export function hitsOf(log) {
  const value = Number(log.value) || 0;
  const hits = (Array.isArray(log.hits) ? log.hits : []).map(x => ({ t: /^\d\d:\d\d$/.test(x?.t) ? x.t : '', v: Number(x?.v) || 0 }));
  if (hits.length && hitsTotal(hits) === r2(value)) return hits;
  // Registro antigo: só dá para saber a hora se ele foi feito no próprio dia.
  const d = new Date(log.updatedAt ?? NaN), same = !isNaN(d) && ymd(d) === log.date;
  return [{ t: same ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : '', v: value }];
}
// Horários depois de o total do dia passar a ser `value`; o que diminui sai do mais recente.
export function nextHits(log, value, t) {
  let hits = log ? hitsOf(log) : [], d = r2(value - hitsTotal(hits));
  if (d > 0) {
    hits = hits.filter(x => x.v > 0);
    if (hits.at(-1)?.t === t) hits.at(-1).v = r2(hits.at(-1).v + d); else hits.push({ t, v: d });
  }
  while (d < 0 && hits.length) {
    const last = hits.at(-1);
    if (last.v + d > 0) { last.v = r2(last.v + d); d = 0; } else { d = r2(d + last.v); hits.pop(); }
  }
  return hits.length ? hits : [{ t, v: value }];
}
