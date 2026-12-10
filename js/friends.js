// Telas de amigos e grupos. Nomes vêm de outras pessoas: sempre passam por esc().
import * as L from './logic.js';
import * as Social from './social.js';
import { avatar, ic, esc, hex, num, unitOf } from './ui.js';

export const CHEERS = [['👏', 'Parabéns', 'mandou parabéns'], ['🔥', 'Está voando', 'disse que você está voando'], ['💪', 'Força', 'mandou força'], ['👉', 'Cutucar', 'cutucou você']];
const PERIOD = { day: 'por dia', week: 'por semana', month: 'por mês' };
const br = d => d.split('-').reverse().join('/');
export const teamGoal = t => `${num(t.target)} ${esc(unitOf(t.unit, Number(t.target)))} ${t.period === 'total' ? 'até ' + br(t.end) : PERIOD[t.period]}`;
const kind = t => (t.mode === 'sum' ? 'Meta somada' : 'Meta individual');
const code = c => `${c.slice(0, 5)}-${c.slice(5)}`;
export const shareText = () => `Me adicione no app Hábitos com o código ${code(Social.me().code)}: ${location.origin}${location.pathname}`;
export const myCode = () => code(Social.me().code);
const sec = (icon, t) => `<div class="sec">${ic(icon, 20)}<span>${t}</span></div>`;
const row = (id, name, right) => `<div class="row plain">${avatar(name, Social.photo(id))}<span class="t">${esc(name)}</span>${right}</div>`;
const small = (a, label, data, cls = '') => `<button class="mini ${cls}" data-a="${a}" ${data}>${label}</button>`;
export const bar = (p, color) => `<div class="pbar" style="--c:${hex(color)}" role="progressbar" aria-valuenow="${Math.round(p)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${Math.min(100, p)}%"></i></div>`;

