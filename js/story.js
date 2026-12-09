// Retrospectiva do ano: telas em sequência e imagem para compartilhar.
import { MONTHS, WEEKDAYS, persona } from './year.js';
import { ic, esc, hex, num, unitOf, moodOf } from './ui.js';
const INK = '#101010', WHITE = '#ffffff', LIME = '#cdf564', RED = '#ff4b33', PINK = '#ff7ad9', BLUE = '#4329ff', SUN = '#ffd84d', VIOLET = '#8a3ffc', TEAL = '#14d3b4';
const cap = s => s[0].toUpperCase() + s.slice(1);
const many = (n, one, more) => `${num(n)} ${n === 1 ? one : more}`;
// Estrela de n pontas centrada em 0,0; serve para o SVG e para o canvas.
const star = (n, R, r) => 'M' + Array.from({ length: n * 2 }, (_, i) => { const a = Math.PI * i / n - Math.PI / 2, d = i % 2 ? r : R; return `${(Math.cos(a) * d).toFixed(2)} ${(Math.sin(a) * d).toFixed(2)}`; }).join('L') + 'Z';
const burst = (n, r, color, cls = '') => `<svg class="yburst ${cls}" viewBox="-100 -100 200 200" aria-hidden="true"><path d="${star(n, 100, r)}" fill="${color}"/></svg>`;
// Letra do maior tamanho que cabe na largura da tela.
const fit = (t, max) => `font-size:${Math.max(8, Math.min(max, 148 / Math.max(...t.split(/\s+/).map(w => w.length)), 330 / t.length)).toFixed(1)}cqw`;
const huge = (t, color = '') => `<b class="yh" style="${fit(t, 24)}${color && `;color:${color}`}">${esc(t)}</b>`;
const count = (n, color) => `<b class="yn" data-count="${n}" style="font-size:${Math.min(46, 145 / num(n).length).toFixed(1)}cqw;color:${color}">${num(n)}</b>`;
const delay = i => `animation-delay:${(0.25 + i * 0.07).toFixed(2)}s`;

