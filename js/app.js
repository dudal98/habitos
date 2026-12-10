import * as L from './logic.js';
import * as S from './store.js';
import * as Auth from './auth.js';
import * as Social from './social.js';
import * as F from './friends.js';
import * as W from './weight.js';
import * as Push from './push.js';
import * as Photos from './photos.js';
import * as Ics from './ics.js';
import { yearData, yearOf, inSeason } from './year.js';
import * as Story from './story.js';
import { VERSION, DATE } from './version.js';
import { NEWS } from './news.js';
import { REMINDERS } from './config.js';
import { avatar, shrinkPhoto, ic, esc, hex, num, unitOf, moodOf, clean, plain, COLORS, UNITS, MOODS, FEEL, SUGGEST } from './ui.js';

const $ = (s, r = document) => r.querySelector(s);
const app = $('#app'), dlg = $('#dlg');
const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const today = () => L.ymd(new Date());
const nowHM = () => { const d = new Date(); return `${L.pad(d.getHours())}:${L.pad(d.getMinutes())}`; };
const dm = s => { const d = L.parse(s); return `${d.getDate()} ${MESES[d.getMonth()]}`; };
const go = h => { if (location.hash === h) render(); else location.hash = h; };
const local = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const route = () => (location.hash.replace(/^#\//, '') || 'hoje').split('/');

let sel = today(), lastDay = sel, calDate = sel, rep = { mode: 'year', date: sel }, hmonth = sel;
let jf = { q: '', label: '', kind: '' }, jmax = 60, jhit = null, draft = null, draftKey = '', find = '';
let collapsed = local('habitos.fechados', {});
const habits = () => S.all('habit').filter(h => !h.archived).sort((a, b) => (a.pos ?? 1e9) - (b.pos ?? 1e9) || (a.createdAt ?? 0) - (b.createdAt ?? 0));
const toast = m => { const t = $('#toast'); t.textContent = m; t.className = 'on'; clearTimeout(toast.t); toast.t = setTimeout(() => (t.className = ''), 2600); };

/* ---------- Peças ---------- */
const btn = (a, icon, label, cls = 'sq', data = '') => `<button class="${cls}" data-a="${a}" ${data} aria-label="${label}" title="${label}">${ic(icon)}</button>`;
const back = to => btn('go', 'left', 'Voltar', 'sq', `data-to="${to}"`);
const burger = `<button class="sq burger" data-a="menu" aria-label="Menu">${ic('menu')}</button>`;
const dots = (a, data = '') => `<button class="round" data-a="${a}" ${data} aria-label="Mais opções"><i>${ic('dots', 20)}</i></button>`;
const NAV = [['hoje', 'list', 'Hoje'], ['calendario', 'cal', 'Calendário'], ['diario', 'book', 'Diário'], ['relatorios', 'chart', 'Relatórios'], ['conquistas', 'medal', 'Conquistas'], ['amigos', 'people', 'Amigos e grupos'], ['cronometro', 'timer', 'Cronômetro'], ['arquivados', 'box', 'Arquivados'], ['config', 'gear', 'Configurações']];
const news = () => Social.requests().length + Social.invites().length;
const syncText = () => S.status.msg || 'Conectado';
const myPhoto = () => Social.photo(Auth.user()?.id);
const nav = () => `<nav class="nav"><button class="who" data-a="profile">${avatar(Social.me()?.name || Auth.user().email, myPhoto(), 44)}<span>${esc(Social.me()?.name ?? 'Meu perfil')}<small>${Social.me() ? 'Meu perfil' : 'Colocar nome e foto'}</small></span></button>${NAV.map(([r, i, t]) => `<button data-a="go" data-to="#/${r}" class="${route()[0] === r ? 'on' : ''}">${ic(i)}<span>${t}${r === 'amigos' && news() ? ` <b class="dot">${news()}</b>` : ''}${r === 'config' ? `<small class="sync">${esc(syncText())}</small>` : ''}</span></button>`).join('')}</nav>`;
const page = ({ left = burger, title, right = '', extra = '', body, foot = '', cls = '', col }) =>
  `<aside class="side"><h2>Hábitos</h2>${nav()}</aside><div class="screen"><header ${col ? `class="col" style="--c:${hex(col)}"` : ''}><div class="bar"><div>${left}</div><h1>${title}</h1><div>${right}</div></div>${extra}</header><main class="${cls}"><div class="wrap">${body}</div></main>${foot}</div>`;
const opts = (list, v) => list.map(([k, t]) => `<option value="${esc(k)}" ${String(k) === String(v) ? 'selected' : ''}>${esc(t)}</option>`).join('');
const swatches = v => `<div class="f">Cor<div class="sw">${COLORS.map(c => `<button style="--c:${c}" class="${c === v ? 'on' : ''}" data-a="color" data-v="${c}" aria-label="Cor ${c}" aria-pressed="${c === v}"></button>`).join('')}</div></div>`;
const footer = (to, action, id) => `<div class="foot"><button class="b" data-a="go" data-to="${to}">${ic('left', 18)} Voltar</button><button class="b l" data-a="${action}" data-id="${esc(id)}">Salvar ${ic('check', 18)}</button></div>`;
function schedText(h) {
  if (h.sched === 'num') return `${h.num}× por semana`;
  if (h.sched === 'days') return [...h.days].sort((a, b) => a - b).map(i => DIAS[i]).join(', ');
  if (h.sched === 'mdays') { const d = [...(h.mdays ?? [])].sort((a, b) => a - b); return d.length > 1 ? `dias ${d.slice(0, -1).join(', ')} e ${d.at(-1)} do mês` : `dia ${d[0]} do mês`; }
  if (h.sched === 'gap') return `de ${h.gap} em ${h.gap} dias`;
  return '';
}
function goalText(h) {
  if (h.type === 'quit') return 'Parar';
  if (h.type === 'mood' || h.type === 'weight') return schedText(h) || 'Todo dia';
  const when = { day: 'por dia', week: 'por semana', month: 'por mês' }[h.period];
  return `${h.goal === 'neg' ? 'até ' : ''}${num(h.target)} ${unitOf(h.unit, h.target)} ${h.period === 'day' && schedText(h) ? '· ' + schedText(h) : when}`;
}
function elapsed(h) {
  const m = Math.max(0, Math.floor((Date.now() - (h.quitAt ?? Date.now())) / 60000)), d = Math.floor(m / 1440), hh = Math.floor(m % 1440 / 60);
  return d ? `${num(d)} d ${hh} h` : `${hh} h ${m % 60} min`;
}
function valueText(h, date) {
  const l = S.logsOf(h);
  if (h.type === 'quit') return elapsed(h);
  if (h.type === 'mood') return l[date] == null ? 'Como você está?' : `${num(l[date])}% (${moodOf(l[date])[2]})`;
  if (h.type === 'weight') return esc(W.daySummary(h, date));
  return `${num(L.total(h, l, date))} / ${num(h.target)} ${unitOf(h.unit, h.target)}`;
}

/* ---------- Hoje ---------- */
const RG = c => `<rect x="2" y="2" width="40" height="40" rx="9" fill="none" stroke="${c}" stroke-width="3.5" pathLength="100" stroke-dasharray="19 6" stroke-dashoffset="-3"/>`;
const ROW_ICON = { quit: 'ban', mood: 'smile', weight: 'scale', journal: 'note', count: 'plus' };
function habitRow(h) {
  const l = S.logsOf(h), done = L.isDone(h, l, sel), id = esc(h.id), name = esc(h.name);
  const counted = h.type === 'count' || h.type === 'journal';
  const p = counted ? Math.min(100, L.total(h, l, sel) / (h.target || 1) * 100) : done ? 100 : 0;
  const solid = done && h.goal !== 'neg' && h.type !== 'quit', over = h.goal === 'neg' && !done;
  const st = L.streak(h, l, today()), hot = st && L.isDone(h, l, today());
  const tick = solid ? `<button class="tick full" data-a="tick" data-id="${id}" aria-label="Concluído: ${name}">${ic('check', 26)}</button>`
    : `<button class="tick" style="--q:${p}" data-a="tick" data-id="${id}" aria-label="Registrar ${name}"><svg class="rg" viewBox="0 0 44 44">${RG('#4a4a4a')}</svg><svg class="rg pg" viewBox="0 0 44 44">${RG(over ? '#f08a8a' : hex(h.color))}</svg>${ic(ROW_ICON[h.type], 22)}</button>`;
  return `<div class="row hab ${solid ? 'done' : ''}" style="--c:${hex(h.color)};--p:${p}" tabindex="0" role="link" data-a="go" data-to="#/habito/${id}"><span class="pill">${name}</span>${h.type === 'quit' ? '' : `<span class="badge ${hot ? 'hot' : ''}" title="Sequência">${st}${ic('fire', 17)}</span>`}<span class="v ${over ? 'late' : ''}">${valueText(h, sel)}</span>${tick}</div>`;
}
const PRI = ['', '#9fa8da', '#f7c97f', '#f08a8a'];
function todoRow(t) {
  const late = !t.done && t.date < today(), id = esc(t.id);
  const when = t.date !== sel ? dm(t.date) : esc(t.time) || (sel === today() ? 'Hoje' : dm(t.date));
  return `<div class="row todo ${t.done ? 'done' : ''}" style="--c:${hex(t.color)}" tabindex="0" role="link" data-a="go" data-to="#/tarefa/${id}"><span class="ti">${ic('list', 19)}</span><span class="t">${esc(t.title)}</span><span class="meta"><span class="${late ? 'late' : ''}">${when}</span><div>${t.note ? ic('note', 15) : ''}${PRI[t.priority] ? `<span style="color:${PRI[t.priority]}">${ic('flag', 15)}</span>` : ''}</div></span><button class="tick ${t.done ? 'full' : ''}" data-a="todo" data-id="${id}" aria-pressed="${!!t.done}" aria-label="Concluir ${esc(t.title)}">${ic('check', 24)}</button></div>`;
}
const section = (key, icon, title, rows, left, total, sort) => !total ? '' :
  `${sort ? '<div class="sech">' : ''}<button class="sec" data-a="fold" data-k="${key}" aria-expanded="${!collapsed[key]}">${ic(icon, 20)}<span>${title}</span><em>${left}</em><i class="ring" style="--p:${(total - left) / total * 100}"><b>${ic(collapsed[key] ? 'right' : 'down', 18)}</b></i></button>${sort ? `${btn('order', 'sort', `Mudar a ordem: ${title}`, 'sq bare', `data-k="${key}"`)}</div>` : ''}${collapsed[key] ? '' : `<div class="list">${rows}</div>`}`;
function teamRow(t) {
  const v = L.teamView(t, sel, Social.me()?.id), id = esc(t.id), name = esc(t.name), shown = t.mode === 'sum' ? v.total : v.mine, p = Math.min(100, shown / t.target * 100);
  const tick = v.done ? `<button class="tick full" data-a="gtick" data-id="${id}" aria-label="Meta cumprida: ${name}">${ic('check', 26)}</button>`
    : `<button class="tick" style="--q:${p}" data-a="gtick" data-id="${id}" aria-label="Registrar ${name}"><svg class="rg" viewBox="0 0 44 44">${RG('#4a4a4a')}</svg><svg class="rg pg" viewBox="0 0 44 44">${RG(hex(t.color))}</svg>${ic('plus', 22)}</button>`;
  return `<div class="row hab ${v.done ? 'done' : ''}" style="--c:${hex(t.color)};--p:${p}" tabindex="0" role="link" data-a="go" data-to="#/grupo/${id}"><span class="pill">${name}</span><span class="badge" title="Membros">${v.rows.length}${ic('people', 16)}</span><span class="v">${num(shown)} / ${num(t.target)} ${esc(unitOf(t.unit, Number(t.target)))}</span>${tick}</div>`;
}
const GROUPS = [['day', 'Hábitos diários', h => h.type !== 'quit' && L.periodOf(h) === 'day'], ['week', 'Hábitos semanais', h => L.periodOf(h) === 'week'], ['month', 'Hábitos mensais', h => L.periodOf(h) === 'month'], ['quit', 'Parando', h => h.type === 'quit']];
function vToday() {
  const td = today(), ws = L.weekStart(sel);
  const todos = S.all('todo').filter(t => (t.done ? (t.doneAt || t.date) === sel : t.date === sel || (sel === td && t.date < td)))
    .sort((a, b) => !!a.done - !!b.done || (a.date + (a.time || '99')).localeCompare(b.date + (b.time || '99')));
  const due = habits().filter(h => L.isDue(h, sel));
  // Em dias passados, dá para registrar também os hábitos criados depois.
  const later = sel < td ? habits().filter(h => h.type !== 'quit' && h.start > sel && L.isDue({ ...h, start: sel }, sel)) : [];
  const teams = sel >= L.addDays(td, -30) ? Social.teams().filter(t => L.teamActive(t, sel)) : [];
  const alert = news() ? `<button class="alert" data-a="go" data-to="#/amigos">${ic('people', 20)}<span>${news() === 1 ? '1 convite esperando' : news() + ' convites esperando'}</span>${ic('right', 18)}</button>` : '';
  const teamSec = section('team', 'people', 'Metas do grupo', teams.map(teamRow).join(''), teams.filter(t => !L.teamView(t, sel, Social.me()?.id).done).length, teams.length);
  const rest = L.isOff(sel) ? `<div class="alert off">${ic('rest', 20)}<span>Dia de folga. Nada conta contra sua sequência.</span><button data-a="unrest">Remover</button></div>` : '';
  const ch = Social.cheers(), cheer = ch.length ? `<button class="alert" data-a="cheers">${ic('smile', 20)}<span>${[...new Set(ch.map(c => c.emoji))].map(esc).join(' ')} ${ch.length === 1 ? (ch[0].msg ? `${esc(ch[0].name)}: ${esc(ch[0].msg)}` : `${esc(ch[0].name)} reagiu a você`) : `${ch.length} reações para você`}</span>${ic('right', 18)}</button>` : '';
  const recap = sel === td && L.dow(td) < 2 && local('habitos.semana', '') !== lastWeek() && weekData(lastWeek()).rate != null ? `<button class="alert" data-a="go" data-to="#/semana">${ic('week', 20)}<span>O resumo da sua semana está pronto</span>${ic('right', 18)}</button>` : '';
  const yr = yearOf(td), wrapped = sel === td && inSeason(td) && local('habitos.ano', 0) !== yr && !yearInfo(yr).empty ? yearAlert(yr, `Sua retrospectiva de ${yr} está pronta`) : '';
  const body = alert + cheer + wrapped + recap + rest + section('todo', 'list', 'Lista de tarefas', todos.map(todoRow).join(''), todos.filter(t => !t.done).length, todos.length) +
    GROUPS.map(([k, t, f]) => { const g = due.filter(f); return section(k, k === 'quit' ? 'ban' : 'rows', t, g.map(habitRow).join(''), g.filter(h => !L.isDone(h, S.logsOf(h), sel)).length, g.length, habits().filter(f).length > 1); }).join('') + teamSec + section('later', 'rows', 'Hábitos que começaram depois', later.map(habitRow).join(''), later.length, later.length);
  return page({
    left: burger + btn('go', 'chart', 'Relatórios', 'sq bare', 'data-to="#/relatorios"'),
    title: `<button data-a="totoday" title="Voltar para hoje">${sel === td ? 'Hoje' : dm(sel)}</button>`,
    right: btn('week', 'left', 'Semana anterior', 'sq bare hov', 'data-n="-7"') + btn('week', 'right', 'Próxima semana', 'sq bare hov', 'data-n="7"') + btn('go', 'timer', 'Cronômetro', 'sq bare', 'data-to="#/cronometro"'),
    extra: `<div class="strip" id="strip">${L.range(ws, L.addDays(ws, 6)).map(d => `<button data-a="day" data-d="${d}" class="${d === td ? 'today' : ''} ${d === sel ? 'on' : ''} ${L.isOff(d) ? 'rest' : ''}" aria-label="${dm(d)}${L.isOff(d) ? ', folga' : ''}" aria-pressed="${d === sel}"><small>${DIAS[L.dow(d)]}</small>${+d.slice(8)}</button>`).join('')}</div>`,
    cls: 'fab-room', body: body || '<div class="empty"><b>Nenhuma tarefa ou hábito</b>Toque no botão + para adicionar</div>',
    foot: `<button class="fab" data-a="add" aria-label="Adicionar">${ic('plus', 30)}</button>`,
  });
}

/* ---------- Novo / editar hábito ---------- */
function vNew() {
  const q = find.toLowerCase();
  const groups = SUGGEST.map((g, gi) => {
    const rows = Object.entries(g.rows).map(([t, list], ri) => [t, list.map((s, i) => [s, i]).filter(([s]) => s.name.toLowerCase().includes(q)), ri]).filter(r => r[1].length);
    if (!rows.length) return '';
    return `<section class="grp"><button class="gh" data-a="custom" data-t="${g.type}"><span>${ic(g.icon)}${g.title}</span><span>${g.text}</span></button>${rows.map(([t, list, ri]) => `<div class="chips">${t ? `<span>${t}:</span>` : ''}${list.map(([s, i]) => `<button class="chip" style="--c:${s.color}" data-a="suggest" data-g="${gi}" data-r="${ri}" data-i="${i}">${s.name}</button>`).join('')}</div>`).join('')}</section>`;
  }).join('');
  return page({
    left: back('#/hoje'), title: 'Novo hábito<small>Sugestões…</small>',
    body: `<div class="pad"><input class="in wide" type="search" id="find" placeholder="Buscar hábitos" aria-label="Buscar hábitos" value="${esc(find)}"></div>${groups}`,
    foot: `<div class="foot"><button class="b l" data-a="custom" data-t="count">Hábito personalizado ${ic('right', 18)}</button></div>`,
  });
}
const newHabit = (type, s = {}) => ({ name: '', color: '#9fa8da', type, goal: 'pos', target: 1, unit: 'vez', period: 'day', sched: 'every', days: [1, 2, 3, 4, 5], mdays: [+today().slice(8)], num: 3, gap: 15, since: today(), start: today(), time: '', dur: 30, quitAt: Date.now(), ...s });
const stepper = (f, v, min = 0) => `<div class="step"><button data-a="step" data-n="-1" aria-label="Diminuir">${ic('down', 20)}</button><input type="number" inputmode="decimal" step="any" min="${min}" data-f="${f}" value="${esc(v)}" aria-label="Quantidade"><button data-a="step" data-n="1" aria-label="Aumentar">${ic('up', 20)}</button></div>`;
const dtLocal = ms => { const d = new Date(ms); return `${L.ymd(d)}T${L.pad(d.getHours())}:${L.pad(d.getMinutes())}`; };
const SCHED = [['every', 'Todos os dias da semana'], ['days', 'Dias específicos da semana'], ['num', 'Quantidade de dias por semana'], ['mdays', 'Dias fixos do mês'], ['gap', 'De 15 em 15 dias (ou outro intervalo)']];
// Próximas datas de um hábito com intervalo, para conferir no formulário.
function gapText(h) {
  const gap = Math.round(Number(h.gap));
  if (!(gap >= 2 && gap <= 365) || !h.since) return 'Escolha um intervalo de 2 a 365 dias e a data de início.';
  const first = Ics.firstDate({ gap, since: h.since }, h.since > today() ? h.since : today());
  return `Próximas datas: ${[0, 1, 2].map(i => dm(L.addDays(first, i * gap))).join(', ')}.`;
}
function vForm(id) {
  const key = 'h' + (id ?? '');
  if (draftKey !== key) {
    const h = id ? S.get(id) : newHabit('count');
    if (!h) return null;
    draft = { ...newHabit(h.type), ...h }; draftKey = key;
    if (h.type === 'weight') { draft.g = W.goalInputs(h); draft.goalsOn = Object.keys(draft.g).length > 0; }
  }
  const d = draft, isCount = d.type === 'count', to = id ? `#/habito/${esc(id)}` : '#/novo';
  let body = `<label class="f">Nome<input class="in" data-f="name" maxlength="60" value="${esc(d.name)}" placeholder="Ex.: Ler"></label>${swatches(d.color)}
<label class="f">Tipo<select class="in" data-f="type" data-r ${id ? 'disabled' : ''}>${opts(SUGGEST.map(g => [g.type, g.title]), d.type)}</select></label>`;
  if (isCount) body += `<label class="f">Tipo de meta<select class="in" data-f="goal" data-r>${opts([['pos', '👍 Positiva'], ['neg', '👎 Negativa']], d.goal)}</select></label>
<div class="mid">${d.goal === 'neg' ? 'No máximo' : 'Pelo menos'}<div>${stepper('target', d.target)}<select class="in" data-f="unit" aria-label="Unidade">${opts(UNITS.map(u => [u, unitOf(u, 2)]), d.unit)}</select></div>por<div><select class="in" data-f="period" data-r aria-label="Período">${opts([['day', 'Dia'], ['week', 'Semana'], ['month', 'Mês']], d.period)}</select></div></div>`;
  if (d.type === 'journal') body += `<div class="mid">Pelo menos<div>${stepper('target', d.target)}</div>vezes por dia</div>`;
  if (d.type !== 'quit' && (!isCount || d.period === 'day')) body += `<div class="freq">${SCHED.map(([k, t]) => `<label class="radio"><input type="radio" name="sched" data-f="sched" data-r value="${k}" ${d.sched === k ? 'checked' : ''}>${t}</label>`).join('')}
${d.sched === 'days' ? `<div class="days">${DIAS.map((x, i) => `<button class="${d.days.includes(i) ? 'on' : ''}" aria-pressed="${d.days.includes(i)}" data-a="dow" data-i="${i}">${x}</button>`).join('')}</div>` : ''}${d.sched === 'num' ? `<div class="mid">${stepper('num', d.num, 1)}</div>` : ''}${d.sched === 'mdays' ? `<div class="days mdays">${L.range('2026-01-01', '2026-01-31').map((x, i) => `<button class="${d.mdays.includes(i + 1) ? 'on' : ''}" aria-pressed="${d.mdays.includes(i + 1)}" data-a="mday" data-i="${i + 1}">${i + 1}</button>`).join('')}</div><p class="hint">Nos meses mais curtos, os dias 29, 30 e 31 valem no último dia.</p>` : ''}${d.sched === 'gap' ? `<div class="mid">A cada<div>${stepper('gap', d.gap, 2)}</div>dias, contando a partir de<div><input class="in" type="date" data-f="since" aria-label="Contar a partir de" value="${esc(d.since)}"></div><span id="gaphint" style="text-align:center">${gapText(d)}</span></div>` : ''}</div>`;
  if (d.type === 'weight') body += W.formFields(d, opts);
  if (d.type === 'quit') body += `<label class="f">Parei em<input class="in" type="datetime-local" data-f="quit" value="${dtLocal(d.quitAt)}" style="width:230px"></label>`;
  else if (d.type !== 'journal' && d.type !== 'weight') body += `<label class="f">Começa em<input class="in" type="date" data-f="start" value="${esc(d.start)}"></label><label class="f">Horário no calendário<input class="in" type="time" data-f="time" value="${esc(d.time)}"></label><label class="f">Duração (minutos)<input class="in" type="number" min="5" data-f="dur" value="${esc(d.dur)}"></label>`;
  if (REMINDERS && d.type !== 'quit') body += `<label class="f">Lembrete<input class="in" type="time" data-f="remind" value="${esc(d.remind ?? '')}"></label><p class="hint">${Push.isOn() ? 'Você recebe uma notificação nesse horário, se ainda não tiver registrado.' : 'Para receber a notificação, ligue os lembretes em Configurações.'}</p>`;
  return page({ col: d.color, left: back(to), title: `<small>${id ? 'Editar hábito' : 'Novo hábito'}</small><span id="hname">${esc(d.name) || 'Personalizado'}</span>`, body, foot: footer(to, 'savehabit', id ?? '') });
}

/* ---------- Detalhe do hábito ---------- */
function cellHtml(h, l, d, big, pick) {
  const v = L.cell(h, l, d, today()), part = v > 0 && v < 1;
  const cls = [L.isOff(d) && !(v > 0) ? 'rest' : '', v == null ? '' : v > 0 ? 'hit' : 'miss', pick && d === sel ? 'sel' : ''].join(' ');
  return `<u class="${cls}" ${pick && d <= today() ? `data-a="pick" data-d="${d}"` : ''} ${part ? `style="background:color-mix(in srgb,var(--c) ${Math.round(30 + v * 50)}%,#2b2b2b)"` : ''} title="${dm(d)}">${big ? +d.slice(8) : ''}</u>`;
}
const monthGrid = (h, l, date, pick) => `<div class="hw">${DIAS.map(x => `<span>${x}</span>`).join('')}${'<span></span>'.repeat(L.dow(L.monthStart(date)))}${L.range(L.monthStart(date), L.monthEnd(date)).map(d => cellHtml(h, l, d, true, pick)).join('')}</div>`;
const moodRow = m => `<div class="row" tabindex="0" role="button" data-a="medit" data-id="${esc(m.id)}"><span class="em">${moodOf(m.value)[1]}</span><span class="t">${moodOf(m.value)[2]} · ${num(m.value)}%<small>${dm(m.date)}${m.time ? ', ' + esc(m.time) : ''}${m.tags?.length ? ' · ' + esc(m.tags.join(', ')) : ''}</small></span>${S.get(m.entryId) ? ic('note', 20) : ''}</div>`;
function moodHistory(h) {
  const logs = S.moodLogs(h.id), month = logs.filter(m => m.date.slice(0, 7) === hmonth.slice(0, 7));
  const dist = [...MOODS].reverse().map(([n, e, t]) => { const k = month.filter(m => moodOf(m.value)[0] === n).length; return `<div><span>${e} ${t}</span><span>${k} (${month.length ? Math.round(k / month.length * 100) : 0}%)</span></div>`; }).join('');
  return `<div class="dist">${dist}</div>${moodLinks(h)}${logs.length ? `<div class="sec">${ic('rows', 20)}<span>Últimos registros</span></div><div class="list">${logs.slice(0, 20).map(moodRow).join('')}</div>` : ''}`;
}
/* ---------- Conquistas ---------- */
const MEDAL = ['🥉', '🥈', '🥇', '🏆'], MNAME = ['a medalha de bronze', 'a medalha de prata', 'a medalha de ouro', 'o troféu'];
const runText = (n, m) => `${num(n)} ${m.unit[n === 1 ? 0 : 1]}`;
const medalRow = m => `<div class="medals">${m.tiers.map((t, i) => `<span class="${i < m.won ? 'won' : ''}" title="${runText(t, m)} em sequência"><b>${MEDAL[i]}</b>${num(t)}</span>`).join('')}</div>`;
const nextMedal = m => (m.won < m.tiers.length ? `Próxima medalha com ${runText(m.tiers[m.won], m)} em sequência` : 'Você ganhou todas as medalhas');
function vMedals() {
  const rows = habits().map(h => [h, L.medals(h, S.logsOf(h), today())]), won = rows.reduce((n, [, m]) => n + m.won, 0);
  return page({ title: 'Conquistas', body: rows.length ? `<div class="big"><b>${num(won)}</b><span>${won === 1 ? 'medalha conquistada' : 'medalhas conquistadas'}</span></div>${rows.sort((a, b) => b[1].won - a[1].won || b[1].best - a[1].best).map(([h, m]) => `<div class="card team" tabindex="0" role="link" data-a="go" data-to="#/habito/${esc(h.id)}" style="--c:${hex(h.color)}"><div class="tt"><span class="pill">${esc(h.name)}</span><span>recorde: ${runText(m.best, m)}</span></div>${medalRow(m)}<p>${nextMedal(m)}</p></div>`).join('')}` : '<div class="empty"><b>Nenhum hábito ainda</b>Crie um hábito para ganhar medalhas</div>' });
}
// Os amigos veem só a quantidade. Espera a sincronização, para um aparelho novo não mandar zero.
let sharing = false;
async function shareMedals() {
  const me = Social.me();
  if (sharing || me?.medals == null || S.status.state !== 'ok') return;
  const n = habits().reduce((t, h) => t + L.medals(h, S.logsOf(h), today()).won, 0);
  if (n === me.medals) return;
  sharing = true;
  try { await Social.act('set_medals', { p_medals: n }); } catch { /* tenta na próxima */ } finally { sharing = false; }
}
// Comemora medalhas ganhas agora, neste aparelho.
function checkMedals(local) {
  const key = 'habitos.medalhas.' + Auth.user().id, old = JSON.parse(localStorage.getItem(key) ?? 'null'), cur = {};
  let hit = null;
  for (const h of habits()) { const m = L.medals(h, S.logsOf(h), today()); cur[h.id] = Math.max(m.won, old?.[h.id] ?? 0); if (local && old && m.won > (old[h.id] ?? m.won)) hit = [h, m]; }
  save(key, cur);
  shareMedals();
  if (hit) { const [h, m] = hit; sheet(`<div class="win">${MEDAL[m.won - 1]}</div><h2>Você ganhou ${MNAME[m.won - 1]}!</h2><p><b>${esc(h.name)}</b>: ${runText(m.tiers[m.won - 1], m)} em sequência</p><button class="b l" data-a="close">Continuar</button>`); }
}
// Compara o humor nos dias com e sem cada coisa.
function moodLinks(h) {
  const moods = S.logsOf(h), logs = S.moodLogs(h.id), out = [];
  for (const x of habits()) {
    if (!['count', 'journal'].includes(x.type)) continue;
    const l = S.logsOf(x), days = Object.keys(moods).filter(d => (d < today() || l[d] > 0) && d >= x.start && (l[d] > 0 || L.isDue(x, d)));
    out.push([`Dias com <b>${esc(x.name)}</b>`, L.contrast(days.map(d => [moods[d], l[d] > 0])), x.color]);
  }
  for (const t of FEEL) out.push([`Quando marca <b>${t}</b>`, L.contrast(logs.filter(m => m.tags).map(m => [Number(m.value), m.tags.includes(t)])), h.color]);
  const list = out.filter(x => x[1] && Math.abs(x[1].diff) >= 3).sort((a, b) => Math.abs(b[1].diff) - Math.abs(a[1].diff)).slice(0, 8);
  return `<div class="sec">${ic('chart', 20)}<span>O que mexe com seu humor</span></div>${list.length ? `<div class="list">${list.map(([t, c]) => `<div class="row plain"><span class="t">${t}<small>média ${Math.round(c.yes)}% · sem isso, ${Math.round(c.no)}%</small></span><span class="v ${c.diff > 0 ? 'good' : 'late'}">${c.diff > 0 ? '+' : '−'}${Math.abs(Math.round(c.diff))} pontos</span></div>`).join('')}</div><p class="hint">É uma comparação dos seus registros. Não prova que uma coisa causa a outra.</p>` : `<p class="hint">${Object.keys(moods).length < 6 ? 'Continue registrando seu humor' : 'Ainda não apareceu nenhuma diferença clara'}. A comparação precisa de pelo menos 3 registros com e 3 sem cada hábito ou sentimento.</p>`}`;
}
const pct = r => (r == null ? '–' : Math.round(r * 100) + '%');
function vHabit(id) {
  const h = S.get(id);
  if (!h) return null;
  if (h.type === 'weight') return page({ col: h.color, left: back('#/hoje'), title: `${esc(h.name)}<small>${goalText(h)}</small>`, right: dots('hmenu', `data-id="${esc(id)}"`), ...W.view(h, today()) });
  const l = S.logsOf(h), td = today(), ds = Object.keys(l).sort(), hist = ds.slice(-12).reverse();
  let stats;
  if (h.type === 'quit') stats = [[elapsed(h), 'sem recaída'], [ds.length, 'recaídas'], [pct(L.rate(h, l, h.start, td, td)), 'dias sem recaída']];
  else stats = [[L.streak(h, l, td), 'sequência'], [pct(L.rate(h, l, L.addDays(td, -29), td, td)), 'últimos 30 dias'], [pct(L.rate(h, l, h.start, td, td)), 'desde o início']];
  const show = d => (h.type === 'quit' ? 'Recaída' : `${num(l[d])} ${unitOf(h.unit, l[d])}`);
  return page({
    col: h.color, left: back('#/hoje'), title: `${esc(h.name)}<small>${goalText(h)}</small>`, right: dots('hmenu', `data-id="${esc(id)}"`),
    body: `<div class="stats">${stats.map(([a, b]) => `<div><b>${a}</b>${b}</div>`).join('')}</div>${medalRow(L.medals(h, l, td))}
<div style="--c:${hex(h.color)}"><div class="seg">${btn('hm', 'left', 'Mês anterior', '', 'data-n="-1"')}<span>${MESES[+hmonth.slice(5, 7) - 1]} ${hmonth.slice(0, 4)}</span>${btn('hm', 'right', 'Próximo mês', '', 'data-n="1"')}</div>${monthGrid(h, l, hmonth, h.type !== 'quit')}</div>
${h.type === 'quit' ? '' : `<p class="hint">Dia escolhido: <b>${sel === td ? 'hoje' : dm(sel)}</b>. Toque em outro dia para mudar.</p>`}
${h.type === 'mood' ? moodHistory(h) : hist.length ? `<div class="sec">${ic('rows', 20)}<span>Últimos registros</span></div><div class="list">${hist.map(d => `<div class="row"><span class="t">${dm(d)}</span><span>${show(d)}</span></div>`).join('')}</div>` : ''}`,
    foot: `<div class="foot"><button class="b l" data-a="${h.type === 'quit' ? 'relapse' : 'log'}" data-id="${esc(id)}">${h.type === 'quit' ? 'Registrar recaída' : h.type === 'journal' ? 'Escrever no diário' : 'Registrar'}</button></div>`,
  });
}

/* ---------- Tarefa ---------- */
function vTodo(id) {
  const isNew = id === 'nova';
  if (draftKey !== 't' + id) {
    const t = isNew ? { title: '', date: sel, time: '', priority: 0, color: '#9fa8da', note: '' } : S.get(id);
    if (!t) return null;
    draft = { ...t }; draftKey = 't' + id;
  }
  const d = draft;
  return page({
    col: d.color, left: back('#/hoje'), title: isNew ? 'Nova tarefa' : 'Editar tarefa', right: isNew ? '' : dots('tmenu', `data-id="${esc(id)}"`),
    body: `<label class="f">Tarefa<input class="in wide" data-f="title" maxlength="140" value="${esc(d.title)}" placeholder="O que precisa fazer?"></label>
<label class="f">Data<input class="in" type="date" data-f="date" value="${esc(d.date)}"></label><label class="f">Horário<input class="in" type="time" data-f="time" value="${esc(d.time)}"></label>
<label class="f">Prioridade<select class="in" data-f="priority">${opts([[0, 'Nenhuma'], [1, 'Baixa'], [2, 'Média'], [3, 'Alta']], d.priority)}</select></label>${swatches(d.color)}
<label class="f">Nota<textarea class="in" data-f="note">${esc(d.note)}</textarea></label>`,
    foot: footer('#/hoje', 'savetodo', id),
  });
}

/* ---------- Diário ---------- */
const labels = () => habits().map(h => [h.id, h.name]);
function entryCards() {
  const q = jf.q.toLowerCase();
  const list = [];
  if (jf.kind !== 'log') for (const e of S.all('entry')) if ((!jf.label || e.habitId === jf.label) && (!['with', 'no'].includes(jf.kind) || (jf.kind === 'with') === !!S.get(e.habitId)) && (!q || plain(e.html).toLowerCase().includes(q))) list.push({ k: e.date + (e.time ?? ''), e });
  if (!jf.kind || jf.kind === 'log') for (const l of S.all('log')) {
    const h = S.get(l.habitId);
    if (!h || (jf.label && h.id !== jf.label) || (q && !h.name.toLowerCase().includes(q))) continue;
    if (h.type === 'mood' || h.type === 'weight') list.push({ k: l.date + (l.time ?? ''), l, h, t: l.time ?? '', v: h.type === 'mood' ? `${moodOf(l.value)[1]} ${num(l.value)}%` : esc(W.summary(h, l)) });
    else L.hitsOf(l).forEach((x, i) => list.push({ k: l.date + x.t, l, h, i, t: x.t, v: h.type === 'quit' ? 'Recaída' : `${num(x.v)} ${esc(unitOf(h.unit, x.v))}` }));
  }
  list.sort((a, b) => b.k.localeCompare(a.k) || (b.i ?? 0) - (a.i ?? 0));
  const more = list.length > jmax ? '<button class="b jmore" data-a="jmore">Mostrar mais</button>' : '';
  return list.slice(0, jmax).map(({ e, l, h: lh, i, t, v }) => {
    if (l) return `<div class="card jlog"><div class="cf"><span>${dm(l.date)}${t ? ', ' + esc(t) : ''}</span><span class="lab" style="--c:${hex(lh.color)}"><span>${esc(lh.name)}</span><span>${v}</span></span><button data-a="${i == null ? 'medit' : 'jhit'}" data-id="${esc(l.id)}" data-i="${i ?? ''}" aria-label="Opções do registro de ${esc(lh.name)}">${ic('dots', 18)}</button></div></div>`;
    const h = S.get(e.habitId), id = esc(e.id);
    return `<article class="card" tabindex="0" data-a="go" data-to="#/entrada/${id}"><div class="txt">${clean(e.html)}</div><div class="cf"><span>${dm(e.date)}, ${esc(e.time)}</span>${h ? `<span class="lab" style="--c:${hex(h.color)}"><span>${esc(h.name)}</span>${h.type === 'quit' || (h.type !== 'count' && h.type !== 'journal' && S.logsOf(h)[e.date] == null) ? '' : `<span>${valueText(h, e.date)}</span>`}</span>` : ''}<button data-a="emenu" data-id="${id}" aria-label="Opções da entrada">${ic('dots', 18)}</button></div></article>`;
  }).join('') + more || '<div class="empty"><b>Nada por aqui</b>Seus registros aparecem aqui. Toque no botão + para escrever</div>';
}
const vJournal = () => page({
  title: 'Diário', cls: 'fab-room', body: `<div id="entries">${entryCards()}</div>`,
  extra: `<div class="tools"><input class="in" type="search" id="jq" placeholder="Buscar" aria-label="Buscar no diário" value="${esc(jf.q)}"><select class="in" data-j="label" aria-label="Filtrar por hábito">${opts([['', 'Hábitos'], ...labels()], jf.label)}</select><select class="in" data-j="kind" aria-label="Filtrar entradas">${opts([['', 'Tudo'], ['log', 'Só registros'], ['note', 'Só notas'], ['with', 'Notas com hábito'], ['no', 'Notas sem hábito']], jf.kind)}</select></div>`,
  foot: `<button class="fab" data-a="go" data-to="#/entrada/nova" aria-label="Nova entrada">${ic('plus', 30)}</button>`,
});
const FORMATS = [['bold', '<b>N</b>', 'Negrito'], ['italic', '<i>I</i>', 'Itálico'], ['underline', '<u>S</u>', 'Sublinhado'], ['strikeThrough', '<s>R</s>', 'Riscado'], ['insertUnorderedList', ic('bullets', 20), 'Lista'], ['check', ic('checkbox', 20), 'Caixa de seleção'],
  ...[['#f2f2f2', 'branco'], ['#ef4a68', 'vermelho'], ['#4a9bf0', 'azul'], ['#b36be0', 'roxo'], ['#f7c97f', 'amarelo'], ['#7fcf8f', 'verde']].map(([c, n]) => ['foreColor', `<span style="color:${c};font-weight:700">A</span>`, 'Texto ' + n, c])];
function vEntry(id, hid) {
  const key = 'e' + id + (hid ?? ''), isNew = id === 'nova';
  if (draftKey !== key) {
    const e = isNew ? { html: '', date: sel > today() ? today() : sel, time: nowHM(), habitId: hid ?? '' } : S.get(id);
    if (!e) return null;
    draft = { ...e }; draftKey = key;
  }
  return page({
    left: back('#/diario'), title: isNew ? 'Nova entrada' : 'Entrada', right: isNew ? '' : dots('emenu', `data-id="${esc(id)}"`),
    body: `<div class="tb" role="toolbar" aria-label="Formatação">${FORMATS.map(([c, t, n, v]) => `<button data-fmt="${c}" data-v="${v ?? ''}" aria-label="${n}" title="${n}">${t}</button>`).join('')}</div><div class="ed" id="ed" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Texto da entrada">${clean(draft.html)}</div>
<label class="f">Hábito<select class="in" data-f="habitId">${opts([['', 'Nenhum'], ...labels()], draft.habitId)}</select></label><label class="f">Data<input class="in" type="date" data-f="date" value="${esc(draft.date)}"></label><label class="f">Hora<input class="in" type="time" data-f="time" value="${esc(draft.time)}"></label>`,
    foot: footer('#/diario', 'saveentry', id),
  });
}

/* ---------- Calendário ---------- */
const mins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
// Eventos que se cruzam dividem a largura da coluna.
function layout(list) {
  let cl = [], end = -1;
  const flush = () => {
    const lanes = [];
    for (const e of cl) { let k = lanes.findIndex(x => x <= e.a); if (k < 0) k = lanes.length; lanes[k] = e.a + e.len; e.k = k; }
    for (const e of cl) e.w = 1 / lanes.length;
    cl = [];
  };
  for (const e of list) { if (e.a >= end) { flush(); end = -1; } cl.push(e); end = Math.max(end, e.a + e.len); }
  flush();
  return list;
}
function vCal() {
  const ws = L.weekStart(calDate), td = today(), week = L.range(ws, L.addDays(ws, 6)), hasToday = week.includes(td);
  const X = f => `calc(52px + (100% - 52px)*${f})`, WD = f => `calc((100% - 52px)*${f} - 2px)`;
  // Medidas e humor aparecem no dia e na hora em que foram registrados.
  const own = new Map(habits().filter(h => h.type === 'weight' || h.type === 'mood').map(h => [h.id, h]));
  const logs = S.all('log').filter(l => own.has(l.habitId) && l.date >= ws && l.date <= week[6]);
  const logText = l => { const h = own.get(l.habitId); return h.type === 'mood' ? `${moodOf(l.value)[1]} ${num(l.value)}%` : esc(W.summary(h, l)); };
  const seen = new Set(logs.map(l => l.habitId + l.date)), loose = logs.filter(l => !l.time);
  const ev = week.map((d, i) => layout([
    ...logs.filter(l => l.date === d && l.time).map(l => { const h = own.get(l.habitId); return { t: h.name, v: logText(l), c: h.color, a: Math.min(1410, mins(l.time)), len: 30, log: l.id }; }),
    ...habits().filter(h => h.time && !seen.has(h.id + d) && h.type !== 'quit' && L.isDue(h, d)).map(h => ({ t: h.name, c: h.color, a: mins(h.time), len: Math.max(20, h.dur || 30), to: '#/habito/' + h.id })),
    ...S.all('todo').filter(t => t.date === d && t.time).map(t => ({ t: (t.done ? '✓ ' : '') + t.title, c: t.color, a: mins(t.time), len: 30, to: '#/tarefa/' + t.id })),
  ].sort((x, y) => x.a - y.a)).map(e => `<button class="ev ${e.log ? 'log' : ''}" ${e.log ? `data-a="medit" data-id="${esc(e.log)}" title="${esc(e.t)} ${e.v}"` : `data-a="go" data-to="${esc(e.to)}"`} style="--c:${hex(e.c)};top:${e.a}px;height:${Math.min(e.len, 1440 - e.a) - 2}px;left:${X((i + e.k * e.w) / 7)};width:${WD(e.w / 7)}"><b>${esc(e.t)}</b>${e.log ? `<span>${e.v}</span>` : ''}${e.len >= 45 && e.w === 1 ? `<span>${L.pad(Math.floor(e.a / 60))}:${L.pad(e.a % 60)}</span>` : ''}</button>`).join('')).join('');
  return page({
    title: 'Calendário', right: btn('add', 'plus', 'Adicionar', 'sq bare'),
    extra: `<div class="seg"><span>${MESES[+ws.slice(5, 7) - 1]} ${ws.slice(0, 4)}</span>${btn('cal', 'left', 'Semana anterior', '', 'data-n="-7"')}<button data-a="cal" data-n="0" class="${hasToday ? 'on' : ''}">Hoje</button>${btn('cal', 'right', 'Próxima semana', '', 'data-n="7"')}</div><div class="ch"><span></span>${week.map(d => `<button data-a="calday" data-d="${d}" class="${d === td ? 'on' : ''}">${DIAS[L.dow(d)]}<b>${+d.slice(8)}</b></button>`).join('')}</div>${loose.length ? `<div class="ch loose"><span></span>${week.map(d => `<div>${loose.filter(l => l.date === d).map(l => `<button class="ev log" style="--c:${hex(own.get(l.habitId).color)}" data-a="medit" data-id="${esc(l.id)}" title="${esc(own.get(l.habitId).name)} ${logText(l)}"><b>${esc(own.get(l.habitId).name)}</b><span>${logText(l)}</span></button>`).join('')}</div>`).join('')}</div>` : ''}`,
    body: `${ev || loose.length ? '' : '<p class="hint">Medidas e humor aparecem aqui quando você registra. Hábitos e tarefas, quando têm horário.</p>'}<div class="grid">${[...Array(24).keys()].map(h => `<div class="hr" style="top:${h * 60}px"><span>${L.pad(h)}:00</span></div>`).join('')}${week.map((_, i) => `<div class="vl" style="left:${X(i / 7)}"></div>`).join('')}${ev}${hasToday ? `<div class="nowl" style="top:${mins(nowHM())}px;left:${X(L.dow(td) / 7)};width:${WD(1 / 7)}"></div>` : ''}</div>`,
  });
}

/* ---------- Relatórios ---------- */
const yearAlert = (y, text) => `<button class="alert" data-a="go" data-to="#/ano/${y}">${ic('year', 20)}<span>${text}</span>${ic('right', 18)}</button>`;
function vRep() {
  const { mode, date } = rep, y = date.slice(0, 4), td = today();
  const [a, b] = mode === 'week' ? [L.weekStart(date), L.addDays(L.weekStart(date), 6)] : mode === 'month' ? [L.monthStart(date), L.monthEnd(date)] : [y + '-01-01', y + '-12-31'];
  const lab = mode === 'week' ? `${dm(a)} – ${dm(b)}` : mode === 'month' ? `${MESES[+a.slice(5, 7) - 1]} ${y}` : y;
  const days = L.range(a, b);
  const rows = habits().map(h => {
    const l = S.logsOf(h), r = L.rate(h, l, a, b, td);
    const g = mode === 'week' ? `<div class="hw">${days.map(d => cellHtml(h, l, d, true)).join('')}</div>` : mode === 'month' ? monthGrid(h, l, date) : `<div class="hm">${'<u class="gap"></u>'.repeat(L.dow(a))}${days.map(d => cellHtml(h, l, d)).join('')}</div>`;
    return [r ?? -1, `<div class="rep" style="--c:${hex(h.color)}" tabindex="0" role="link" data-a="go" data-to="#/habito/${esc(h.id)}"><div><i>${ic('check', 13)}</i><span>${esc(h.name)} – ${goalText(h)}</span><em>${pct(r)}</em></div>${g}</div>`];
  }).sort((x, z) => z[0] - x[0]).map(x => x[1]).join('');
  return page({
    left: btn('go', 'x', 'Fechar', 'sq bare', 'data-to="#/hoje"'), title: 'Relatórios', right: btn('go', 'week', 'Resumo da semana', 'sq bare', 'data-to="#/semana"'),
    extra: `<div class="seg w">${[['week', 'Semana'], ['month', 'Mês'], ['year', 'Ano']].map(([k, t]) => `<button data-a="rmode" data-m="${k}" class="${mode === k ? 'on' : ''}" aria-pressed="${mode === k}">${ic(k, 20)}${t}</button>`).join('')}</div><div class="seg"><span>${lab}</span>${btn('rnav', 'left', 'Anterior', '', 'data-n="-1"')}<button data-a="rnav" data-n="0" class="${td >= a && td <= b ? 'on' : ''}">Hoje</button>${btn('rnav', 'right', 'Próximo', '', 'data-n="1"')}</div>`,
    body: rows ? (mode === 'year' ? yearAlert(y, `Sua retrospectiva de ${y}`) : '') + rows : '<div class="empty"><b>Nenhum hábito ainda</b>Crie um hábito para ver o relatório</div>',
  });
}

/* ---------- Resumo da semana ---------- */
const avg = v => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);
function weekData(ws) {
  const td = today(), we = L.addDays(ws, 6), inWeek = d => d >= ws && d <= we;
  // Hábito mensal não fecha na semana.
  const rows = habits().filter(h => L.periodOf(h) !== 'month').map(h => [h, L.rate(h, S.logsOf(h), ws, we, td)]).filter(x => x[1] != null).sort((a, b) => b[1] - a[1]);
  const moods = habits().filter(h => h.type === 'mood').flatMap(h => Object.entries(S.logsOf(h)).filter(([d]) => inWeek(d)).map(x => x[1]));
  return { we, rows, rate: avg(rows.map(x => x[1])), mood: avg(moods), todos: S.all('todo').filter(t => t.done && inWeek(t.doneAt || t.date)).length, notes: S.all('entry').filter(e => inWeek(e.date)).length };
}
const lastWeek = () => L.addDays(L.weekStart(today()), -7);
function vWeek(date) {
  const td = today(), ws = L.weekStart(/^\d{4}-\d\d-\d\d$/.test(date) && date <= td ? date : lastWeek()), w = weekData(ws), p = weekData(L.addDays(ws, -7)), now = L.weekStart(td) === ws;
  if (ws === lastWeek()) save('habitos.semana', ws);
  const than = (a, b, unit) => { if (a == null || b == null) return ''; const d = Math.round(a) - Math.round(b); return d ? `${d > 0 ? '▲' : '▼'} ${Math.abs(d)} ${Math.abs(d) === 1 ? unit : unit + 's'} ${d > 0 ? 'acima' : 'abaixo'} da semana anterior` : 'Igual à semana anterior'; };
  const best = habits().map(h => [h, L.streak(h, S.logsOf(h), td)]).sort((a, b) => b[1] - a[1])[0];
  const pc100 = w.rate == null ? 0 : w.rate * 100, msg = w.rate == null ? '' : pc100 >= 90 ? 'Semana excelente!' : pc100 >= 70 ? 'Boa semana!' : pc100 >= 40 ? 'Dá para melhorar na próxima.' : 'Toda semana é um recomeço.';
  return page({
    left: back('#/relatorios'), title: 'Resumo da semana',
    extra: `<div class="seg">${btn('go', 'left', 'Semana anterior', '', `data-to="#/semana/${L.addDays(ws, -7)}"`)}<span>${dm(ws)} – ${dm(w.we)}</span>${now ? '' : btn('go', 'right', 'Próxima semana', '', `data-to="#/semana/${L.addDays(ws, 7)}"`)}</div>`,
    body: w.rate == null && !w.todos && !w.notes && w.mood == null ? '<div class="empty"><b>Nada nesta semana</b>Não há registros para resumir</div>' : `<div class="big"><b>${pct(w.rate)}</b><span>das metas cumpridas${now ? ' até agora' : ''}</span>${F.bar(pc100, '#9fa8da')}<p>${msg}</p><span>${than(w.rate == null ? null : pc100, p.rate == null ? null : p.rate * 100, 'ponto')}</span></div>
<div class="stats"><div><b>${w.todos}</b>${w.todos === 1 ? 'tarefa feita' : 'tarefas feitas'}</div><div><b>${w.notes}</b>${w.notes === 1 ? 'nota no diário' : 'notas no diário'}</div><div><b>${w.mood == null ? '–' : Math.round(w.mood) + '%'}</b>humor médio</div></div>
${w.mood != null && p.mood != null ? `<p class="hint">${moodOf(w.mood)[1]} Humor: ${than(w.mood, p.mood, 'ponto').toLowerCase()}</p>` : ''}
${best?.[1] ? `<p class="hint">🔥 Sua maior sequência agora é de <b>${esc(best[0].name)}</b>: ${runText(best[1], L.medals(best[0], S.logsOf(best[0]), td))}.</p>` : ''}
${w.rows.length ? `<div class="sec">${ic('rows', 20)}<span>Hábitos</span></div><div class="list">${w.rows.map(([h, v]) => `<div class="row" tabindex="0" role="link" data-a="go" data-to="#/habito/${esc(h.id)}" style="--c:${hex(h.color)}"><span class="pill">${esc(h.name)}</span><span class="t">${F.bar(v * 100, h.color)}</span><span class="v">${pct(v)}</span></div>`).join('')}</div>` : ''}`,
  });
}

/* ---------- Retrospectiva ---------- */
let ystep = 0, yheld = 0, yshown = '', yhide = false, yimg = null;
const yearInfo = y => yearData({
  habits: S.all('habit').map(h => ({ h, logs: S.logsOf(h) })), todos: S.all('todo').filter(t => t.done).map(t => ({ done: t.doneAt || t.date, due: t.date })),
  notes: S.all('entry').map(e => e.date), moods: S.all('habit').filter(h => h.type === 'mood').flatMap(h => S.moodLogs(h.id)),
}, y, today());
const yearSlides = d => Story.slides(d, Social.me()?.name ?? '');
const yroute = () => (/^\d{4}$/.test(route()[1] ?? '') ? Number(route()[1]) : yearOf(today()));
function vYear() {
  const y = yroute(), d = yearInfo(y);
  if (d.empty) return page({ left: back('#/relatorios'), title: `Retrospectiva ${y}`, body: '<div class="empty"><b>Nada neste ano</b>Registre seus hábitos para ver a retrospectiva</div>' });
  if (y === yearOf(today())) save('habitos.ano', y);
  const list = yearSlides(d);
  ystep = Math.min(ystep, list.length - 1);
  yshown = `${y}/${ystep}`;
  const pic = JSON.stringify([d, yhide]);
  if (ystep === list.length - 1 && yimg?.key !== pic) Story.draw(d, yhide).then(c => { yimg = { key: pic, c, url: c.toDataURL('image/png') }; const el = $('#yimg'); if (el) el.src = yimg.url; });
  return Story.story(list, ystep, yimg?.key === pic ? yimg.url : '', yhide, y);
}

/* ---------- Cronômetro ---------- */
let tm = local('habitos.timer', { start: 0, acc: 0, habit: '' });
const saveTm = () => save('habitos.timer', tm);
const elapsedMs = () => tm.acc + (tm.start ? Date.now() - tm.start : 0);
const clock = () => { const s = Math.floor(elapsedMs() / 1000), h = Math.floor(s / 3600); return (h ? h + ':' : '') + L.pad(Math.floor(s / 60) % 60) + ':' + L.pad(s % 60); };
const timed = () => habits().filter(h => h.type === 'count' && ['minutos', 'horas'].includes(h.unit));
const vTimer = () => page({
  title: 'Cronômetro', body: `<div class="clock" id="clock">${clock()}</div><label class="f">Hábito<select class="in" data-t="habit">${opts([['', 'Nenhum'], ...timed().map(h => [h.id, h.name])], tm.habit)}</select></label><p class="hint">Aparecem aqui os hábitos medidos em minutos ou horas. Ao salvar, o tempo é somado ao dia de hoje.</p>`,
  foot: `<div class="foot"><button class="b" data-a="treset">Zerar</button>${tm.habit ? '<button class="b" data-a="tsave">Salvar</button>' : ''}<button class="b l" data-a="ttoggle">${tm.start ? 'Pausar' : tm.acc ? 'Continuar' : 'Iniciar'}</button></div>`,
});
setInterval(() => { const c = $('#clock'); if (c && tm.start) c.textContent = clock(); }, 500);

/* ---------- Arquivados e configurações ---------- */
const vArch = () => page({ title: 'Arquivados', body: `<div class="list" style="padding-top:8px">${S.all('habit').filter(h => h.archived).map(h => `<div class="row" tabindex="0" role="button" data-a="hmenu" data-id="${esc(h.id)}" style="--c:${hex(h.color)}"><span class="pill">${esc(h.name)}</span><span class="t"></span>${ic('dots')}</div>`).join('') || '<div class="empty"><b>Nada arquivado</b>Hábitos arquivados saem da lista, mas guardam o histórico</div>'}</div>` });
const NOPUSH = {
  ios: 'No iPhone, primeiro adicione o app à tela de início: no Safari, toque em Compartilhar e em "Adicionar à Tela de Início". Depois abra por lá e volte aqui.',
  sem: 'Este navegador não mostra notificações. Tente abrir no Chrome.',
  negado: 'As notificações estão bloqueadas. Libere este site nas configurações do navegador e abra o app de novo.',
};
const vPush = () => { const no = Push.obstacle(); return no ? `<p class="hint">${NOPUSH[no]}</p>` : `<p class="hint">${Push.isOn() ? 'Ligados neste aparelho. Escolha o horário em cada hábito, no campo Lembrete. Tarefas com horário avisam sozinhas.' : 'Receba um aviso na hora dos seus hábitos e tarefas, mesmo com o app fechado.'}</p><div class="foot in-page"><button class="b ${Push.isOn() ? '' : 'l'}" data-a="${Push.isOn() ? 'pushoff' : 'pushon'}">${ic('bell', 20)}${Push.isOn() ? 'Desligar lembretes' : 'Ligar lembretes'}</button>${Push.isOn() ? '<button class="b l" data-a="pushtest">Enviar teste</button>' : ''}</div>`; };
function vCfg() {
  return page({ title: 'Configurações', body: `<div class="sec">${ic('redo', 20)}<span>Sua conta</span></div><p class="hint">Conectado como <b>${esc(Auth.user().email)}</b><br><span class="sync">${esc(syncText())}</span></p><div class="foot in-page"><button class="b" data-a="profile">Meu perfil</button><button class="b red" data-a="logout">Sair</button><button class="b l" data-a="syncnow">Sincronizar agora</button></div>${REMINDERS ? `<div class="sec">${ic('bell', 20)}<span>Lembretes</span></div>${vPush()}` : ''}<div class="sec">${ic('box', 20)}<span>Cópia de segurança</span></div><div class="foot in-page"><button class="b" data-a="import">Importar</button><button class="b" data-a="export">Exportar</button></div><button class="link cfgver" data-a="version">Versão ${VERSION}</button>` });
}

/* ---------- Login ---------- */
let recovery = Auth.takeRecovery(), loginMail = '', signing = false;
const gate = (title, text, fields, label, extra = '') => `<div class="screen gate"><form class="login" data-login><img src="icon.svg" alt="" width="72" height="72"><h1>${title}</h1><p>${text}</p>${fields}<p class="err" id="lerr" role="alert"></p><button class="b l" type="submit">${label}</button>${extra}</form></div>`;
const mailField = () => `<label>E-mail<input class="in" id="lmail" type="email" autocomplete="username" autocapitalize="none" required value="${esc(loginMail)}"></label>`;
const vLogin = () => recovery?.token
  ? gate('Nova senha', 'Escolha uma senha com pelo menos 8 caracteres.', '<label>Nova senha<input class="in" id="lnew" type="password" autocomplete="new-password" minlength="8" required></label>', 'Salvar senha')
  : signing
    ? gate('Criar conta', 'Seus hábitos ficam só na sua conta.', `${mailField()}<label>Senha<input class="in" id="lpass" type="password" autocomplete="new-password" minlength="8" required placeholder="Pelo menos 8 caracteres"></label><label>Repita a senha<input class="in" id="lpass2" type="password" autocomplete="new-password" minlength="8" required></label><p class="note">Outros usuários não veem seus dados. Quem administra o app tem acesso técnico ao banco, então evite anotar informações confidenciais.</p>`, 'Criar conta', '<button class="link" type="button" data-a="signmode">Já tenho conta. Entrar</button>')
    : gate('Hábitos', 'Entre para ver seus hábitos.', `${mailField()}<label>Senha<input class="in" id="lpass" type="password" autocomplete="current-password" required></label>`, 'Entrar', '<button class="b" type="button" data-a="signmode">Criar conta</button><button class="link" type="button" data-a="forgot">Esqueci a senha</button>');
async function submitLogin(form) {
  const b = $('[type=submit]', form), err = $('#lerr');
  b.disabled = true; err.textContent = '';
  try {
    if (recovery?.token) {
      await Auth.setPassword($('#lnew').value, recovery.token);
      recovery = null; render(); toast('Senha trocada. Entre com a nova senha.');
    } else {
      loginMail = $('#lmail').value.trim();
      const pass = $('#lpass').value;
      if (!signing) await Auth.login(loginMail, pass);
      else if (pass !== $('#lpass2').value) err.textContent = 'As senhas não são iguais.';
      else { await Auth.signup(loginMail, pass); signing = false; }
    }
  } catch (e) {
    err.textContent = e instanceof TypeError ? 'Sem conexão. Verifique a internet.' : e.message;
  } finally { b.disabled = false; }
}

/* ---------- Amigos e grupos ---------- */
const vFriends = () => page({ title: 'Amigos e grupos', body: F.friendsBody() });
function vTeamForm(id) {
  if (!Social.me()) return page({ left: back('#/amigos'), title: 'Grupo', body: F.friendsBody() });
  if (draftKey !== 'g' + (id ?? '')) {
    const t = id ? Social.team(id) : F.newTeam(today());
    if (!t) return null;
    draft = { ...t, invite: [] }; draftKey = 'g' + (id ?? '');
  }
  const to = id ? `#/grupo/${esc(id)}` : '#/amigos';
  return page({ col: draft.color, left: back(to), title: id ? 'Editar grupo' : 'Novo grupo', body: F.teamFormBody(draft, !id, { opts, stepper, swatches, units: UNITS }), foot: footer(to, 'saveteam', id ?? '') });
}
function vTeam(id) {
  const t = Social.team(id);
  if (!t) return null;
  return page({ col: t.color, left: back('#/amigos'), title: `${esc(t.name)}<small>${F.teamGoal(t)}</small>`, right: dots('gmenu', `data-id="${esc(id)}"`), body: F.teamBody(t), foot: L.teamActive(t, today()) ? `<div class="foot"><button class="b l" data-a="gtoday" data-id="${esc(id)}">Registrar hoje</button></div>` : '' });
}
// Roda uma ação de rede e mostra o resultado.
async function attempt(fn, ok) {
  try { const r = await fn(); if (ok) toast(ok); return r ?? true; } catch (e) { toast(e instanceof TypeError ? 'Sem conexão. Verifique a internet.' : e.message); return false; }
}
function teamSheet(t) {
  if (sel > today()) return toast('Esse dia ainda não chegou');
  if (!L.teamActive(t, sel)) return toast('Esse dia está fora da meta do grupo');
  const v = t.members.find(m => m.id === Social.me().id)?.progress[sel];
  sheet(`<h2>${esc(t.name)}</h2><p>Quanto você fez ${sel === today() ? 'hoje' : 'em ' + dm(sel)}</p><div class="step"><button data-a="step" data-n="-1" aria-label="Diminuir">${ic('minus')}</button><input id="lv" type="number" inputmode="decimal" step="any" min="0" max="10000000" value="${v ?? 0}" aria-label="Valor"><button data-a="step" data-n="1" aria-label="Aumentar">${ic('plus')}</button></div><p>${esc(unitOf(t.unit, 2))}</p><button class="b l" data-a="logsave">Salvar</button>${v == null ? '' : '<button class="b red" data-a="clearlog">Apagar registro</button>'}`, { h: { goal: 'pos' }, set: x => Social.setProgress(t.id, sel, x) });
}

/* ---------- Painéis ---------- */
let ctx = null;
function sheet(html, c = null) { ctx = c; dlg.innerHTML = `<div class="dl">${html}</div>`; if (!dlg.open) dlg.showModal(); }
const ask = (title, text, label, fn) => sheet(`<h2>${esc(title)}</h2><p>${esc(text)}</p><button class="b red" data-a="yes">${esc(label)}</button><button class="b" data-a="close">Cancelar</button>`, { fn });
// Valor do dia que completa a meta do período.
const needed = h => { const l = S.logsOf(h); return Math.max(0, h.target - L.total(h, l, sel) + (l[sel] ?? 0)); };
function logSheet(h) {
  if (sel > today()) return toast('Esse dia ainda não chegou');
  if (h.type === 'weight') return newRecord(h);
  if (h.type === 'journal') { draftKey = ''; return go(`#/entrada/nova/${h.id}`); }
  const v = S.logsOf(h)[sel], head = `<h2>${esc(h.name)}</h2><p>${sel === today() ? 'Hoje' : dm(sel)}</p>`;
  const rm = v == null ? '' : '<button class="b red" data-a="clearlog">Apagar registro</button>';
  if (h.type === 'mood') return newRecord(h);
  const full = h.type === 'count' && h.goal === 'pos' && needed(h) > (v ?? 0) ? `<button class="b" data-a="logv" data-v="${needed(h)}">Completar meta</button>` : '';
  sheet(`${head}<div class="step"><button data-a="step" data-n="-1" aria-label="Diminuir">${ic('minus')}</button><input id="lv" type="number" inputmode="decimal" step="any" min="0" value="${v ?? 0}" aria-label="Valor"><button data-a="step" data-n="1" aria-label="Aumentar">${ic('plus')}</button></div><p>${unitOf(h.unit, 2)}</p>${full}<button class="b l" data-a="logsave">Salvar</button>${rm}`, { h });
}
// Ordem dos hábitos: arrastar pela alça ou usar as setas.
function orderSheet(k) {
  const [, title, f] = GROUPS.find(g => g[0] === k);
  sheet(`<h2>Ordem dos ${title === 'Parando' ? 'hábitos que você está parando' : title.toLowerCase()}</h2><p class="small">Arraste pela alça ou use as setas.</p><div id="olist">${habits().filter(f).map(h => `<div class="orow" data-id="${esc(h.id)}" style="--c:${hex(h.color)}"><span class="grip" aria-hidden="true">${ic('grip')}</span><i></i><span class="t">${esc(h.name)}</span>${btn('omove', 'up', `Subir ${esc(h.name)}`, 'sq', 'data-n="-1"')}${btn('omove', 'down', `Descer ${esc(h.name)}`, 'sq', 'data-n="1"')}</div>`).join('')}</div><button class="b" data-a="oaz">Ordem alfabética</button><button class="b l" data-a="close">Pronto</button>`);
}
function saveOrder() {
  const ids = [...document.querySelectorAll('#olist .orow')].map(x => x.dataset.id).filter(S.get), set = new Set(ids);
  // Só troca de lugar quem está na lista; os outros hábitos ficam onde estavam.
  const all = habits().map(h => S.get(set.has(h.id) ? ids.shift() : h.id));
  S.putAll(all.map((h, i) => ({ ...h, pos: i })).filter((h, i) => all[i].pos !== i));
}
let drag = null;
function dragMove(y) {
  const mid = e => { const q = e.getBoundingClientRect(); return q.top + q.height / 2; };
  let e;
  while ((e = drag.previousElementSibling) && y < mid(e)) drag.after(e);
  while ((e = drag.nextElementSibling) && y > mid(e)) drag.before(e);
  const box = dlg.getBoundingClientRect();
  if (y < box.top + 70) dlg.scrollTop -= 10; else if (y > box.bottom - 70) dlg.scrollTop += 10;
}
let pc = null;
function phoneSheet() {
  sheet(`<h2>Calendário do celular</h2><p>${esc(pc.title)}</p>${pc.todo ? '' : pc.gap ? `<p>De ${pc.gap} em ${pc.gap} dias</p>` : pc.mdays.length ? `<p>Todo ${schedText({ sched: 'mdays', mdays: pc.mdays })}</p>` : `<div class="days">${DIAS.map((x, i) => `<button class="${pc.days.includes(i) ? 'on' : ''}" aria-pressed="${pc.days.includes(i)}" data-a="pday" data-i="${i}">${x}</button>`).join('')}</div>`}<label class="f pf">Horário (vazio = dia todo)<input class="in" id="ptime" type="time" value="${esc(pc.time)}"></label><button class="b l" data-a="pgoogle">Google Agenda</button><button class="b" data-a="pics">iPhone ou outro calendário</button><p class="small">Se mudar o horário ou os dias aqui no app, coloque de novo no celular.</p>`);
}
function phoneEvent() {
  if (!pc.todo && !pc.gap && !pc.days.length && !pc.mdays.length) { toast('Escolha pelo menos um dia'); return null; }
  return { ...pc, date: Ics.firstDate(pc, pc.from) };
}
let pf = null, np = null;
function profileSheet() {
  sheet(`<h2>Meu perfil</h2><button class="pfpic" data-a="pickphoto" aria-label="Escolher foto">${avatar(pf.name || '?', pf.photo, 120)}<i>${ic('camera', 20)}</i></button><p>Seus amigos e colegas de grupo veem seu nome e sua foto.</p><div class="two"><button class="b" data-a="pickphoto">${pf.photo ? 'Trocar foto' : 'Escolher foto'}</button>${pf.photo ? '<button class="b red" data-a="nophoto">Remover</button>' : ''}</div><label class="f pf">Seu nome<input class="in wide" id="pfname" maxlength="40" autocomplete="nickname" value="${esc(pf.name)}"></label><button class="b l" data-a="saveprofile">Salvar</button>`);
}
// Registro de humor ou de peso: o rascunho fica em `md` enquanto o painel está aberto.
let md = null;
function newRecord(h) {
  md = { type: h.type, hid: h.id, color: h.color, id: '', value: 50, vals: {}, tags: [], at: `${sel}T${nowHM()}`, entryId: '', note: null, text: '' };
  recordSheet();
}
const moodScale = v => MOODS.map(m => `<button data-a="mset" data-v="${m[0] + 10}" class="${moodOf(v) === m ? 'on' : ''}">${m[2]}</button>`).join('');
const whenField = () => `<input class="in" id="mat" type="datetime-local" aria-label="Data e hora" max="${today()}T23:59" value="${md.at}">`;
const moodPart = () => `<section><label for="mv">Em uma escala de 0 a 100, como você se sente?</label><output id="mpct">${num(md.value)}%</output><input id="mv" type="range" min="0" max="100" value="${md.value}"><div class="scale" id="mscale">${moodScale(md.value)}</div></section>
<section><p>O que está influenciando este sentimento?</p><div class="tagbox"><div class="tags">${FEEL.map(t => `<button data-a="mtag" data-t="${t}" class="${md.tags.includes(t) ? 'on' : ''}" aria-pressed="${md.tags.includes(t)}">${t}</button>`).join('')}</div><button class="more" data-a="mmore" aria-label="Ver mais opções">${ic('right', 22)}</button></div></section>
<section><p>Quando você se sentiu assim?</p>${whenField()}</section>`;
const weightPart = () => `<section><p>Preencha só o que quiser</p><div class="mfields">${W.recordFields(S.get(md.hid), md.vals)}</div></section><section><p>Quando?</p>${whenField()}</section>`;
function recordSheet() {
  const e = S.get(md.entryId), at = $('.tags', dlg)?.scrollLeft ?? 0;
  sheet(`<div class="mood" style="--c:${hex(md.color)}"><h2>${md.id ? 'Registro' : 'Novo registro'} de ${md.type === 'weight' ? 'medidas' : 'humor'}</h2>
${md.type === 'weight' ? weightPart() : moodPart()}
<section>${md.note ? `<textarea class="in" id="mtext" aria-label="Nota do diário" placeholder="Escreva sua nota">${esc(md.text)}</textarea><button class="link" data-a="mnote">Descartar nota</button>` : `<div class="att">${e ? `<span class="b">${ic('note', 20)}<span>${esc(plain(e.html).slice(0, 60))}</span></span><button class="sq" data-a="munlink" aria-label="Tirar nota">${ic('x', 20)}</button>` : `<button class="b" data-a="mattach">Anexar uma nota do diário</button><button class="sq" data-a="mnote" aria-label="Escrever nova nota" title="Escrever nova nota">${ic('pen', 24)}</button>`}</div>`}</section>
<div class="mfoot"><button class="b" data-a="close">${ic('x', 20)}Cancelar</button><button class="b l" data-a="msave">${ic('save', 20)}Salvar</button>${md.id ? '<button class="b red" data-a="mdel">Apagar registro</button>' : ''}</div></div>`);
  if ($('.tags', dlg)) $('.tags', dlg).scrollLeft = at;
  tagArrow();
}
function tagArrow() {
  const t = $('.tags', dlg);
  if (t) $('.tagbox', dlg).classList.toggle('end', t.scrollLeft + t.clientWidth >= t.scrollWidth - 4);
}
// Registrar em um dia anterior ao início do hábito puxa o início para esse dia.
function startBy(h, date) { if (h.type !== 'quit' && date < h.start) S.put({ ...h, start: date }); }
function logDay(h, date, v) { if (v != null) startBy(h, date); S.setLog(h.id, date, v); }
const setValue = v => { const { h, set } = ctx; dlg.close(); set ? set(v) : logDay(h, sel, v); };

/* ---------- Ações ---------- */
const A = {
  go: d => { draftKey = ''; dlg.close(); go(d.to); },
  menu: () => sheet(nav()),
  ystep: (d, el) => {
    // Segurar o dedo só pausa.
    if (el && Date.now() - yheld > 350 && yheld) { yheld = 0; return; }
    ystep = Math.max(0, Math.min(yearSlides(yearInfo(yroute())).length - 1, ystep + Number(d.n)));
    render();
  },
  yhide: () => { yhide = !yhide; yshown = ''; render(); },
  yshare: async () => {
    if (!yimg) return;
    const blob = await new Promise(ok => yimg.c.toBlob(ok, 'image/png')), file = new File([blob], `meu-${yroute()}.png`, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch (e) { if (e.name !== 'AbortError') toast('Não deu para compartilhar. Segure a imagem para salvar.'); } return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000); toast('Imagem baixada');
  },
  version: () => sheet(`<h2>Versão ${VERSION}</h2><p>Atualizada em ${dm(DATE)}</p><ul class="news">${NEWS.slice(0, 8).map(([d, t]) => `<li>${esc(t)}<small>${esc(d)}</small></li>`).join('')}</ul><button class="b l" data-a="update">${ic('redo', 20)}Procurar atualização</button>`),
  update: async () => {
    try {
      const txt = await (await fetch('js/version.js?' + Date.now(), { cache: 'no-store' })).text(), n = Number(txt.match(/VERSION = (\d+)/)?.[1]);
      if (n > VERSION) location.reload(); else { dlg.close(); toast('Você já está na versão mais nova'); }
    } catch { toast('Sem conexão. Verifique a internet.'); }
  },
  close: () => dlg.close(),
  yes: () => { const { fn } = ctx; dlg.close(); fn(); },
  day: d => { sel = d.d; render(); },
  pick: d => { sel = d.d; render(); },
  week: d => { sel = L.addDays(sel, +d.n); render(); },
  totoday: () => { sel = today(); render(); },
  fold: d => { collapsed[d.k] = !collapsed[d.k]; save('habitos.fechados', collapsed); render(); },
  order: d => orderSheet(d.k),
  omove: (d, el) => {
    const row = el.closest('.orow'), to = d.n < 0 ? row.previousElementSibling : row.nextElementSibling;
    if (!to) return;
    d.n < 0 ? to.before(row) : to.after(row);
    saveOrder(); el.focus();
  },
  oaz: () => {
    const box = $('#olist'), name = x => x.querySelector('.t').textContent;
    box.append(...[...box.children].sort((a, b) => name(a).localeCompare(name(b), 'pt-BR')));
    saveOrder();
  },
  add: () => sheet(`<h2>Adicionar</h2><button class="b" data-a="go" data-to="#/tarefa/nova">${ic('list')}Nova tarefa</button><button class="b" data-a="go" data-to="#/novo">${ic('checkbox')}Novo hábito</button><button class="b" data-a="go" data-to="#/entrada/nova">${ic('note')}Escrever no diário</button><button class="b" data-a="rest">${ic('rest')}Dia de folga</button>`),
  rest: () => sheet(`<h2>Dia de folga</h2><p>Viagem, doença ou descanso: os hábitos desses dias não quebram sua sequência. Se fizer mesmo assim, conta.</p><label class="f pf">De<input class="in" type="date" id="ra" value="${sel}"></label><label class="f pf">Até<input class="in" type="date" id="rb" value="${sel}"></label><button class="b l" data-a="saverest">Salvar</button>`),
  saverest: () => {
    const a = $('#ra').value, b = $('#rb').value;
    if (!a || !b) return toast('Escolha as datas');
    if (b < a) return toast('A data final vem antes do início');
    if (b > L.addDays(a, 89)) return toast('Escolha até 90 dias de cada vez');
    dlg.close(); S.setOff(L.range(a, b), true); toast(a === b ? 'Folga marcada' : 'Folgas marcadas');
  },
  unrest: () => S.setOff([sel], false),
  tick: d => {
    const h = S.get(d.id), l = S.logsOf(h), v = l[sel] ?? 0;
    if (h.type === 'quit') return go('#/habito/' + h.id);
    if (sel > today()) return toast('Esse dia ainda não chegou');
    if (h.type !== 'count') return logSheet(h);
    if (h.goal === 'pos' && L.isDone(h, l, sel)) return h.target === 1 && v ? S.setLog(h.id, sel, null) : logSheet(h);
    if (h.target > 12 || ['minutos', 'horas', 'km', 'ml', 'litros', 'kcal', 'passos'].includes(h.unit)) return logSheet(h);
    logDay(h, sel, v + 1);
  },
  todo: d => { const t = S.get(d.id); S.put({ ...t, done: !t.done, doneAt: t.done ? '' : today() }); },
  log: d => logSheet(S.get(d.id)),
  wtab: d => { W.setTab(d.k); render(); },
  wpick: d => { W.pick(d.k); W.setTab('track'); render(); $('main').scrollTop = 0; },
  pretry: () => { Photos.retry(); render(); },
  addphoto: d => {
    const i = document.createElement('input');
    i.type = 'file'; i.accept = 'image/*';
    i.onchange = async () => {
      const f = i.files[0];
      try {
        np = { hid: d.id, src: await Photos.shrink(f) };
        const taken = f.lastModified ? L.ymd(new Date(f.lastModified)) : today();
        sheet(`<h2>Nova foto</h2><img class="pbig" src="${esc(np.src)}" alt="Prévia"><label class="f pf">Data<input class="in" type="date" id="pdate" max="${today()}" value="${taken <= today() ? taken : today()}"></label><button class="b l" data-a="savephoto">Salvar</button><button class="b" data-a="close">Cancelar</button>`);
      } catch { toast('Não foi possível usar essa foto. Tente outra.'); }
    };
    i.click();
  },
  savephoto: async (d, el) => {
    const date = $('#pdate').value;
    if (!date || date > today()) return toast('Escolha uma data até hoje');
    el.disabled = true;
    const ok = await attempt(() => Photos.add(np.hid, date, np.src), 'Foto salva');
    el.disabled = false;
    if (ok) { dlg.close(); render(); }
  },
  pview: d => { const p = Photos.get(d.id); if (p) sheet(`<h2>${dm(p.date)} ${p.date.slice(0, 4)}</h2><img class="pbig" src="${esc(p.src)}" alt="Foto de progresso"><button class="b red" data-a="delphoto" data-id="${esc(p.id)}">Apagar foto</button><button class="b" data-a="close">Fechar</button>`); },
  delphoto: d => ask('Apagar foto?', 'Não dá para desfazer.', 'Apagar', async () => { if (await attempt(() => Photos.remove(d.id), 'Foto apagada')) render(); }),
  wmode: d => { W.setMode(d.m); render(); },
  wmove: d => { W.move(+d.n, today()); render(); },
  mset: d => { md.value = +d.v; $('#mv').value = d.v; $('#mpct').textContent = d.v + '%'; $('#mscale').innerHTML = moodScale(md.value); },
  mtag: (d, el) => { const on = !md.tags.includes(d.t); md.tags = on ? [...md.tags, d.t] : md.tags.filter(t => t !== d.t); el.classList.toggle('on', on); el.setAttribute('aria-pressed', on); },
  mmore: () => $('.tags', dlg).scrollBy({ left: 180, behavior: 'smooth' }),
  mnote: () => { md.note = !md.note; md.text = ''; recordSheet(); if (md.note) $('#mtext').focus(); },
  munlink: () => { md.entryId = ''; recordSheet(); },
  mattach: () => {
    const es = S.all('entry').sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time)).slice(0, 30);
    sheet(`<h2>Anexar nota do diário</h2>${es.map(e => `<button class="b note" data-a="mlink" data-id="${esc(e.id)}"><small>${dm(e.date)}, ${esc(e.time)}</small><span>${esc(plain(e.html).slice(0, 80))}</span></button>`).join('') || '<p>Você ainda não escreveu no diário.</p>'}<button class="b" data-a="mback">Voltar</button>`);
  },
  mlink: d => { md.entryId = d.id; recordSheet(); },
  mback: () => recordSheet(),
  medit: d => {
    const m = S.get(d.id), h = m && S.get(m.habitId);
    if (!h) return;
    md = { type: h.type, hid: h.id, color: h.color, id: m.id, value: Number(m.value), vals: h.type === 'weight' ? W.inputs(h, m) : {}, tags: m.tags ?? [], at: `${m.date}T${m.time ?? '12:00'}`, entryId: m.entryId ?? '', note: null, text: '' };
    recordSheet();
  },
  msave: () => {
    const h = S.get(md.hid), [date, time] = md.at.split('T');
    if (!h) return dlg.close();
    if (!date || !time) return toast('Escolha a data e a hora');
    if (date > today()) return toast('Esse dia ainda não chegou');
    const weight = h.type === 'weight', { vals, error } = weight ? W.parse(h, md.vals) : {};
    if (error) return toast(error);
    if (weight && !Object.keys(vals).length) return toast('Preencha pelo menos uma medida');
    startBy(h, date);
    const text = md.note ? md.text.trim() : '';
    let entryId = S.get(md.entryId) ? md.entryId : '';
    if (text) { entryId = S.uidNew(); S.put({ id: entryId, kind: 'entry', html: text.split('\n').map(l => `<div>${esc(l) || '<br>'}</div>`).join(''), date, time, habitId: h.id }); }
    S.put({ id: md.id || `log:${h.id}:${S.uidNew()}`, kind: 'log', habitId: h.id, date, time, ...(weight ? { value: W.firstValue(h, vals), vals } : { value: md.value, tags: md.tags }), entryId });
    dlg.close(); toast(weight ? 'Medidas registradas' : 'Humor registrado');
  },
  mdel: () => { const id = md.id; ask('Apagar registro?', 'Não dá para desfazer.', 'Apagar', () => S.del([id])); },
  logv: d => setValue(+d.v),
  logsave: () => { const v = $('#lv').valueAsNumber; if (!(v >= 0)) return toast('Digite um número'); setValue(v === 0 && ctx.h.goal !== 'neg' ? null : v); },
  clearlog: () => setValue(null),
  relapse: d => ask('Registrar recaída?', 'O tempo volta a contar a partir de agora. Seu histórico fica guardado.', 'Registrar recaída', () => { S.setLog(d.id, today(), 1); S.put({ ...S.get(d.id), quitAt: Date.now() }); }),
  step: (d, el) => { const i = $('input', el.parentNode); i.value = Math.max(+i.min || 0, Math.round(((+i.value || 0) + +d.n) * 100) / 100); i.dispatchEvent(new Event('input', { bubbles: true })); },
  custom: d => { draft = newHabit(d.t); draftKey = 'h'; go('#/form'); },
  suggest: d => { const g = SUGGEST[d.g]; draft = newHabit(g.type, Object.values(g.rows)[d.r][d.i]); draftKey = 'h'; go('#/form'); },
  color: d => { draft.color = d.v; render(); },
  dow: d => { const i = +d.i; draft.days = draft.days.includes(i) ? draft.days.filter(x => x !== i) : [...draft.days, i]; render(); },
  mday: d => { const i = +d.i; draft.mdays = draft.mdays.includes(i) ? draft.mdays.filter(x => x !== i) : [...draft.mdays, i]; render(); },
  savehabit: d => {
    const h = { ...draft, name: draft.name.trim(), target: Number(draft.target), num: Math.round(Number(draft.num)), gap: Math.round(Number(draft.gap)), dur: Math.max(5, Number(draft.dur) || 30) };
    if (h.type !== 'count') { h.goal = 'pos'; h.period = 'day'; h.unit = 'vez'; if (h.type !== 'journal') h.target = 1; if (h.type === 'quit') h.sched = 'every'; }
    if (h.type === 'journal' || h.type === 'weight') { h.time = ''; if (!d.id) h.start = today(); }
    if (!h.name) return toast('Dê um nome ao hábito');
    if (!(h.target > 0) && !(h.goal === 'neg' && h.target === 0)) return toast('A meta precisa ser maior que zero');
    if (h.type === 'weight') {
      // Guarda qual medida eram os registros antigos antes de mudar nome ou unidade.
      const old = d.id ? S.get(d.id) : null;
      h.main = old ? W.main(old) : 'peso';
      if (old) h.ounit = W.oldUnit(old);
      h.wunit = W.massUnit(h);
      const { vals, error } = W.parse(h, h.goalsOn ? h.g ?? {} : {});
      if (error) return toast(error);
      h.goals = vals; h.wgoal = null;
    }
    delete h.goalsOn; delete h.g;
    if (h.sched === 'mdays' && !h.mdays.length) return toast('Escolha pelo menos um dia do mês');
    if (h.sched === 'days' && !h.days.length) return toast('Escolha pelo menos um dia');
    if (h.sched === 'gap' && L.periodOf(h) === 'day' && !(h.gap >= 2 && h.gap <= 365)) return toast('Escolha um intervalo de 2 a 365 dias');
    if (h.sched === 'gap' && !h.since) return toast('Escolha a partir de quando contar');
    if (h.sched === 'num' && !(h.num >= 1 && h.num <= 7)) return toast('Escolha de 1 a 7 dias por semana');
    if (h.type === 'quit') { const q = L.ymd(new Date(h.quitAt)); h.start = d.id && h.start < q ? h.start : q; }
    if (!h.start) return toast('Escolha a data de início');
    h.id = d.id || S.uidNew(); h.kind = 'habit'; h.createdAt ??= Date.now();
    draftKey = ''; S.put(h); go(d.id ? '#/habito/' + h.id : '#/hoje'); toast('Hábito salvo');
  },
  savetodo: d => {
    const t = { ...draft, title: draft.title.trim(), priority: +draft.priority };
    if (!t.title) return toast('Escreva a tarefa');
    if (!t.date) return toast('Escolha a data');
    t.id = d.id === 'nova' ? S.uidNew() : d.id; t.kind = 'todo';
    draftKey = ''; S.put(t); go('#/hoje');
  },
  tmenu: d => { const t = S.get(d.id), id = esc(t.id); sheet(`<h2>${esc(t.title)}</h2><button class="b" data-a="phone" data-id="${id}">${ic('cal', 20)}Colocar no calendário do celular</button><button class="b red" data-a="deltodo" data-id="${id}">Excluir</button>`); },
  phone: d => {
    const r = S.get(d.id), todo = r.kind === 'todo', month = r.sched === 'mdays' && L.periodOf(r) === 'day', gap = !todo && L.everyGap(r);
    const all = [0, 1, 2, 3, 4, 5, 6], n = r.sched === 'num' ? r.num : r.type === 'count' && r.period === 'week' && r.unit === 'vez' ? r.target : 0;
    const spread = n > 0 && n < 7 ? all.filter(i => [[1], [1, 4], [1, 3, 5], [1, 2, 4, 5], [1, 2, 3, 4, 5], [1, 2, 3, 4, 5, 6]][Math.ceil(n) - 1].includes(i)) : all;
    pc = { id: r.id, title: todo ? r.title : r.name, color: r.color, todo, time: r.time || (todo ? '' : '08:00'), dur: Number(r.dur) || 30, from: todo ? r.date : r.start > today() ? r.start : today(),
      gap: gap ? r.gap : 0, since: r.since || r.start,
      days: todo || month || gap ? [] : r.type === 'count' && r.period === 'month' ? [] : r.sched === 'days' && L.periodOf(r) === 'day' ? r.days : spread,
      mdays: todo || gap ? [] : month ? r.mdays : r.type === 'count' && r.period === 'month' ? [+today().slice(8)] : [] };
    phoneSheet();
  },
  pday: d => { const i = +d.i; pc.days = pc.days.includes(i) ? pc.days.filter(x => x !== i) : [...pc.days, i]; phoneSheet(); },
  pgoogle: () => { const ev = phoneEvent(); if (ev) { dlg.close(); window.open(Ics.googleLink(ev), '_blank', 'noopener'); } },
  pics: () => {
    const ev = phoneEvent();
    if (!ev) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([Ics.toICS(ev)], { type: 'text/calendar;charset=utf-8' }));
    a.download = 'habito.ics'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    dlg.close(); toast('Abra o arquivo baixado para adicionar ao calendário');
  },
  deltodo: d => ask('Excluir tarefa?', 'Não dá para desfazer.', 'Excluir', () => { draftKey = ''; S.del([d.id]); go('#/hoje'); }),
  hmenu: d => { const h = S.get(d.id), id = esc(h.id); sheet(`<h2>${esc(h.name)}</h2><button class="b" data-a="go" data-to="#/editar/${id}">Editar</button>${h.type === 'quit' ? '' : `<button class="b" data-a="phone" data-id="${id}">${ic('cal', 20)}Colocar no calendário do celular</button>`}${h.archived ? '' : `<button class="b" data-a="order" data-k="${GROUPS.find(g => g[2](h))[0]}">${ic('sort', 20)}Mudar a ordem</button>`}<button class="b" data-a="arch" data-id="${id}">${h.archived ? 'Desarquivar' : 'Arquivar'}</button><button class="b red" data-a="delhabit" data-id="${id}">Excluir</button>`); },
  arch: d => { const h = S.get(d.id); dlg.close(); S.put({ ...h, archived: !h.archived }); go(h.archived ? '#/hoje' : '#/arquivados'); },
  delhabit: d => ask('Excluir hábito?', 'O hábito e o histórico somem de todos os aparelhos. Para só tirar da lista, use Arquivar.', 'Excluir', () => { const h = S.get(d.id); S.del([...S.all('log').filter(l => l.habitId === d.id).map(l => l.id), d.id]); if (h.type === 'weight') Photos.removeAll(d.id).catch(() => {}); go('#/hoje'); }),
  emenu: d => sheet(`<h2>Entrada</h2><button class="b" data-a="go" data-to="#/entrada/${esc(d.id)}">Editar</button><button class="b red" data-a="delentry" data-id="${esc(d.id)}">Excluir</button>`),
  jmore: () => { jmax += 100; $('#entries').innerHTML = entryCards(); },
  jhit: d => {
    const l = S.get(d.id), h = l && S.get(l.habitId), x = h && L.hitsOf(l)[+d.i];
    if (!x) return;
    jhit = { id: l.id, i: +d.i };
    sheet(`<h2>${esc(h.name)}</h2><p>${dm(l.date)}</p><label class="f">Hora<input class="in" type="time" id="jht" value="${esc(x.t)}"></label>${h.type === 'quit' ? '' : `<label class="f">Quantidade<input class="in" type="number" inputmode="decimal" step="any" min="0" id="jhv" value="${x.v}"></label>`}<button class="b l" data-a="jsave">Salvar</button><button class="b" data-a="go" data-to="#/habito/${esc(h.id)}">Ver hábito</button><button class="b red" data-a="jdel">Excluir registro</button>`);
  },
  jsave: () => {
    const l = S.get(jhit.id), hits = l ? L.hitsOf(l) : [], x = hits[jhit.i], v = $('#jhv')?.valueAsNumber;
    if (!x) return dlg.close();
    if ($('#jhv') && !(v > 0) && !(v === 0 && x.v === 0)) return toast('Digite um número maior que zero');
    x.t = $('#jht').value; if ($('#jhv')) x.v = v;
    dlg.close(); S.setHits(l, hits); toast('Registro salvo');
  },
  jdel: () => { const { id, i } = jhit; ask('Excluir registro?', 'Não dá para desfazer.', 'Excluir', () => { const l = S.get(id); if (l) S.setHits(l, L.hitsOf(l).filter((_, k) => k !== i)); }); },
  delentry: d => ask('Excluir entrada?', 'Não dá para desfazer.', 'Excluir', () => { draftKey = ''; S.del([d.id]); go('#/diario'); }),
  saveentry: d => {
    const html = clean($('#ed').innerHTML);
    if (!plain(html).trim()) return toast('Escreva alguma coisa');
    if (!draft.date) return toast('Escolha a data');
    const e = { ...draft, html, kind: 'entry', id: d.id === 'nova' ? S.uidNew() : d.id };
    const h = e.habitId && S.get(e.habitId);
    if (h?.type === 'journal') startBy(h, e.date);
    draftKey = ''; S.put(e); go('#/diario');
  },
  cal: d => { calDate = +d.n ? L.addDays(calDate, +d.n) : today(); render(); },
  calday: d => { sel = d.d; go('#/hoje'); },
  hm: d => { hmonth = L.monthStart(+d.n > 0 ? L.addDays(L.monthEnd(hmonth), 1) : L.addDays(L.monthStart(hmonth), -1)); render(); },
  rmode: d => { rep.mode = d.m; render(); },
  rnav: d => {
    const n = +d.n;
    if (!n) rep.date = today();
    else if (rep.mode === 'week') rep.date = L.addDays(rep.date, 7 * n);
    else if (rep.mode === 'month') rep.date = n > 0 ? L.addDays(L.monthEnd(rep.date), 1) : L.addDays(L.monthStart(rep.date), -1);
    else rep.date = `${+rep.date.slice(0, 4) + n}-01-01`;
    render();
  },
  ttoggle: () => { if (tm.start) { tm.acc = elapsedMs(); tm.start = 0; } else tm.start = Date.now(); saveTm(); render(); },
  treset: () => { tm = { ...tm, start: 0, acc: 0 }; saveTm(); render(); },
  tsave: () => {
    const h = S.get(tm.habit), m = Math.round(elapsedMs() / 60000);
    if (!h) return toast('Escolha um hábito');
    if (m < 1) return toast('Espere pelo menos um minuto');
    S.setLog(h.id, today(), Math.round(((S.logsOf(h)[today()] ?? 0) + (h.unit === 'horas' ? m / 60 : m)) * 100) / 100);
    A.treset(); toast(`${m} min somados a ${h.name}`);
  },
  logout: async () => {
    await S.syncNow();
    const n = S.pending() + Social.pending();
    ask('Sair da conta?', n ? `${n} mudanças ainda não foram enviadas e serão perdidas neste aparelho. Conecte à internet antes de sair.` : 'A cópia deste aparelho será apagada. Seus hábitos continuam salvos na sua conta.', 'Sair', async () => {
      await Promise.race([Push.disable().catch(() => {}), new Promise(r => setTimeout(r, 3000))]);
      localStorage.removeItem('habitos.medalhas.' + Auth.user().id); $('#notes').innerHTML = ''; S.forget(); Social.forget(); localStorage.removeItem('habitos.timer'); tm = { start: 0, acc: 0, habit: '' }; draft = null; draftKey = ''; jf = { q: '', label: '', kind: '' };
      Auth.logout(); go('#/hoje'); render();
    });
  },
  signmode: () => { loginMail = $('#lmail').value.trim(); signing = !signing; app.innerHTML = vLogin(); $('#lmail').focus(); },
  forgot: async () => {
    const m = $('#lmail');
    loginMail = m.value.trim();
    if (!loginMail || !m.checkValidity()) { $('#lerr').textContent = 'Digite seu e-mail primeiro.'; return m.focus(); }
    try { await Auth.recover(loginMail); toast('Se a conta existir, você vai receber um e-mail.'); } catch (e) { $('#lerr').textContent = e instanceof TypeError ? 'Sem conexão. Verifique a internet.' : e.message; }
  },
  savename: async () => { const n = $('#pname').value.trim(); if (!n) return toast('Digite seu nome'); if (await attempt(() => Social.act('set_name', { p_name: n }))) render(); },
  profile: () => {
    if (!Social.isLoaded()) return toast('Precisa de internet para abrir o perfil');
    pf = { name: Social.me()?.name ?? '', photo: myPhoto() };
    profileSheet();
  },
  pickphoto: () => {
    const i = document.createElement('input');
    i.type = 'file'; i.accept = 'image/*';
    i.onchange = async () => { try { pf.photo = await shrinkPhoto(i.files[0]); profileSheet(); } catch { toast('Não foi possível usar essa foto. Tente outra.'); } };
    i.click();
  },
  nophoto: () => { pf.photo = null; profileSheet(); },
  saveprofile: async (d, el) => {
    const name = pf.name.trim(), photo = pf.photo;
    if (!name) return toast('Digite seu nome');
    el.disabled = true;
    const ok = await attempt(async () => {
      if (name !== Social.me()?.name) await Social.act('set_name', { p_name: name });
      if (photo !== myPhoto()) await Social.act('set_photo', { p_photo: photo });
    }, 'Perfil salvo');
    el.disabled = false;
    if (ok) { dlg.close(); if (!editing()) render(); }
  },
  share: async () => {
    if (navigator.share) { try { await navigator.share({ text: F.shareText() }); } catch { /* cancelado */ } return; }
    try { await navigator.clipboard.writeText(F.shareText()); toast('Convite copiado. Cole na conversa com seu amigo.'); } catch { toast('Seu código: ' + F.myCode()); }
  },
  addfriend: async () => { const c = $('#fcode').value.trim(); if (!c) return toast('Digite o código do amigo'); if (await attempt(() => Social.act('add_friend', { p_code: c }), 'Pedido enviado')) { $('#fcode') && ($('#fcode').value = ''); render(); } },
  fyes: d => attempt(() => Social.act('accept_friend', { p_user: d.id }), 'Agora vocês são amigos'),
  fno: d => attempt(() => Social.act('remove_friend', { p_user: d.id })),
  fmenu: d => ask('Desfazer amizade?', 'Vocês continuam nos grupos que já têm em comum.', 'Desfazer', () => A.fno(d)),
  tyes: d => attempt(() => Social.act('join_team', { p_team: d.id }), 'Você entrou no grupo'),
  tno: d => attempt(() => Social.act('leave_team', { p_team: d.id, p_user: Social.me().id })),
  tinvite: d => attempt(() => Social.act('invite_team', { p_team: d.t, p_user: d.id }), 'Convite enviado'),
  tkick: d => ask('Remover do grupo?', 'O progresso dessa pessoa sai do grupo.', 'Remover', () => attempt(() => Social.act('leave_team', { p_team: d.t, p_user: d.id }))),
  ginv: d => { draft.invite = draft.invite.includes(d.id) ? draft.invite.filter(x => x !== d.id) : [...draft.invite, d.id]; render(); },
  saveteam: async (d, el) => {
    const t = { ...draft, id: d.id, name: draft.name.trim(), target: Number(draft.target) };
    if (!t.name) return toast('Dê um nome ao grupo');
    if (!(t.target > 0)) return toast('A meta precisa ser maior que zero');
    if (!t.start) return toast('Escolha a data de início');
    if (t.period === 'total' && !t.end) return toast('Escolha a data final');
    if (t.end && t.end < t.start) return toast('A data final vem antes do início');
    const { members, ...p } = t;
    el.disabled = true;
    const id = await attempt(() => Social.act('save_team', { p }), 'Grupo salvo');
    el.disabled = false;
    if (id) { draftKey = ''; go('#/grupo/' + id); }
  },
  gmenu: d => { const own = Social.team(d.id).owner === Social.me().id, id = esc(d.id); sheet(own ? `<h2>Grupo</h2><button class="b" data-a="go" data-to="#/editargrupo/${id}">Editar</button><button class="b red" data-a="gdel" data-id="${id}">Apagar grupo</button>` : `<h2>Grupo</h2><button class="b red" data-a="gleave" data-id="${id}">Sair do grupo</button>`); },
  gdel: d => ask('Apagar grupo?', 'O grupo e o progresso de todos serão apagados. Não dá para desfazer.', 'Apagar', async () => { if (await attempt(() => Social.act('delete_team', { p_team: d.id }), 'Grupo apagado')) go('#/amigos'); }),
  gleave: d => ask('Sair do grupo?', 'Seu progresso sai do grupo.', 'Sair', async () => { if (await attempt(() => Social.act('leave_team', { p_team: d.id, p_user: Social.me().id }), 'Você saiu do grupo')) go('#/amigos'); }),
  pushon: async (d, el) => { el.disabled = true; await attempt(() => Push.enable(), 'Lembretes ligados neste aparelho'); render(); },
  pushtest: () => attempt(() => Push.test(), 'Enviado. A notificação chega em alguns segundos.'),
  pushoff: async (d, el) => { el.disabled = true; await attempt(() => Push.disable(), 'Lembretes desligados'); render(); },
  opennote: (d, el) => { el.parentNode.remove(); draftKey = ''; go(d.to); },
  closenote: (d, el) => el.parentNode.remove(),
  react: d => { const t = Social.team(d.t), m = t?.members.find(x => x.id === d.id); if (m) sheet(F.reactBody(t, m, myCheers())); },
  newcheer: d => { const t = Social.team(d.t), m = t?.members.find(x => x.id === d.id); if (m) { sheet(F.newCheerBody(t, m, d.e)); if (matchMedia('(hover:hover)').matches) $(d.e ? '#emomsg' : '#emo').focus(); } },
  pickemo: d => { $('#emo').value = d.e; },
  sendcheer: async (d, el) => {
    const e = $('#emo').value.trim(), m = $('#emomsg').value.trim();
    if (!L.isEmoji(e)) return toast('Escolha um emoji só');
    if (!m) { $('#emomsg').focus(); return toast('Escreva uma mensagem curta'); }
    if (Social.cheered(d.t, d.id, e)) return toast('Você já mandou essa hoje');
    save('habitos.reacoes', [[e, m], ...myCheers().filter(x => x[0] !== e)].slice(0, 8));
    await A.cheer({ ...d, e, m }, el);
  },
  cheer: async (d, el) => { el.disabled = true; if (await attempt(() => Social.act('send_cheer', { p_team: d.t, p_to: d.id, p_emoji: d.e, ...(d.m && { p_msg: d.m }) }), d.e === '👉' ? 'Cutucada enviada' : 'Reação enviada')) dlg.close(); else el.disabled = false; },
  cheers: () => { sheet(F.cheersBody(Social.cheers())); Social.act('see_cheers').catch(() => {}); },
  gtoday: d => { sel = today(); teamSheet(Social.team(d.id)); },
  gtick: d => teamSheet(Social.team(d.id)),
  syncnow: async () => { await S.syncNow(); toast(S.status.msg); },
  export: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([S.exportData()], { type: 'application/json' })); a.download = `habitos-${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); },
  import: () => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json'; i.onchange = async () => { try { toast(`${S.importData(await i.files[0].text())} registros importados`); } catch { toast('Esse arquivo não é uma cópia válida'); } }; i.click(); },
};

/* ---------- Rotas e eventos ---------- */
const VIEWS = { hoje: vToday, novo: vNew, form: () => vForm(), editar: vForm, habito: vHabit, tarefa: vTodo, diario: vJournal, entrada: vEntry, calendario: vCal, relatorios: vRep, conquistas: vMedals, semana: vWeek, ano: vYear, cronometro: vTimer, arquivados: vArch, config: vCfg, amigos: vFriends, grupo: vTeam, novogrupo: () => vTeamForm(), editargrupo: vTeamForm };
let lastHash = null;
function render() {
  if (recovery?.token || !Auth.user()) {
    if (!$('.gate')) { dlg.close(); app.innerHTML = vLogin(); } else if (!!recovery?.token !== !!$('#lnew')) app.innerHTML = vLogin();
    lastHash = null;
    return;
  }
  L.setOff(S.daysOff());
  const [r, ...args] = route(), top = $('main')?.scrollTop ?? 0, same = lastHash === location.hash;
  // Uma sincronização não recomeça a animação da tela.
  if (r === 'ano' && $('.story') && yshown === `${yroute()}/${ystep}`) return;
  const html = VIEWS[r]?.(...args);
  if (html == null) { lastHash = null; location.replace('#/hoje'); return; }
  app.innerHTML = html;
  $('main').scrollTop = same ? top : r === 'calendario' ? 400 : 0;
  lastHash = location.hash;
  if (r === 'ano') { Story.fitText(app); Story.countUp(app); }
}
addEventListener('hashchange', () => {
  dlg.close();
  const r = route()[0];
  if (r !== 'form') draftKey = '';
  if (r !== 'novo') find = '';
  ystep = 0; yshown = '';
  hmonth = sel;
  W.reset();
  render();
});
document.addEventListener('click', e => {
  if (e.target === dlg) return dlg.close();
  const el = e.target.closest('[data-a]');
  if (el) A[el.dataset.a]?.(el.dataset, el);
});
document.addEventListener('submit', e => { e.preventDefault(); if (e.target.matches('[data-login]')) submitLogin(e.target); });
document.addEventListener('mousedown', e => {
  const b = e.target.closest('[data-fmt]');
  if (!b) return;
  e.preventDefault();
  $('#ed').focus();
  if (b.dataset.fmt === 'check') {
    // A caixa de seleção sempre começa em uma linha própria.
    document.execCommand('defaultParagraphSeparator', false, 'div');
    if ($('#ed').textContent.trim() || $('#ed input')) document.execCommand('insertParagraph');
    document.execCommand('formatBlock', false, 'div');
    document.execCommand('insertHTML', false, '<input type="checkbox">&nbsp;');
  }
  else document.execCommand(b.dataset.fmt, false, b.dataset.v || null);
});
document.addEventListener('pointerdown', e => {
  const g = e.target.closest('.grip');
  if (!g || e.button) return;
  e.preventDefault(); drag = g.closest('.orow'); drag.classList.add('drag');
});
document.addEventListener('pointermove', e => { if (drag) dragMove(e.clientY); });
for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, () => { if (drag) { drag.classList.remove('drag'); drag = null; saveOrder(); } });
document.addEventListener('pointerdown', e => { yheld = e.target.matches('.yprev, .ynext') ? Date.now() : 0; $('.story')?.classList.toggle('hold', !!yheld); });
for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, () => $('.story')?.classList.remove('hold'));
document.addEventListener('animationend', e => { if (e.animationName === 'yfill') A.ystep({ n: 1 }); });
document.addEventListener('contextmenu', e => { if (e.target.matches('.yprev, .ynext')) e.preventDefault(); });
document.addEventListener('keydown', e => {
  if (route()[0] === 'ano' && $('.story') && ['ArrowLeft', 'ArrowRight'].includes(e.key)) return A.ystep({ n: e.key === 'ArrowLeft' ? -1 : 1 });
  if (e.key !== 'Enter' && e.key !== ' ') return;
  if (e.target.matches('[data-fmt]')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })); }
  else if (e.target.matches('[tabindex][data-a]')) { e.preventDefault(); e.target.click(); }
});
document.addEventListener('input', e => {
  const el = e.target, f = el.dataset?.f;
  if (el.id === 'mv') { md.value = +el.value; $('#mpct').textContent = el.value + '%'; $('#mscale').innerHTML = moodScale(md.value); }
  else if (el.dataset?.mk) md.vals[el.dataset.mk] = el.value;
  else if (el.dataset?.mg) (draft.g ??= {})[el.dataset.mg] = el.value;
  else if (el.id === 'wkey') { W.pick(el.value); render(); }
  else if (el.dataset?.ph) { Photos.choose(el.dataset.ph, el.value); render(); }
  else if (el.id === 'mat') md.at = el.value.slice(0, 16);
  else if (el.id === 'ptime') pc.time = el.value;
  else if (el.id === 'pfname') pf.name = el.value;
  else if (el.id === 'mtext') md.text = el.value;
  else if (el.id === 'ed') draft.html = el.innerHTML;
  else if (f === 'quit') { const t = new Date(el.value).getTime(); if (t <= Date.now()) draft.quitAt = t; }
  else if (f === 'goalsOn') { draft.goalsOn = el.checked; render(); }
  else if (f && draft) {
    if (f === 'wunit' && draft.g?.peso) draft.g.peso = String(W.convert(Number(draft.g.peso), W.massUnit(draft), el.value));
    draft[f] = el.value;
    if (f === 'name' && $('#hname')) $('#hname').textContent = el.value || 'Personalizado';
    if ($('#gaphint') && (f === 'gap' || f === 'since')) $('#gaphint').textContent = gapText(draft);
    if ('r' in el.dataset) render();
  } else if (el.id === 'find') { find = el.value; const p = el.selectionStart; render(); const n = $('#find'); n.focus(); n.setSelectionRange(p, p); }
  else if (el.id === 'jq') { jf.q = el.value; jmax = 60; $('#entries').innerHTML = entryCards(); }
  else if (el.dataset?.j) { jf[el.dataset.j] = el.value; jmax = 60; $('#entries').innerHTML = entryCards(); }
  else if (el.dataset?.t) { tm[el.dataset.t] = el.value; saveTm(); render(); }
});
document.addEventListener('change', e => { if (e.target.type === 'checkbox' && e.target.closest('#ed')) { e.target.toggleAttribute('checked', e.target.checked); draft.html = $('#ed').innerHTML; } });
// Colar no diário entra como texto simples.
document.addEventListener('paste', e => { if (e.target.closest?.('#ed')) { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); } });
document.addEventListener('scroll', e => { if (e.target.classList?.contains('tags')) tagArrow(); }, true);
let tx = null;
document.addEventListener('touchstart', e => { tx = e.target.closest('#strip') ? e.touches[0].clientX : null; }, { passive: true });
document.addEventListener('touchend', e => { if (tx == null) return; const dx = e.changedTouches[0].clientX - tx; if (Math.abs(dx) > 50) { sel = L.addDays(sel, dx < 0 ? 7 : -7); render(); } });

// Uma sincronização não pode redesenhar a tela no meio de uma digitação.
const editing = () => ['novo', 'form', 'editar', 'tarefa', 'entrada', 'novogrupo', 'editargrupo'].includes(route()[0]);
S.onChange(why => {
  if (why === 'status') { document.querySelectorAll('.sync').forEach(x => (x.textContent = syncText())); if (S.status.state === 'ok') shareMedals(); }
  else if (why === 'auth') { yshown = ''; Push.check().catch(() => {}); draftKey = ''; dlg.close(); render(); }
  else if (why === 'local' || !editing()) render();
  if (why !== 'status' && Auth.user()) { L.setOff(S.daysOff()); checkMedals(why === 'local'); }
});
Push.onChange(() => { if (Auth.user() && route()[0] === 'config') render(); });
Photos.onChange(() => { if (Auth.user() && route()[0] === 'habito' && W.tab() === 'fotos') render(); });
// Antes da mensagem, a lista guardava só o emoji.
const myCheers = () => { const l = local('habitos.reacoes', []); return Array.isArray(l) ? l.map(x => (Array.isArray(x) ? [x[0], String(x[1] ?? '')] : [x, ''])).filter(x => L.isEmoji(x[0])) : []; };
// Avisos no canto da tela.
Social.onNews(list => {
  const box = $('#notes'), extra = list.length - 4;
  for (const n of list.slice(0, 4)) addNote(`${n.who ? avatar(n.name, Social.photo(n.who), 36) : ''}<span><b>${esc(n.name)}</b> ${esc(n.text)}</span><i>${n.icon}</i>`, n.to);
  if (extra > 0) addNote(`<span>E mais ${extra} ${extra === 1 ? 'novidade' : 'novidades'}</span>`, '#/amigos');
  while (box.children.length > 5) box.firstChild.remove();
});
function addNote(html, to) {
  const el = document.createElement('div');
  el.className = 'ntf';
  el.innerHTML = `<button data-a="opennote" data-to="${esc(to)}">${html}</button><button class="nx" data-a="closenote" aria-label="Fechar aviso">${ic('x', 18)}</button>`;
  $('#notes').append(el);
  setTimeout(() => el.remove(), 12000);
}
Social.onChange(err => {
  if (Auth.user()) shareMedals();
  if (err) toast(err.message);
  if (!Auth.user() || editing() || (route()[0] === 'amigos' && document.activeElement?.matches('#fcode, #pname'))) return;
  render();
});
function wake() {
  const t = today();
  if (t !== lastDay) { if (sel === lastDay) sel = t; lastDay = t; if (!editing()) render(); }
  S.syncNow();
  Social.refresh();
}
// Grupos e cutucadas chegam rápido com o app aberto.
setInterval(() => { if (!document.hidden && Social.teams().length) Social.refresh(); }, 15000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
addEventListener('online', () => S.syncNow());
setInterval(() => { if (!document.hidden) wake(); }, 60000);
$('#ver').textContent = 'v' + VERSION;
render();
if (Auth.user()) checkMedals(false);
if (recovery?.error) { recovery = null; toast('Esse link expirou. Peça um novo em Esqueci a senha.'); }
S.syncNow();
Social.refresh();
if ('serviceWorker' in navigator && location.hostname !== '127.0.0.1' && location.hostname !== 'localhost') navigator.serviceWorker.register('sw.js');
Push.check().catch(() => {});