const summary = (t, v) => (t.mode === 'sum' ? `${num(v.total)} / ${num(t.target)} ${esc(unitOf(t.unit, Number(t.target)))}` : `${v.doneCount} de ${v.rows.length} cumpriram`);
const UNIT = { day: ['dia', 'dias'], week: ['semana', 'semanas'], month: ['mês', 'meses'] }, NOW = { day: 'hoje', week: 'nesta semana', month: 'neste mês' };
const run = (t, n) => `${num(n)} ${UNIT[t.period][n === 1 ? 0 : 1]} em sequência`;
function streakCard(t, meId) {
  const s = L.teamStreak(t, L.ymd(new Date()));
  if (!s || t.start > L.ymd(new Date())) return '';
  const why = s.n ? 'manter a sequência' : 'começar uma sequência', names = s.missing.map(m => (m.id === meId ? 'você' : esc(m.name))).sort((a, b) => (b === 'você') - (a === 'você'));
  const who = names.length > 3 ? `${names.length} pessoas` : names.length > 1 ? `${names.slice(0, -1).join(', ')} e ${names.at(-1)}` : names[0];
  const text = s.over ? '' : s.now ? (t.mode === 'sum' ? `O grupo já cumpriu a meta ${NOW[t.period]}.` : `Todo mundo já cumpriu ${NOW[t.period]}.`)
    : t.mode === 'sum' ? `Faltam ${num(s.left)} ${esc(unitOf(t.unit, s.left))} ${NOW[t.period]} para ${why}.` : who ? `Falta${names.length > 1 ? 'm' : ''} ${who} ${NOW[t.period]} para ${why}.` : '';
  return `<div class="fire ${s.n ? 'on' : ''}"><i>🔥</i><div><b>${s.n ? run(t, s.n) : 'Sem sequência ainda'}</b>${text ? `<span>${text}</span>` : ''}${s.best > s.n ? `<span>Recorde: ${num(s.best)} ${UNIT[t.period][s.best === 1 ? 0 : 1]}</span>` : ''}</div></div>`;
}
function card(t) {
  const v = L.teamView(t, L.ymd(new Date()), Social.me().id);
  const s = L.teamStreak(t, L.ymd(new Date()));
  return `<div class="card team" tabindex="0" role="link" data-a="go" data-to="#/grupo/${esc(t.id)}" style="--c:${hex(t.color)}"><div class="tt"><span class="pill">${esc(t.name)}</span><span>${v.rows.length} ${v.rows.length === 1 ? 'membro' : 'membros'}</span></div><p>${kind(t)} · ${teamGoal(t)}</p>${bar(v.percent, t.color)}<p>${summary(t, v)}${s?.n ? ` · 🔥 ${run(t, s.n)}` : ''}</p></div>`;
}
function ranking(me, fr) {
  if (me.medals == null || !fr.length) return '';
  const all = [{ ...me, self: true }, ...fr].sort((a, b) => b.medals - a.medals || a.name.localeCompare(b.name));
  return `${sec('medal', 'Ranking de medalhas')}<div class="list">${all.map(p => `<div class="row plain rank ${p.self ? 'me' : ''}" style="--c:#9fa8da"><span class="ti">${all.findIndex(x => x.medals === p.medals) + 1}</span>${avatar(p.name, Social.photo(p.id), 36)}<span class="t">${p.self ? 'Você' : esc(p.name)}</span><span class="v">🏅 ${num(p.medals)}</span></div>`).join('')}</div>`;
}
export function friendsBody() {
  const me = Social.me();
  if (!me) return Social.isLoaded()
    ? `<p class="hint">Escolha o nome que seus amigos vão ver. Eles só veem esse nome, sua foto, quantas medalhas você tem e o seu progresso nos grupos. Seus hábitos, tarefas e diário continuam privados.</p><label class="f">Seu nome<input class="in" id="pname" maxlength="40" autocomplete="nickname"></label><div class="foot in-page"><button class="b l" data-a="savename">Começar</button></div>`
    : '<div class="empty"><b>Carregando…</b>Precisa de internet na primeira vez</div>';
  const req = Social.requests(), sent = Social.sent(), fr = Social.friends(), inv = Social.invites(), teams = Social.teams();
  return `${inv.length ? `${sec('people', 'Convites para grupos')}<div class="list">${inv.map(t => `<div class="card team" style="--c:${hex(t.color)}"><div class="tt"><span class="pill">${esc(t.name)}</span></div><p>${esc(t.ownerName)} convidou você<br>${kind(t)} · ${teamGoal(t)}</p><div class="two">${small('tno', 'Recusar', `data-id="${esc(t.id)}"`)}${small('tyes', 'Participar', `data-id="${esc(t.id)}"`, 'l')}</div></div>`).join('')}</div>` : ''}
${req.length ? `${sec('people', 'Pedidos de amizade')}<div class="list">${req.map(f => row(f.id, f.name, small('fno', 'Recusar', `data-id="${esc(f.id)}"`) + small('fyes', 'Aceitar', `data-id="${esc(f.id)}"`, 'l'))).join('')}</div>` : ''}
${sec('flag', 'Grupos de metas')}${teams.map(card).join('')}${teams.length ? '' : '<p class="hint">Crie um grupo para cumprir metas com seus amigos.</p>'}<div class="foot in-page"><button class="b l" data-a="go" data-to="#/novogrupo">${ic('plus', 20)}Criar grupo</button></div>
${sec('people', 'Amigos')}<div class="list">${fr.map(f => row(f.id, f.name, `<button class="mini" data-a="fmenu" data-id="${esc(f.id)}" aria-label="Remover ${esc(f.name)}">${ic('x', 18)}</button>`)).join('')}${sent.map(f => row(f.id, f.name, `<span class="mut">Aguardando</span><button class="mini" data-a="fno" data-id="${esc(f.id)}" aria-label="Cancelar pedido">${ic('x', 18)}</button>`)).join('')}</div>
${ranking(me, fr)}<label class="f">Adicionar amigo<input class="in" id="fcode" placeholder="Código do amigo" autocapitalize="characters" autocomplete="off" spellcheck="false" maxlength="14"></label><div class="foot in-page"><button class="b" data-a="addfriend">Enviar pedido</button></div>
${sec('smile', 'Meu código')}<p class="hint">Envie este código para quem quiser adicionar você. Você confirma cada pedido.</p><div class="code">${code(me.code)}</div><div class="foot in-page"><button class="b" data-a="profile">Meu perfil</button><button class="b l" data-a="share">Enviar código</button></div>`;
}