// Cada tela: { c: fundo, k: letra, art: desenho, body, low: texto embaixo }.
export function slides(d, name) {
  const out = [], year = String(d.year);
  out.push({
    c: RED, k: INK, cls: 'ycover',
    art: `<div class="yrows" aria-hidden="true">${[INK, LIME, WHITE, INK, LIME, WHITE, INK, LIME].map((c, i) => `<div style="color:${c}" class="${i % 2 ? 'rev' : ''}"><span>${(year + ' ').repeat(8)}</span></div>`).join('')}</div>`,
    body: `<div class="ytag">Retrospectiva ${year}</div><p class="yp">${name ? `${esc(name)}, esse` : 'Esse'} foi o seu ano${d.partial ? ' até agora' : ''}.</p>`, low: true,
  });
  if (d.total) {
    out.push({ c: BLUE, k: WHITE, art: burst(18, 82, VIOLET, 'spin'), cls: 'ymid', body: `<p class="yp">Você fez</p>${count(d.total, LIME)}<p class="yp">${d.total === 1 ? 'registro' : 'registros'} nos seus hábitos.<br>Em ${many(d.days, 'dia diferente', 'dias diferentes')}.</p>` });
    const mx = Math.max(...d.months);
    out.push({ c: LIME, k: INK, body: `<p class="yp">Ninguém segurou você em</p>${huge(cap(MONTHS[d.month]))}<p class="yp">${many(d.months[d.month], 'registro', 'registros')} em um mês só.</p>`,
      art: `<div class="ycols" aria-hidden="true">${d.months.map((v, i) => `<div class="${i === d.month ? 'hi' : ''}" style="height:${(10 + v / mx * 90).toFixed(1)}%;${delay(i)}"><span>${MONTHS[i][0].toUpperCase()}</span></div>`).join('')}</div>` });
    const wx = Math.max(...d.week);
    out.push({ c: PINK, k: INK, body: `<p class="yp">O seu dia é</p>${huge(cap(WEEKDAYS[d.weekday]))}`,
      art: `<div class="ylines" aria-hidden="true">${d.week.map((v, i) => `<div class="${i === d.weekday ? 'hi' : ''}" style="width:${(50 + v / wx * 50).toFixed(1)}%;${delay(i)}"><span>${cap(WEEKDAYS[i].split('-')[0])}</span><b>${num(v)}</b></div>`).join('')}</div>` });
  }
  if (d.champ) {
    out.push({ c: VIOLET, k: WHITE, cls: 'ymid', art: burst(12, 60, hex(d.champ.h.color), 'spin'), body: `<div class="yon"><p class="yp">Hábito nº 1</p>${huge(d.champ.h.name)}<p class="yp">${many(d.champ.days, 'dia', 'dias')}${d.champ.sum ? ` e ${num(d.champ.sum)} ${esc(unitOf(d.champ.h.unit, d.champ.sum))}` : ''}</p></div>` });
    if (d.tops.length > 1) out.push({ c: INK, k: WHITE, body: `<p class="yp">Seus hábitos mais feitos</p><ol class="ytop">${d.tops.map((t, i) => `<li style="--h:${hex(t.h.color)};${delay(i * 2)}"><i>${i + 1}</i><span>${esc(t.h.name)}<small>${many(t.days, 'dia', 'dias')}</small></span></li>`).join('')}</ol>` });
  }
  if (d.run) out.push({ c: RED, k: INK, cls: 'ymid', art: burst(24, 78, SUN, 'spin'), body: `<p class="yp">Sua maior sequência</p><div class="yecho" aria-hidden="true">${[3, 2, 1].map(() => `<b>${num(d.run.n)}</b>`).join('')}</div>${count(d.run.n, INK)}<p class="yp">${esc(d.run.unit)} sem parar de<br><strong>${esc(d.run.h.name)}</strong></p>` });
  const st = [];
  if (d.tasks) st.push([num(d.tasks), d.tasks === 1 ? 'tarefa concluída' : 'tarefas concluídas']);
  if (d.notes) st.push([num(d.notes), d.notes === 1 ? 'nota no diário' : 'notas no diário']);
  if (d.mood != null) st.push([`${moodOf(d.mood)[1]} ${Math.round(d.mood)}%`, 'de humor médio']);
  if (st.length) out.push({ c: TEAL, k: INK, body: `<p class="yp">E ainda teve mais</p><div class="ystick">${st.map(([a, b], i) => `<div style="${delay(i * 3)}"><b>${a}</b>${b}</div>`).join('')}</div>` });
  if (d.total) { const p = persona(d); out.push({ c: SUN, k: INK, cls: 'ymid', art: burst(16, 70, PINK, 'spin'), body: `<div class="yemo" aria-hidden="true">${p[0]}</div><p class="yp">Seu estilo no ano</p>${huge(p[1])}<p class="yp">${esc(p[2])}</p>` }); }
  out.push({ c: INK, k: WHITE, cls: 'yend' });
  return out;
}
export function story(list, step, image, hide) {
  const s = list[step], last = step === list.length - 1;
  return `<div class="screen story"><main class="ypanel ${s.cls ?? ''}" style="--c:${s.c};--k:${s.k}"><div class="yart">${s.art ?? ''}</div><div class="yseg" role="progressbar" aria-label="Progresso" aria-valuemin="1" aria-valuemax="${list.length}" aria-valuenow="${step + 1}">${list.map((_, i) => `<i class="${i < step || last ? 'on' : i === step ? 'now' : ''}"></i>`).join('')}</div><button class="yx" data-a="go" data-to="#/relatorios" aria-label="Fechar retrospectiva">${ic('x', 26)}</button><button class="yprev" data-a="ystep" data-n="-1" aria-label="Tela anterior" ${step ? '' : 'disabled'}></button>${last ? '' : '<button class="ynext" data-a="ystep" data-n="1" aria-label="Próxima tela"></button>'}<div class="ybody" aria-live="polite">${last ? `<img id="yimg" alt="Resumo do seu ano" ${image ? `src="${image}"` : ''}><button class="yb" data-a="yshare">Compartilhar</button><button class="yb alt" data-a="yhide" aria-pressed="${hide}">${hide ? 'Mostrar nomes dos hábitos' : 'Esconder nomes dos hábitos'}</button>` : s.body}</div></main></div>`;
}
// Diminui o que não couber na largura: a letra varia de um aparelho para outro.
export function fitText(root) {
  for (const el of root.querySelectorAll('.ybody .yh, .ybody .yn, .ycover .yp, .ytop span, .ystick b')) {
    let s = parseFloat(getComputedStyle(el).fontSize);
    while (el.scrollWidth > el.clientWidth + 1 && s > 16) el.style.fontSize = `${--s}px`;
    if (el.scrollWidth > el.clientWidth + 1) el.style.overflowWrap = 'anywhere';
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
  const F = '"Bricolage Grotesque", Inter, system-ui, sans-serif';
  try { await Promise.all([document.fonts.load(`800 80px ${F}`), document.fonts.load('600 40px Inter')]); } catch { /* usa a fonte do sistema */ }
  const W = 1080, H = 1920, M = 80, c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = W; c.height = H;
  const big = s => `800 ${s}px ${F}`, small = s => `600 ${s}px Inter, system-ui, sans-serif`;
  const write = (t, X, Y, w, font, s, min) => {
    for (x.font = font(s); x.measureText(t).width > w && s > min; x.font = font(s)) s -= 2;
    const l = [...t];
    if (x.measureText(t).width > w) { while (l.length && x.measureText(l.join('') + '…').width > w) l.pop(); t = l.join('') + '…'; }
    x.fillText(t, X, Y);
  };
  const p = d.total ? persona(d) : ['✨', '', ''];
  x.fillStyle = LIME; x.fillRect(0, 0, W, H);
  // Quadro com o ano repetido e a estrela no meio.
  x.save();
  x.beginPath(); x.roundRect(M, M, W - M * 2, 820, 48); x.clip();
  x.fillStyle = RED; x.fillRect(0, 0, W, H);
  x.font = big(250); x.textBaseline = 'alphabetic';
  [INK, LIME, WHITE, INK].forEach((k, i) => { x.fillStyle = k; x.fillText(`${d.year} ${d.year} ${d.year}`, M - 60 - (i % 2) * 330, 290 + i * 205); });
  x.translate(W / 2, 490); x.fillStyle = BLUE; x.fill(new Path2D(star(16, 310, 225)));
  x.textAlign = 'center'; x.font = `220px ${F}`; x.fillStyle = INK; x.fillText(p[0], 0, 78);
  x.restore();
  x.fillStyle = INK; x.textAlign = 'left';
  const col = (W - M * 2 - 50) / 2, X2 = M + col + 50, pair = (label, value, X, Y, w = col) => { x.font = small(34); x.fillText(label, X, Y); write(value, X, Y + 72, w, big, 66, 34); };
  const right = [];
  if (d.total) right.push(['Melhor mês', cap(MONTHS[d.month])]);
  if (d.run) right.push(['Maior sequência', `${num(d.run.n)} ${d.run.unit}`]);
  if (d.total) right.push(['Dia mais forte', cap(WEEKDAYS[d.weekday].split('-')[0])]);
  if (d.tasks) right.push(['Tarefas feitas', num(d.tasks)]);
  const names = !hide && d.tops.length, left = names ? [] : d.total ? [['Registros', num(d.total)], ['Dias ativos', num(d.days)], ['Hábitos feitos', num(d.kinds)]] : [];
  if (names) { x.font = small(34); x.fillText('Top hábitos', M, 1010); d.tops.forEach((t, i) => write(`${i + 1}  ${t.h.name}`, M, 1082 + i * 74, col, big, 50, 34)); }
  left.forEach(([a, b], i) => pair(a, b, M, 1010 + i * 150));
  right.slice(0, 3).forEach(([a, b], i) => pair(a, b, left.length || names ? X2 : M, 1010 + i * 150));
  if (p[1]) { x.font = small(34); x.fillText('Estilo do ano', M, 1530); write(p[1], M, 1650, W - M * 2, big, 124, 60); }
  x.fillStyle = INK; x.beginPath(); x.roundRect(M, 1740, W - M * 2, 100, 50); x.fill();
  x.fillStyle = LIME; x.font = big(42); x.fillText('Hábitos', M + 44, 1805);
  x.textAlign = 'right'; x.font = small(32); x.fillText(d.partial ? `${d.year}, até ${+d.to.slice(8)} de ${MONTHS[+d.to.slice(5, 7) - 1]}` : String(d.year), W - M - 44, 1802);
  return c;
}
