// Tela de medidas: peso (kg ou lb), porcentagem ou centímetros.
// O peso fica guardado em kg; escolher libras só muda o que aparece.
import * as L from './logic.js';
import * as S from './store.js';
import { ic, esc, hex, num, plain } from './ui.js';

const LB = 2.2046226218;
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MODES = [['all', 'Tudo'], ['year', 'Ano'], ['month', 'Mês'], ['week', 'Semana'], ['day', 'Dia']];
const dm = d => `${+d.slice(8)} ${MESES[+d.slice(5, 7) - 1]}`;
const round = v => Math.round(v * 100) / 100;

const UNITS = [['kg', 'Quilograma (kg)'], ['lb', 'Libra (lb)'], ['%', 'Porcentagem (%)'], ['cm', 'Centímetro (cm)']];
const EXAMPLE = { kg: 80, lb: 176, '%': 20, cm: 80 };
export const unit = h => (EXAMPLE[h.wunit] ? h.wunit : 'kg');
export const isMass = u => u === 'kg' || u === 'lb';
const withUnit = (n, u) => `${n}${u === '%' ? '' : ' '}${u}`;
export const example = h => EXAMPLE[unit(h)];
// Entre kg e lb converte; ao mudar de tipo de medida, volta ao exemplo.
export const convert = (v, from, to) => (from === to ? v : !isMass(from) || !isMass(to) ? EXAMPLE[to] : Math.round((to === 'lb' ? v * LB : v / LB) * 10) / 10);
export const show = (h, kg) => (unit(h) === 'lb' ? Math.round(kg * LB * 10) / 10 : round(kg));
export const toKg = (h, v) => (unit(h) === 'lb' ? v / LB : v);
const text = (h, kg) => withUnit(num(show(h, kg)), unit(h));
export const valueText = text;
const signed = (h, kg) => { const v = show(h, kg) || 0; return (v < 0 ? '−' : '+') + withUnit(num(Math.abs(v)), unit(h)); };
export const last = h => S.moodLogs(h.id)[0] ?? null;