export const IDEAS = ['🎉', '❤️', '😂', '😮', '😢', '😡', '🥳', '🤩', '😎', '🤡', '💩', '🫡', '🙏', '👀', '👑', '⚡', '🚀', '⭐', '🏆', '🐢', '🦁', '🍕', '☕', '💤'];
// `own`: reações [emoji, mensagem] que a pessoa já criou neste aparelho.
export function reactBody(t, m, own) {
  const tile = (e, label, msg = '', a = 'cheer') => { const on = Social.cheered(t.id, m.id, e); return `<button data-a="${a}" data-m="${esc(msg)}" data-t="${esc(t.id)}" data-id="${esc(m.id)}" data-e="${esc(e)}" aria-label="${esc(label || 'Reagir com ' + e)}" ${on ? 'disabled' : ''}><b>${esc(e)}</b>${on ? 'Enviado' : esc(label)}</button>`; };
  return `<h2>${esc(m.name)}</h2><p>Uma reação de cada por dia</p><div class="cheers">${CHEERS.map(([e, l]) => tile(e, l)).join('')}</div>${own.length ? `<div class="cheers own">${own.map(([e, m]) => tile(e, m || 'Escrever', m, m ? 'cheer' : 'newcheer')).join('')}</div>` : ''}<button class="b" data-a="newcheer" data-t="${esc(t.id)}" data-id="${esc(m.id)}">${ic('plus', 20)}Criar reação</button>`;
}
export const newCheerBody = (t, m, e = '') => `<h2>Criar reação</h2><p>Um emoji e uma mensagem curta para ${esc(m.name)}</p><input class="in emo" id="emo" maxlength="32" autocomplete="off" aria-label="Emoji" placeholder="🙂" value="${esc(e)}"><div class="emos">${IDEAS.map(e => `<button data-a="pickemo" data-e="${e}" aria-label="${e}">${e}</button>`).join('')}</div><p class="small">No celular, use o teclado de emojis. No Windows, tecla Windows + ponto.</p><input class="in" id="emomsg" maxlength="40" autocomplete="off" aria-label="Mensagem" placeholder="Mensagem, ex.: Bora treinar!"><button class="b l" data-a="sendcheer" data-t="${esc(t.id)}" data-id="${esc(m.id)}">Enviar</button><button class="b" data-a="react" data-t="${esc(t.id)}" data-id="${esc(m.id)}">Voltar</button>`;
export const cheersBody = list => `<h2>Reações</h2>${list.map(c => `<div class="row plain">${avatar(c.name, Social.photo(c.from))}<span class="t"><b>${esc(c.name)}</b> ${c.msg ? esc(c.msg) : CHEERS.find(x => x[0] === c.emoji)?.[2] ?? 'reagiu'}<small>${esc(c.teamName)}</small></span><span class="em">${L.isEmoji(c.emoji) ? esc(c.emoji) : ''}</span></div>`).join('')}<button class="b l" data-a="close">Fechar</button>`;

export const newTeam = date => ({ name: '', color: '#9fa8da', mode: 'sum', target: 100, unit: 'km', period: 'month', start: date, end: '', invite: [] });
export function teamFormBody(d, isNew, h) {
  const opt = h.opts, radio = (k, t, s) => `<label class="radio two-line"><input type="radio" name="mode" data-f="mode" data-r value="${k}" ${d.mode === k ? 'checked' : ''}><span>${t}<small>${s}</small></span></label>`;
  const fr = Social.friends();
  return `<label class="f">Nome do grupo<input class="in" data-f="name" maxlength="40" value="${esc(d.name)}" placeholder="Ex.: Corrida da firma"></label>
<div class="freq">${radio('sum', 'Meta somada', 'O progresso de todos soma para um total')}${radio('each', 'Meta individual', 'Cada pessoa precisa cumprir a meta')}</div>
<div class="mid">${d.mode === 'sum' ? 'O grupo todo, pelo menos' : 'Cada pessoa, pelo menos'}<div>${h.stepper('target', d.target)}<select class="in" data-f="unit" aria-label="Unidade">${opt(h.units.map(u => [u, unitOf(u, 2)]), d.unit)}</select></div>por<div><select class="in" data-f="period" data-r aria-label="Período">${opt([['day', 'Dia'], ['week', 'Semana'], ['month', 'Mês'], ['total', 'Até uma data']], d.period)}</select></div></div>
${isNew ? '' : '<p class="hint">Os registros já feitos continuam contando, mesmo se a unidade mudar.</p>'}<label class="f">Começa em<input class="in" type="date" data-f="start" value="${esc(d.start)}"></label><label class="f">${d.period === 'total' ? 'Termina em' : 'Termina em (opcional)'}<input class="in" type="date" data-f="end" value="${esc(d.end ?? '')}"></label>${h.swatches(d.color)}
${isNew ? `${sec('people', 'Convidar amigos')}${fr.length ? `<div class="list">${fr.map(f => row(f.id, f.name, `<button class="mini ${d.invite.includes(f.id) ? 'l' : ''}" data-a="ginv" data-id="${esc(f.id)}" aria-pressed="${d.invite.includes(f.id)}">${d.invite.includes(f.id) ? 'Convidado' : 'Convidar'}</button>`)).join('')}</div>` : '<p class="hint">Você ainda não tem amigos aqui. Pode criar o grupo agora e convidar depois.</p>'}` : ''}`;
}

