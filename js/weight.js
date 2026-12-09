// Medidas corporais: uma tabela com tudo, em que cada registro traz só o que a pessoa preencheu em `vals`.
// O peso fica guardado em kg; escolher libras só muda o que aparece.
import * as L from './logic.js';
import * as S from './store.js';
import * as Photos from './photos.js';
import { ic, esc, hex, num, plain } from './ui.js';

const LB = 2.2046226218;
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MODES = [['all', 'Tudo'], ['year', 'Ano'], ['month', 'Mês'], ['week', 'Semana'], ['day', 'Dia']];
const dm = d => `${+d.slice(8)} ${MESES[+d.slice(5, 7) - 1]}`;
const METRICS = [
  ['peso', 'Peso', 'kg', 'Corpo'], ['gordura', '% Gordura corporal', '%', 'Corpo'], ['musculo', '% Massa muscular', '%', 'Corpo'],
  ['pescoco', 'Pescoço', 'cm', 'Em centímetros'], ['peito', 'Peito', 'cm', 'Em centímetros'], ['braco', 'Braço', 'cm', 'Em centímetros'], ['cintura', 'Cintura', 'cm', 'Em centímetros'],
  ['abdomen', 'Abdômen', 'cm', 'Em centímetros'], ['quadril', 'Quadril', 'cm', 'Em centímetros'], ['coxa', 'Coxa', 'cm', 'Em centímetros'], ['panturrilha', 'Panturrilha', 'cm', 'Em centímetros'],
];
const flat = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// Registros antigos tinham um valor só: o nome e a unidade do hábito dizem qual medida era.
export function main(h) {
  if (h.main) return h.main;
  if (!['%', 'cm'].includes(h.wunit)) return 'peso';
  const name = flat(h.name);
  if (h.wunit === '%') return /massa|muscul/.test(name) ? 'musculo' : name.includes('gordura') ? 'gordura' : 'outro';
  return METRICS.find(m => m[2] === 'cm' && name.includes(m[0]))?.[0] ?? 'outro';
}
export const massUnit = h => (h.wunit === 'lb' ? 'lb' : 'kg');
export const oldUnit = h => h.ounit ?? h.wunit;
function metrics(h) {
  const list = METRICS.map(([key, label, u, group]) => ({ key, label, unit: key === 'peso' ? massUnit(h) : u, group }));
  return main(h) === 'outro' ? [{ key: 'outro', label: h.name, unit: oldUnit(h), group: 'Corpo' }, ...list] : list;
}
const round = v => Math.round(v * 100) / 100;
const shown = (u, v) => (u === 'lb' ? Math.round(v * LB * 10) / 10 : round(v));
const stored = (u, v) => (u === 'lb' ? v / LB : v);
export const convert = (v, from, to) => (from === to ? v : Math.round((to === 'lb' ? v * LB : v / LB) * 10) / 10);
const withUnit = (n, u) => `${n}${u === '%' ? '' : ' '}${u}`;
const text = (u, v) => withUnit(num(shown(u, v)), u);
const signed = (u, v) => { const x = shown(u, v) || 0; return (x < 0 ? '−' : '+') + withUnit(num(Math.abs(x)), u); };
const valsOf = (h, l) => l.vals ?? { [main(h)]: Number(l.value) };
const goalsOf = h => h.goals ?? (h.wgoal ? { [main(h)]: h.wgoal } : {});
// Do mais antigo ao mais novo, só os registros que têm essa medida.
const series = (h, key) => S.moodLogs(h.id).reverse().map(l => ({ ...l, value: valsOf(h, l)[key] })).filter(l => l.value != null);
export function summary(h, l) {
  const v = valsOf(h, l), have = metrics(h).filter(m => v[m.key] != null);
  if (!have.length) return '';
  const m = have[0];
  return `${m.key === 'peso' || m.key === 'outro' ? '' : m.label.replace(/^% /, '') + ' '}${text(m.unit, v[m.key])}${have.length > 1 ? ` +${have.length - 1}` : ''}`;
}
export const daySummary = (h, date) => { const l = S.moodLogs(h.id).find(x => x.date === date); return l ? summary(h, l) : 'Registrar'; };

const st = { tab: 'table', mode: 'month', date: null, key: null };
export const reset = () => { st.tab = 'table'; st.date = null; st.key = null; };
export const pick = k => { st.key = k; };
export const setTab = t => { st.tab = t; };
export const setMode = m => { st.mode = m; };
export function move(n, today) { st.date = n ? L.shiftPeriod(st.mode, st.date ?? today, n) : null; }

