// Retrospectiva do ano: telas em sequência e imagem para compartilhar.
import { MONTHS, WEEKDAYS, persona } from './year.js';
import { ic, esc, hex, num, moodOf } from './ui.js';
const cap = s => s[0].toUpperCase() + s.slice(1);
const many = (n, one, more) => `${num(n)} ${n === 1 ? one : more}`;
const date = s => `${+s.slice(8)} de ${MONTHS[+s.slice(5, 7) - 1]}`;
const TICKS = 64;
// Anel de traços em volta de um conteúdo.
const ring = (inner, cls = '') => `<div class="yring ${cls}"><svg viewBox="-100 -100 200 200" aria-hidden="true">${Array.from({ length: TICKS }, (_, i) => `<line y1="-99" y2="-86" transform="rotate(${(i * 360 / TICKS).toFixed(2)})"/>`).join('')}</svg><div>${inner}</div></div>`;
const count = n => `<b class="yn" data-count="${n}">${num(n)}</b>`;
const title = t => `<h2 class="yt">${t}</h2>`;
const delay = i => `style="animation-delay:${(0.15 + i * 0.14).toFixed(2)}s"`;

// Cada tela: { g: degradê, body }.
export function slides(d, name) {
  const out = [];
  out.push({ g: 'pink', cls: 'ycover', body: `${['💪', '📚', '✅', '💧'].map((e, i) => `<span class="yfloat f${i}" aria-hidden="true">${e}</span>`).join('')}${ring(`<strong>Hábitos</strong><span>FEITOS</span><em>EM ${d.year}</em>`, 'big')}<p class="yp">${name ? `${esc(name)}, esse` : 'Esse'} foi o seu ano${d.partial ? ' até agora' : ''}.</p>` });
  if (d.total) {
    const rows = [['Você marcou seus hábitos', d.total, d.total === 1 ? 'vez' : 'vezes'], ['Apareceu para cumprir em', d.days, d.days === 1 ? 'dia' : 'dias'], ['E cuidou de', d.kinds, d.kinds === 1 ? 'hábito' : 'hábitos diferentes']];
    out.push({ g: 'rose', body: `${title('Seu ano em hábitos')}<div class="ysteps">${rows.map(([a, n, u], i) => `<div ${delay(i)}><span>${a}</span><p>${count(n)} ${u}</p></div>`).join('')}</div>` });
  }
  if (d.champ) out.push({ g: 'lilac', body: `${title(d.tops.length > 1 ? 'Seus hábitos favoritos' : 'Seu hábito favorito')}<div class="yfav">${d.tops.slice(0, 3).map((t, i) => `<div ${delay(i)}>${ring(`<i style="--h:${hex(t.h.color)}">${esc([...t.h.name][0] ?? '')}</i>`, 'small')}<p>#${i + 1}<strong>${esc(t.h.name)}</strong>${many(t.days, 'dia', 'dias')}</p></div>`).join('')}</div>` });
  if (d.total) {
    const his = [[cap(MONTHS[d.month]), `Seu mês mais cheio, com ${many(d.months[d.month], 'registro', 'registros')}`], [cap(WEEKDAYS[d.weekday]), 'Seu dia mais forte da semana']];
    if (d.peak?.n > 1) his.push([`${d.peak.n}`, `hábitos em um dia só, ${date(d.peak.date)}`]);
    out.push({ g: 'aurora', body: `${title('Seus pontos altos')}<div class="yhi">${his.map(([a, b], i) => `<div ${delay(i)}><b class="yn">${a}</b><span>${b}</span></div>`).join('')}</div>` });
  }
  if (d.run) out.push({ g: 'blue', cls: 'ymid', body: `${ring(`<span>Sua maior sequência</span>${count(d.run.n)}<span>${esc(d.run.unit)}</span>`, 'big')}<p class="yp">sem parar de<strong>${esc(d.run.h.name)}</strong></p>` });
  const task = [], diary = [];
  if (d.tasks) { if (d.onTime != null) task.push([`${Math.round(d.onTime * 100)}%`, 'feitas no prazo']); task.push([cap(MONTHS[d.taskMonth]), 'o mês que mais rendeu']); }
  if (d.notes) diary.push([num(d.notes), d.notes === 1 ? 'nota escrita' : 'notas escritas']);
  if (d.mood != null) diary.push([`${Math.round(d.mood)}%`, `de humor médio ${moodOf(d.mood)[1]}`]);
  const block = (h, list, i) => `<div class="yblock" ${delay(i)}><h3>${h}</h3><div>${list.map(([a, b]) => `<p><b class="yn">${a}</b>${b}</p>`).join('')}</div></div>`;
  if (task.length || diary.length) out.push({ g: 'fire', body: `${title(task.length ? 'Suas tarefas' : 'Seu diário')}<div class="yblocks">${task.length ? block(many(d.tasks, 'tarefa concluída', 'tarefas concluídas'), task, 0) : ''}${diary.length ? block(task.length ? 'E no diário' : 'Seu ano em palavras', diary, 1) : ''}</div>` });
  if (d.total) { const p = persona(d); out.push({ g: 'violet', cls: 'ymid', body: `${ring(`<span class="yemo" aria-hidden="true">${p[0]}</span>`, 'big')}<p class="yp">Seu estilo é<strong class="yname">${esc(p[1])}</strong></p><p class="yp">${esc(p[2])}</p>` }); }
  out.push({ g: 'violet', cls: 'yend' });
  return out;
}
export function story(list, step, image, hide, year) {
  const s = list[step], last = step === list.length - 1;
  return `<div class="screen story"><main class="ypanel ${s.cls ?? ''}"><div class="yart g-${s.g}"><i></i></div><header class="yhead"><button class="yx" data-a="go" data-to="#/relatorios" aria-label="Fechar retrospectiva">${ic('x', 24)}</button><b>Hábitos</b><span>Retrô ’${String(year).slice(2)}</span></header><button class="yprev" data-a="ystep" data-n="-1" aria-label="Tela anterior" ${step ? '' : 'disabled'}></button>${last ? '' : '<button class="ynext" data-a="ystep" data-n="1" aria-label="Próxima tela"></button>'}<div class="ybody" aria-live="polite">${last ? `<img id="yimg" alt="Resumo do seu ano" ${image ? `src="${image}"` : ''}><button class="yb" data-a="yshare">Compartilhar</button><button class="yb alt" data-a="yhide" aria-pressed="${hide}">${hide ? 'Mostrar nome do hábito' : 'Esconder nome do hábito'}</button>` : s.body}</div><div class="yseg" role="progressbar" aria-label="Progresso" aria-valuemin="1" aria-valuemax="${list.length}" aria-valuenow="${step + 1}">${list.map((_, i) => `<i class="${i === step ? (last ? 'at' : 'at now') : ''}"></i>`).join('')}</div></main></div>`;
}
// Diminui o que não couber na largura: a letra varia de um aparelho para outro.
export function fitText(root) {
  for (const el of root.querySelectorAll('.ybody .yn, .ybody strong, .ybody .yt')) {
    let s = parseFloat(getComputedStyle(el).fontSize);
    while (el.scrollWidth > el.clientWidth + 1 && el.clientWidth && s > 15) el.style.fontSize = `${--s}px`;
    if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth) el.style.overflowWrap = 'anywhere';
  }
}
// Os números sobem até o valor.
export function countUp(root) {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  for (const el of root.querySelectorAll('[data-count]')) {
    const n = Number(el.dataset.count), t0 = performance.now();
    const tick = t => { const p = Math.min(1, Math.max(0, (t - t0) / 1100)); el.textContent = num(Math.round(n * (1 - (1 - p) ** 3))); if (p < 1 && el.isConnected) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }
}

// Resumo em imagem, no formato de story: 1080 x 1920.
export async function draw(d, hide) {
  try { await document.fonts.load('700 80px Inter'); } catch { /* usa a fonte do sistema */ }
  const W = 1080, H = 1920, M = 90, c = document.createElement('canvas'), x = c.getContext('2d'), f = (w, s) => `${w} ${s}px Inter, system-ui, sans-serif`;
  c.width = W; c.height = H;
  x.fillStyle = '#b48cf2'; x.fillRect(0, 0, W, H);
  for (const [X, Y, r, k] of [[60, 260, 900, '#e000ff'], [1080, 1500, 1150, '#ff0f4b'], [160, 1920, 900, '#f2258a'], [900, 150, 700, '#a9b4ff'], [380, 1060, 560, '#7d6bff']]) {
    const g = x.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, k); g.addColorStop(1, k + '00'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  }
  const write = (t, X, Y, w, weight, s, min) => {
    for (x.font = f(weight, s); x.measureText(t).width > w && s > min; x.font = f(weight, s)) s -= 2;
    const l = [...t];
    if (x.measureText(t).width > w) { while (l.length && x.measureText(l.join('') + '…').width > w) l.pop(); t = l.join('') + '…'; }
    x.fillText(t, X, Y);
  };
  x.textBaseline = 'alphabetic';
  x.save(); x.translate(W / 2, 520); x.strokeStyle = '#fff'; x.lineWidth = 5; x.lineCap = 'round';
  for (let i = 0; i < TICKS; i++) { x.beginPath(); x.moveTo(0, -345); x.lineTo(0, -300); x.stroke(); x.rotate(Math.PI * 2 / TICKS); }
  x.restore();
  x.textAlign = 'center';
  x.fillStyle = '#fff'; x.font = f(700, 104); x.fillText('Hábitos', W / 2, 490);
  x.font = f(600, 72); x.fillText('FEITOS', W / 2, 590);
  x.fillStyle = '#f6ff2e'; x.fillText(`EM ${d.year}`, W / 2, 684);
  if (d.total) {
    const p = persona(d);
    x.fillStyle = '#111'; x.font = f(600, 64); x.fillText('Meu estilo é', W / 2, 1030);
    x.fillStyle = '#fff'; write(p[1], W / 2, 1126, W - M * 2, 700, 92, 50);
  }
  const tiles = [];
  if (d.total) tiles.push([num(d.total), d.total === 1 ? 'Registro no ano' : 'Registros no ano']);
  if (d.champ) tiles.push(hide ? [num(d.days), 'Dias ativos'] : [d.champ.h.name, 'Hábito favorito']);
  if (d.run) tiles.push([`${num(d.run.n)} ${d.run.unit}`, 'Maior sequência']);
  if (d.tasks) tiles.push([num(d.tasks), d.tasks === 1 ? 'Tarefa feita' : 'Tarefas feitas']);
  if (d.total && tiles.length < 4) tiles.push([cap(MONTHS[d.month]), 'Melhor mês']);
  if (d.notes && tiles.length < 4) tiles.push([num(d.notes), 'Notas no diário']);
  x.textAlign = 'left';
  const col = (W - M * 2 - 50) / 2;
  tiles.slice(0, 4).forEach(([v, l], i) => {
    const X = M + (i % 2) * (col + 50), Y = 1330 + Math.floor(i / 2) * 210;
    x.fillStyle = '#f6ff2e'; write(v, X, Y, col, 700, 78, 40);
    x.fillStyle = '#fff'; x.font = f(500, 40); x.fillText(l, X, Y + 62);
  });
  x.fillStyle = '#111'; x.font = f(600, 38); x.fillText('Hábitos', M, 1830);
  x.textAlign = 'right'; x.font = f(500, 38); x.fillText(d.partial ? `Até ${date(d.to)}` : `Retrô ’${String(d.year).slice(2)}`, W - M, 1830);
  return c;
}