export function teamBody(t) {
  const meId = Social.me().id, owner = t.owner === meId, v = L.teamView(t, L.ymd(new Date()), meId);
  const when = { day: 'hoje', week: 'nesta semana', month: 'neste mês', total: 'até agora' }[t.period];
  const unit = esc(unitOf(t.unit, 2)), inGroup = new Set(t.members.map(m => m.id));
  const waiting = t.members.filter(m => !m.joined), can = owner ? Social.friends().filter(f => !inGroup.has(f.id)) : [];
  return `<div class="big"><b>${t.mode === 'sum' ? `${num(v.total)} / ${num(t.target)}` : `${v.doneCount} / ${v.rows.length}`}</b><span>${t.mode === 'sum' ? `${unit} ${when}` : `cumpriram a meta ${when}`}</span>${bar(v.percent, t.color)}${t.end && t.end < L.ymd(new Date()) ? '<span>Meta encerrada</span>' : ''}</div>
${streakCard(t, meId)}
${sec('flag', 'Classificação')}<div class="list">${v.rows.map((m, i) => `<div class="row plain rank ${m.id === meId ? 'me' : ''}" style="--c:${hex(t.color)}"><span class="ti">${i + 1}</span>${avatar(m.name, Social.photo(m.id), 36, t.color)}<span class="t">${m.id === meId ? 'Você' : esc(m.name)}${m.id === t.owner ? ' <small>criou o grupo</small>' : ''}<span class="rv">${num(m.value)} ${t.mode === 'each' ? `/ ${num(t.target)} ` : ''}${unit}${t.mode === 'each' && m.value >= t.target ? `<span class="ok">${ic('check', 18)}</span>` : ''}</span>${bar(m.value / t.target * 100, t.color)}</span>${Social.canCheer() && m.id !== meId ? `<button class="mini react" data-a="react" data-t="${esc(t.id)}" data-id="${esc(m.id)}" aria-label="Reagir a ${esc(m.name)}">${Social.sentTo(t.id, m.id).slice(0, 3).map(esc).join('') || ic('smile', 22)}</button>` : ''}${owner && m.id !== meId ? `<button class="mini" data-a="tkick" data-t="${esc(t.id)}" data-id="${esc(m.id)}" aria-label="Remover ${esc(m.name)}">${ic('x', 16)}</button>` : ''}</div>`).join('')}</div>
${waiting.length || can.length ? `${sec('people', 'Convidar amigos')}<div class="list">${waiting.map(m => row(m.id, m.name, `<span class="mut">Convidado</span><button class="mini" data-a="tkick" data-t="${esc(t.id)}" data-id="${esc(m.id)}" aria-label="Cancelar convite">${ic('x', 16)}</button>`)).join('')}${can.map(f => row(f.id, f.name, small('tinvite', 'Convidar', `data-t="${esc(t.id)}" data-id="${esc(f.id)}"`))).join('')}</div>` : owner ? '<p class="hint">Adicione amigos para poder convidá-los.</p>' : ''}`;
}