function title(a, b) {
  const y = a.slice(0, 4), name = new Date(+y, +a.slice(5, 7) - 1, 1).toLocaleDateString('pt-BR', { month: 'long' });
  return { all: 'Todo o período', year: y, month: `${name} ${y}`, week: `${dm(a)} – ${dm(b)}`, day: `${dm(a)} ${y}` }[st.mode];
}
function ticks(a, b) {
  const t0 = L.stamp(a, '00:00'), t1 = L.stamp(b, '23:59'), at = ms => (ms - t0) / (t1 - t0);
  if (st.mode === 'day') return [6, 12, 18].map(x => [x / 24, x + 'h']);
  if (st.mode === 'week') return L.range(a, b).map(d => [at(L.stamp(d, '12:00')), ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'][L.dow(d)]]);
  if (st.mode === 'month') return [5, 10, 15, 20, 25].map(x => [at(L.stamp(a.slice(0, 8) + L.pad(x), '12:00')), x]);
  if (st.mode === 'year') return [1, 3, 5, 7, 9, 11].map(x => [at(L.stamp(`${a.slice(0, 5)}${L.pad(x)}-15`, '12:00')), MESES[x - 1]]);
  return [[0.12, dm(a)], [0.88, dm(b)]];
}
function chart(u, goalValue, list, a, b) {
  const W = 440, H = 280, left = 46, right = 428, top = 18, bottom = 240;
  const t0 = L.stamp(a, '00:00'), t1 = L.stamp(b, '23:59');
  const x = m => left + (L.stamp(m.date, m.time || '12:00') - t0) / (t1 - t0) * (right - left);
  const xt = ticks(a, b).map(([p, t]) => `<text x="${left + p * (right - left)}" y="262" text-anchor="middle">${t}</text>`).join('');
  let inner = `<text x="${W / 2}" y="130" text-anchor="middle" class="none">Sem dados</text>`;
  if (list.length) {
    const vs = list.map(m => shown(u, m.value)), goal = goalValue ? shown(u, goalValue) : null, all = goal == null ? vs : [...vs, goal];
    const span = Math.max(...all) - Math.min(...all), gap = Math.max(span * 0.15, 0.5), lo = Math.max(0, Math.min(...all) - gap), hi = Math.max(...all) + gap;
    const y = v => bottom - (v - lo) / (hi - lo) * (bottom - top);
    const grid = [0.1, 0.5, 0.9].map(p => lo + (hi - lo) * p).map(v => `<line x1="${left}" x2="${right}" y1="${y(v)}" y2="${y(v)}" class="gl"/><text x="${left - 6}" y="${y(v) + 4}" text-anchor="end">${num(Math.round(v * 10) / 10)}</text>`).join('');
    const pts = list.map((m, i) => [x(m), y(vs[i])].map(n => n.toFixed(1)));
    inner = `${grid}${goal == null ? '' : `<line x1="${left}" x2="${right}" y1="${y(goal)}" y2="${y(goal)}" class="goal"/><text x="${right}" y="${y(goal) - 5}" text-anchor="end">Meta</text>`}<polyline points="${pts.map(p => p.join()).join(' ')}"/>${pts.map(([cx, cy], i) => `<circle cx="${cx}" cy="${cy}" r="${list.length > 60 ? 2 : 4}"/><circle cx="${cx}" cy="${cy}" r="12" class="hit"><title>${dm(list[i].date)}${list[i].time ? ', ' + esc(list[i].time) : ''}: ${text(u, list[i].value)}</title></circle>`).join('')}`;
  }
  return `<svg class="wchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico: ${list.length ? `${list.length} registros, de ${text(u, list[0].value)} a ${text(u, list.at(-1).value)}` : 'sem dados'}"><line x1="0" x2="${W}" y1="${bottom}" y2="${bottom}" class="ax"/>${xt}${inner}</svg>`;
}
function goalLine(u, goal, logs) {
  if (!goal) return '';
  if (!logs.length) return `<small>Meta: ${text(u, goal)}</small>`;
  const cur = logs.at(-1).value, reached = L.goalReached(logs, goal);
  return `<small>Meta: ${text(u, goal)} · ${reached ? 'alcançada 🎉' : `faltam ${text(u, Math.abs(cur - goal))}`}</small>`;
}
const box = (t, v) => `<div>${t}<b>${v}</b></div>`;
function table(h) {
  const goals = goalsOf(h);
  let group = '';
  const rows = metrics(h).map(m => {
    const list = series(h, m.key), cur = list.at(-1), prev = list.at(-2);
    const head = m.group === group ? '' : `<tr class="g"><th colspan="3" scope="colgroup">${group = m.group}</th></tr>`;
    return `${head}<tr tabindex="0" role="link" data-a="wpick" data-k="${m.key}"><th scope="row">${esc(m.label)}${goals[m.key] ? `<small>Meta: ${text(m.unit, goals[m.key])}</small>` : ''}</th><td>${cur ? `${text(m.unit, cur.value)}<small>${dm(cur.date)}</small>` : '<span class="mut">–</span>'}</td><td>${prev ? signed(m.unit, cur.value - prev.value) : '<span class="mut">–</span>'}</td></tr>`;
  }).join('');
  return `<table class="mt"><thead><tr><th scope="col">Medida</th><th scope="col">Atual</th><th scope="col">Variação</th></tr></thead><tbody>${rows}</tbody></table><p class="hint">Variação desde o registro anterior. Toque em uma medida para ver o gráfico.</p>`;
}
function track(h, today) {
  const all = metrics(h), m0 = all.find(m => m.key === st.key) ?? all.find(m => series(h, m.key).length) ?? all[0];
  const u = m0.unit, logs = series(h, m0.key), goal = goalsOf(h)[m0.key];
  const date = st.date ?? today;
  const [a, b] = st.mode === 'all' ? [logs[0]?.date ?? today, logs.at(-1)?.date > today ? logs.at(-1).date : today] : L.periodRange(st.mode, date);
  const list = logs.filter(m => m.date >= a && m.date <= b), s = L.weightStats(list), name = MODES.find(m => m[0] === st.mode)[1];
  const val = v => (v == null ? 'n/d' : text(u, v)), cur = logs.at(-1);
  return `<div class="pad"><select class="in wide" id="wkey" aria-label="Medida">${all.map(m => `<option value="${m.key}" ${m === m0 ? 'selected' : ''}>${esc(m.label)}</option>`).join('')}</select></div><div class="seg w">${MODES.map(([k, t]) => `<button data-a="wmode" data-m="${k}" class="${st.mode === k ? 'on' : ''}" aria-pressed="${st.mode === k}">${t}</button>`).join('')}</div>
<div class="wnav"><b>${title(a, b)}</b>${st.mode === 'all' ? '' : `<div><button data-a="wmove" data-n="-1" aria-label="Anterior">${ic('left', 20)}</button><button class="l" data-a="wmove" data-n="0">Hoje</button><button data-a="wmove" data-n="1" aria-label="Próximo" ${b >= today ? 'disabled' : ''}>${ic('right', 20)}</button></div>`}</div>
<div class="wbody" style="--c:${hex(h.color)}">${chart(u, goal, list, a, b)}<div class="wcur"><span style="color:${hex(h.color)}">Atual</span><b>${cur ? text(u, cur.value) : 'Sem dados'}</b>${goalLine(u, goal, logs)}</div>
<h3>Estatísticas recentes</h3><div class="wst">${box('Últimos 7 dias', signed(u, L.weightChange(logs, L.addDays(today, -6))))}${box('Últimos 30 dias', signed(u, L.weightChange(logs, L.addDays(today, -29))))}</div>
<h3>Estatísticas de ${name}${st.mode === 'all' ? '' : `: ${title(a, b)}`}</h3><div class="wst">${box(`Média: ${name}`, val(s.avg))}${box(`Diferença: ${name}`, signed(u, s.diff))}${box(`Mínimo: ${name}`, val(s.min))}${box(`Máximo: ${name}`, val(s.max))}</div></div>`;
}
function history(h, logs) {
  const linked = new Set(logs.map(m => m.entryId));
  const items = logs.map(l => { const v = valsOf(h, l); return { k: l.date + (l.time ?? ''), html: `<div class="row" tabindex="0" role="button" data-a="medit" data-id="${esc(l.id)}"><span class="t">${metrics(h).filter(m => v[m.key] != null).map(m => `<span class="mv">${esc(m.label)} <b>${text(m.unit, v[m.key])}</b></span>`).join('')}<small>${dm(l.date)}${l.time ? ', ' + esc(l.time) : ''}</small></span>${S.get(l.entryId) ? ic('note', 20) : ''}</div>` }; });
  for (const e of S.all('entry')) if (e.habitId === h.id && !linked.has(e.id)) items.push({ k: e.date + e.time, html: `<div class="row" tabindex="0" role="link" data-a="go" data-to="#/entrada/${esc(e.id)}">${ic('note', 20)}<span class="t">${esc(plain(e.html).slice(0, 80))}<small>${dm(e.date)}, ${esc(e.time)}</small></span></div>` });
  return items.length ? `<div class="list wlist">${items.sort((x, y) => y.k.localeCompare(x.k)).map(x => x.html).join('')}</div>` : '<div class="empty"><b>Nenhum registro</b>Toque em Registrar para começar</div>';
}
// Cabeçalho com abas, corpo e rodapé da página do hábito.
export const tab = () => st.tab;
function weightOn(h, date) { const m = series(h, 'peso').filter(l => l.date <= date).at(-1); return m ? text(massUnit(h), m.value) : ''; }
export function view(h, today) {
  const logs = S.moodLogs(h.id), id = esc(h.id);
  return {
    extra: `<div class="tabs" role="tablist">${[['table', 'Tabela'], ['track', 'Gráficos'], ['hist', 'Histórico'], ['fotos', 'Fotos']].map(([k, t]) => `<button role="tab" data-a="wtab" data-k="${k}" aria-selected="${st.tab === k}">${t}</button>`).join('')}</div>`,
    body: st.tab === 'table' ? table(h) : st.tab === 'track' ? track(h, today) : st.tab === 'fotos' ? Photos.view(h, d => weightOn(h, d)) : history(h, logs),
    foot: st.tab === 'fotos' ? `<div class="foot"><button class="b l" data-a="addphoto" data-id="${id}">${ic('camera', 20)}Adicionar foto</button></div>` : `<div class="foot"><button class="b l" data-a="log" data-id="${id}">${ic('scale', 20)}Registrar medidas</button><button class="b" data-a="go" data-to="#/entrada/nova/${id}">${ic('pen', 20)}Adicionar nota</button></div>`,
  };
}
/* ---- Registro e metas: campos opcionais, em texto, por medida ---- */
const fieldRows = (list, values, attr, extra) => {
  let group = '';
  return list.map(m => `${m.group === group ? '' : `<h3>${group = m.group}</h3>`}<label class="mrow"><span>${esc(m.label)}${extra(m)}</span><input class="in" type="number" inputmode="decimal" step="any" min="0" data-${attr}="${m.key}" value="${esc(values[m.key] ?? '')}"><em>${m.unit}</em></label>`).join('');
};
export const inputs = (h, l) => Object.fromEntries(metrics(h).filter(m => valsOf(h, l)[m.key] != null).map(m => [m.key, String(shown(m.unit, valsOf(h, l)[m.key]))]));
export const recordFields = (h, values) => fieldRows(metrics(h), values, 'mk', m => { const x = series(h, m.key).at(-1); return x ? `<small>último: ${text(m.unit, x.value)}</small>` : ''; });
// Lê os campos preenchidos; devolve { vals, error }.
export function parse(h, values) {
  const vals = {};
  for (const m of metrics(h)) {
    const raw = String(values[m.key] ?? '').trim();
    if (!raw) continue;
    const n = Number(raw);
    if (!(n > 0 && n < 2000)) return { error: `Confira o valor de ${m.label}` };
    if (m.unit === '%' && n > 100) return { error: `${m.label} vai até 100` };
    vals[m.key] = stored(m.unit, n);
  }
  return { vals };
}
export const firstValue = (h, vals) => vals[metrics(h).find(m => vals[m.key] != null).key];
export const goalInputs = h => Object.fromEntries(metrics(h).filter(m => goalsOf(h)[m.key]).map(m => [m.key, String(shown(m.unit, goalsOf(h)[m.key]))]));
export const formFields = (d, opts) => `<label class="f">Unidade do peso<select class="in" data-f="wunit" data-r>${opts([['kg', 'Quilograma (kg)'], ['lb', 'Libra (lb)']], massUnit(d))}</select></label><div class="mid"><label class="toggle">Definir metas?<input type="checkbox" data-f="goalsOn" data-r ${d.goalsOn ? 'checked' : ''}></label></div>${d.goalsOn ? `<div class="mfields">${fieldRows(metrics(d), d.g ?? {}, 'mg', () => '')}</div>` : ''}`;