const st = { tab: 'track', mode: 'month', date: null };
export const reset = () => { st.tab = 'track'; st.date = null; };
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
function chart(h, list, a, b) {
  const W = 440, H = 280, left = 46, right = 428, top = 18, bottom = 240;
  const t0 = L.stamp(a, '00:00'), t1 = L.stamp(b, '23:59');
  const x = m => left + (L.stamp(m.date, m.time || '12:00') - t0) / (t1 - t0) * (right - left);
  const xt = ticks(a, b).map(([p, t]) => `<text x="${left + p * (right - left)}" y="262" text-anchor="middle">${t}</text>`).join('');
  let inner = `<text x="${W / 2}" y="130" text-anchor="middle" class="none">Sem dados</text>`;
  if (list.length) {
    const vs = list.map(m => show(h, m.value)), goal = h.wgoal ? show(h, h.wgoal) : null, all = goal == null ? vs : [...vs, goal];
    const span = Math.max(...all) - Math.min(...all), gap = Math.max(span * 0.15, 0.5), lo = Math.max(0, Math.min(...all) - gap), hi = Math.max(...all) + gap;
    const y = v => bottom - (v - lo) / (hi - lo) * (bottom - top);
    const grid = [0.1, 0.5, 0.9].map(p => lo + (hi - lo) * p).map(v => `<line x1="${left}" x2="${right}" y1="${y(v)}" y2="${y(v)}" class="gl"/><text x="${left - 6}" y="${y(v) + 4}" text-anchor="end">${num(Math.round(v * 10) / 10)}</text>`).join('');
    const pts = list.map((m, i) => [x(m), y(vs[i])].map(n => n.toFixed(1)));
    inner = `${grid}${goal == null ? '' : `<line x1="${left}" x2="${right}" y1="${y(goal)}" y2="${y(goal)}" class="goal"/><text x="${right}" y="${y(goal) - 5}" text-anchor="end">Meta</text>`}<polyline points="${pts.map(p => p.join()).join(' ')}"/>${pts.map(([cx, cy], i) => `<circle cx="${cx}" cy="${cy}" r="${list.length > 60 ? 2 : 4}"/><circle cx="${cx}" cy="${cy}" r="12" class="hit"><title>${dm(list[i].date)}${list[i].time ? ', ' + esc(list[i].time) : ''}: ${text(h, list[i].value)}</title></circle>`).join('')}`;
  }
  return `<svg class="wchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico: ${list.length ? `${list.length} registros, de ${text(h, list[0].value)} a ${text(h, list.at(-1).value)}` : 'sem dados'}"><line x1="0" x2="${W}" y1="${bottom}" y2="${bottom}" class="ax"/>${xt}${inner}</svg>`;
}
function goalLine(h, logs) {
  if (!h.wgoal) return '';
  if (!logs.length) return `<small>Meta: ${text(h, h.wgoal)}</small>`;
  const cur = logs.at(-1).value, reached = L.goalReached(logs, h.wgoal);
  return `<small>Meta: ${text(h, h.wgoal)} · ${reached ? 'alcançada 🎉' : `faltam ${text(h, Math.abs(cur - h.wgoal))}`}</small>`;
}
const box = (t, v) => `<div>${t}<b>${v}</b></div>`;
function track(h, logs, today) {
  const date = st.date ?? today;
  const [a, b] = st.mode === 'all' ? [logs[0]?.date ?? today, logs.at(-1)?.date > today ? logs.at(-1).date : today] : L.periodRange(st.mode, date);
  const list = logs.filter(m => m.date >= a && m.date <= b), s = L.weightStats(list), name = MODES.find(m => m[0] === st.mode)[1];
  const val = v => (v == null ? 'n/d' : text(h, v)), cur = logs.at(-1);
  return `<div class="seg w">${MODES.map(([k, t]) => `<button data-a="wmode" data-m="${k}" class="${st.mode === k ? 'on' : ''}" aria-pressed="${st.mode === k}">${t}</button>`).join('')}</div>
<div class="wnav"><b>${title(a, b)}</b>${st.mode === 'all' ? '' : `<div><button data-a="wmove" data-n="-1" aria-label="Anterior">${ic('left', 20)}</button><button class="l" data-a="wmove" data-n="0">Hoje</button><button data-a="wmove" data-n="1" aria-label="Próximo" ${b >= today ? 'disabled' : ''}>${ic('right', 20)}</button></div>`}</div>
<div class="wbody" style="--c:${hex(h.color)}">${chart(h, list, a, b)}<div class="wcur"><span style="color:${hex(h.color)}">${isMass(unit(h)) ? 'Peso atual' : 'Medida atual'}</span><b>${cur ? text(h, cur.value) : 'Sem dados'}</b>${goalLine(h, logs)}</div>
<h3>Estatísticas recentes</h3><div class="wst">${box('Últimos 7 dias', signed(h, L.weightChange(logs, L.addDays(today, -6))))}${box('Últimos 30 dias', signed(h, L.weightChange(logs, L.addDays(today, -29))))}</div>
<h3>Estatísticas de ${name}${st.mode === 'all' ? '' : `: ${title(a, b)}`}</h3><div class="wst">${box(`Média: ${name}`, val(s.avg))}${box(`Diferença: ${name}`, signed(h, s.diff))}${box(`Mínimo: ${name}`, val(s.min))}${box(`Máximo: ${name}`, val(s.max))}</div></div>`;
}
function history(h, logs) {
  const linked = new Set(logs.map(m => m.entryId));
  const items = logs.map((m, i) => ({ k: m.date + (m.time ?? ''), html: `<div class="row" tabindex="0" role="button" data-a="medit" data-id="${esc(m.id)}"><span class="t">${text(h, m.value)}<small>${dm(m.date)}${m.time ? ', ' + esc(m.time) : ''}</small></span>${i ? `<span class="mut">${signed(h, m.value - logs[i - 1].value)}</span>` : ''}${S.get(m.entryId) ? ic('note', 20) : ''}</div>` }));
  for (const e of S.all('entry')) if (e.habitId === h.id && !linked.has(e.id)) items.push({ k: e.date + e.time, html: `<div class="row" tabindex="0" role="link" data-a="go" data-to="#/entrada/${esc(e.id)}">${ic('note', 20)}<span class="t">${esc(plain(e.html).slice(0, 80))}<small>${dm(e.date)}, ${esc(e.time)}</small></span></div>` });
  return items.length ? `<div class="list wlist">${items.sort((x, y) => y.k.localeCompare(x.k)).map(x => x.html).join('')}</div>` : '<div class="empty"><b>Nenhum registro</b>Toque em Registrar para começar</div>';
}
// Cabeçalho com abas, corpo e rodapé da página do hábito.
export function view(h, today) {
  const logs = S.moodLogs(h.id).reverse(), id = esc(h.id);
  return {
    extra: `<div class="tabs" role="tablist">${[['track', 'Acompanhar'], ['hist', 'Histórico de atividades']].map(([k, t]) => `<button role="tab" data-a="wtab" data-k="${k}" aria-selected="${st.tab === k}">${t}</button>`).join('')}</div>`,
    body: st.tab === 'track' ? track(h, logs, today) : history(h, logs),
    foot: `<div class="foot"><button class="b l" data-a="log" data-id="${id}">${ic('scale', 20)}Registrar ${isMass(unit(h)) ? 'peso' : 'medida'}</button><button class="b" data-a="go" data-to="#/entrada/nova/${id}">${ic('pen', 20)}Adicionar nota</button></div>`,
  };
}
// Unidades que fazem sentido: depois de criada, uma medida não vira outra coisa.
const choices = d => (d.id ? UNITS.filter(([u]) => u === unit(d) || (isMass(u) && isMass(unit(d)))) : UNITS);
// Campos extras do formulário do hábito.
export const formFields = (d, stepper, opts) => `<div class="mid"><label class="toggle">Definir uma meta?<input type="checkbox" data-f="wgoalOn" data-r ${d.wgoalOn ? 'checked' : ''}></label><div>${d.wgoalOn ? `${stepper('wgoal', d.wgoal)}<span class="u">${unit(d)}</span>` : `<span class="mut">Por exemplo: ${withUnit(num(example(d)), unit(d))}</span>`}</div></div><label class="f">Unidade<select class="in" data-f="wunit" data-r>${opts(choices(d), unit(d))}</select></label>`;
