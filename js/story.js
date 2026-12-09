// Retrospectiva do ano: telas em sequência e imagem para compartilhar.
import { MONTHS, WEEKDAYS } from './year.js';
import { ic, esc, hex, num, unitOf, moodOf } from './ui.js';
const cap = s => s[0].toUpperCase() + s.slice(1);
const many = (n, one, more) => `${num(n)} ${n === 1 ? one : more}`;
const bars = (list, labels, hi) => `<div class="ybars" aria-hidden="true">${list.map((v, i) => `<div class="${i === hi ? 'hi' : ''}"><i style="height:${Math.max(2, v / Math.max(...list, 1) * 100)}%"></i><span>${labels[i]}</span></div>`).join('')}</div>`;

// Cada tela: [cor, conteúdo].
export function slides(d, name) {
  const out = [['#9fa8da', `<small>Retrospectiva</small><b class="huge">${d.year}</b><p>${name ? `${esc(name)}, esse` : 'Esse'} foi o seu ano${d.partial ? ' até agora' : ''}.</p><em>Toque para continuar</em>`]];
  if (d.total) {
    out.push(['#f6df95', `<small>Neste ano você fez</small><b class="huge">${num(d.total)}</b><p>${d.total === 1 ? 'registro' : 'registros'} nos seus hábitos, em ${many(d.days, 'dia diferente', 'dias diferentes')}.</p>`]);
    out.push(['#98d0c9', `<small>Seu melhor mês foi</small><b>${cap(MONTHS[d.month])}</b><p>${many(d.months[d.month], 'registro', 'registros')}</p>${bars(d.months, MONTHS.map(m => m[0].toUpperCase()), d.month)}`]);
    out.push(['#f7a1ab', `<small>Seu dia mais forte é</small><b>${cap(WEEKDAYS[d.weekday])}</b><p>${many(d.week[d.weekday], 'registro', 'registros')} no ano</p>${bars(d.week, WEEKDAYS.map(m => m[0].toUpperCase()), d.weekday)}`]);
  }
  if (d.champ) out.push([hex(d.champ.h.color), `<small>Seu hábito campeão</small><b>${esc(d.champ.h.name)}</b><p>Feito em ${many(d.champ.days, 'dia', 'dias')}${d.champ.sum ? `, somando ${num(d.champ.sum)} ${esc(unitOf(d.champ.h.unit, d.champ.sum))}` : ''}.</p>`]);
  if (d.run) out.push(['#f7c97f', `<small>Sua maior sequência</small><b class="huge">🔥 ${num(d.run.n)}</b><p>${esc(d.run.unit)} em sequência de <strong>${esc(d.run.h.name)}</strong>.</p>`]);
  if (d.tasks || d.notes || d.mood != null) out.push(['#c0acdb', `<small>E ainda teve</small><ul>${d.tasks ? `<li><b>${num(d.tasks)}</b>${d.tasks === 1 ? 'tarefa concluída' : 'tarefas concluídas'}</li>` : ''}${d.notes ? `<li><b>${num(d.notes)}</b>${d.notes === 1 ? 'nota no diário' : 'notas no diário'}</li>` : ''}${d.mood != null ? `<li><b>${moodOf(d.mood)[1]} ${Math.round(d.mood)}%</b>de humor médio</li>` : ''}</ul>`]);
  out.push(['#1a1a1a', null]);
  return out;
}
export function story(list, step, fresh, image, hide) {
  const [c, body] = list[step], last = step === list.length - 1;
  return `<div class="screen story ${last ? 'end' : ''}" style="--c:${c}"><div class="yseg" role="progressbar" aria-label="Progresso" aria-valuemin="1" aria-valuemax="${list.length}" aria-valuenow="${step + 1}">${list.map((_, i) => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div><button class="yx" data-a="go" data-to="#/relatorios" aria-label="Fechar retrospectiva">${ic('x', 26)}</button><button class="yprev" data-a="ystep" data-n="-1" aria-label="Tela anterior" ${step ? '' : 'disabled'}></button>${last ? '' : '<button class="ynext" data-a="ystep" data-n="1" aria-label="Próxima tela"></button>'}<main><div class="ybody ${fresh ? 'yin' : ''}" aria-live="polite">${last ? `<img id="yimg" alt="Resumo do seu ano" ${image ? `src="${image}"` : ''}><button class="b l" data-a="yshare">Compartilhar imagem</button><button class="b" data-a="yhide" aria-pressed="${hide}">${hide ? 'Mostrar nomes dos hábitos' : 'Esconder nomes dos hábitos'}</button>` : body}</div></main></div>`;
}

// Resumo em imagem, 1080 x 1350.
export async function draw(d, hide) {
  await document.fonts?.ready;
  const W = 1080, H = 1350, c = document.createElement('canvas'), x = c.getContext('2d'), font = (w, s) => `${w} ${s}px Inter, system-ui, sans-serif`;
  c.width = W; c.height = H;
  x.fillStyle = '#141416'; x.fillRect(0, 0, W, H);
  x.textBaseline = 'alphabetic';
  x.fillStyle = '#f2f2f2'; x.font = font(700, 108); x.fillText(`Meu ${d.year}`, 70, 180);
  x.fillStyle = '#b5b5b5'; x.font = font(400, 40); x.fillText(d.partial ? `em hábitos, até ${+d.to.slice(8)} de ${MONTHS[+d.to.slice(5, 7) - 1]}` : 'em hábitos', 74, 245);
  const tiles = [];
  if (d.total) tiles.push(['Registros', num(d.total), `em ${many(d.days, 'dia', 'dias')}`, '#f6df95'], ['Melhor mês', cap(MONTHS[d.month]), many(d.months[d.month], 'registro', 'registros'), '#98d0c9']);
  if (d.champ) tiles.push(hide ? ['Hábito campeão', many(d.champ.days, 'dia', 'dias'), '', hex(d.champ.h.color)] : ['Hábito campeão', d.champ.h.name, `em ${many(d.champ.days, 'dia', 'dias')}`, hex(d.champ.h.color)]);
  if (d.run) tiles.push(['Maior sequência', `🔥 ${num(d.run.n)} ${d.run.unit}`, hide ? '' : d.run.h.name, '#f7c97f']);
  if (d.total) tiles.push(['Dia mais forte', cap(WEEKDAYS[d.weekday]), '', '#f7a1ab']);
  if (d.tasks) tiles.push(['Tarefas', num(d.tasks), d.tasks === 1 ? 'concluída' : 'concluídas', '#c0acdb']);
  else if (d.notes) tiles.push(['Diário', many(d.notes, 'nota', 'notas'), '', '#c0acdb']);
  const G = 28, tw = (W - 140 - G) / 2, th = 290, fit = (t, w, s, weight, min) => {
    for (x.font = font(weight, s); x.measureText(t).width > w && s > min; x.font = font(weight, s)) s -= 2;
    const l = [...t];
    if (x.measureText(t).width > w) { while (l.length && x.measureText(l.join('') + '…').width > w) l.pop(); t = l.join('') + '…'; }
    return t;
  };
  tiles.forEach(([label, value, sub, color], i) => {
    const wide = i === tiles.length - 1 && i % 2 === 0, w = wide ? W - 140 : tw, X = 70 + (i % 2) * (tw + G), Y = 310 + Math.floor(i / 2) * (th + G);
    x.fillStyle = color; x.beginPath(); x.roundRect(X, Y, w, th, 32); x.fill();
    x.fillStyle = '#16161ccc'; x.font = font(500, 34); x.fillText(label, X + 34, Y + 70);
    x.fillStyle = '#16161c'; x.fillText(fit(value, w - 68, 66, 700, 38), X + 34, Y + 168);
    if (sub) { x.fillStyle = '#16161ccc'; x.fillText(fit(sub, w - 68, 34, 400, 26), X + 34, Y + 232); }
  });
  x.fillStyle = '#b5b5b5'; x.font = font(500, 32); x.fillText('Hábitos', 70, H - 46);
  x.textAlign = 'right'; x.fillText((location.host + location.pathname).replace(/\/$/, ''), W - 70, H - 46);
  return c;
}
