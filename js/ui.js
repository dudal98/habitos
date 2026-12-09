// Ícones, cores, sugestões e utilidades de tela.
const LIKE = '<path d="M4 11h3v9H4zM9 11l4-8c2 0 2.5 1.5 2 3l-.8 3H20l-2 11H9z" fill="currentColor" stroke="none"/>';
const P = {
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', left: '<path d="M15 5l-7 7 7 7"/>', right: '<path d="M9 5l7 7-7 7"/>',
  down: '<path d="M7 10l5 5 5-5"/>', up: '<path d="M7 14l5-5 5 5"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4M9.5 2.5h5M18 7l1.3-1.3"/>',
  chart: '<rect x="3" y="3" width="18" height="18" rx="2" fill="currentColor" stroke="none"/><path d="M8 16v-5M12 16V8M16 16v-2" stroke="#111"/>',
  list: '<path d="M4 6h11M4 11h11M4 16h6M13 17l2.5 2.5L20 14"/>', rows: '<path d="M4 5h16M4 19h16"/><rect x="4" y="9" width="16" height="6"/>',
  bullets: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.1M4.5 12h.1M4.5 18h.1"/>',
  flag: '<path d="M6 21V4h11l-2 4 2 4H6" fill="currentColor"/>', note: '<rect x="5" y="4" width="14" height="16" rx="1"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  fire: '<path d="M12 3c1 4 5 5.5 5 11a5 5 0 0 1-10 0c0-2 1-4 2-5 0 2 1 2 1 2 1-2 1-5 2-8z" fill="currentColor" stroke="none"/>',
  dots: '<g fill="currentColor" stroke="none"><circle cx="6" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="18" cy="12" r="1.8"/></g>',
  book: '<path d="M6 3h12v18H6z" fill="currentColor"/><path d="M9 3v7l2-1.5 2 1.5V3" fill="#111" stroke="none"/>', cal: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>',
  gear: '<circle cx="12" cy="12" r="3.5"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
  box: '<path d="M4 8v12h16V8M3 4h18v4H3zM10 12h4"/>', ban: '<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/>', smile: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14c1.5 3 5.5 3 7 0M9 9.5v.5M15 9.5v.5"/>',
  scale: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8 10a5 5 0 0 1 8 0M12 11l1.5-3"/>', checkbox: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 12l3 3 5-6"/>',
  people: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-4 3-6 6.500-6s6.500 2 6.500 6M16 5a3.500 3.500 0 0 1 0 6.500M18 14.500c2.500.8 3.500 3 3.500 5.500"/>',
  camera: '<path d="M4 8h4l2-3h4l2 3h4v11H4z"/><circle cx="12" cy="13" r="3.5"/>', save: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>', pen: '<path d="M4 6h11M4 11h7M4 16h5M12 19l1-3 6-6 2 2-6 6z"/>',
  like: LIKE, dislike: `<g transform="rotate(180 12 12)">${LIKE}</g>`, redo: '<path d="M18 8a7 7 0 1 0 1 5M19 4v5h-5"/>',
  week: '<rect x="3" y="5" width="18" height="14"/><path d="M9 5v14M15 5v14"/>', month: '<rect x="3" y="5" width="18" height="14"/><path d="M9 5v14M15 5v14M3 12h18"/>',
  year: '<g fill="currentColor" stroke="none">' + [4, 10, 16].flatMap(x => [4, 10, 16].map(y => `<rect x="${x}" y="${y}" width="4" height="4"/>`)).join('') + '</g>',
};
export const ic = (n, s = 24) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] ?? ''}</svg>`;
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const hex = c => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#9fa8da');
export const COLORS = ['#7f89c7', '#9fa8da', '#b3bce0', '#a3cdf0', '#61adea', '#4ac9d9', '#98d0c9', '#57b3aa', '#a9d4ab', '#b2d8b4', '#f6df95', '#f7c97f', '#f6ad94', '#f67f55', '#f7a1ab', '#e55384', '#c0acdb', '#a78dcf', '#b9c6c7', '#859aa3'];
export const UNITS = ['vez', 'minutos', 'horas', 'copos', 'páginas', 'passos', 'km', 'ml', 'litros', 'kcal', 'porções'];
// Faixas de 20 em 20, de 0 a 100: [início, emoji, nome].
export const MOODS = [[0, '😞', 'Péssimo'], [20, '🙁', 'Ruim'], [40, '😐', 'Razoável'], [60, '🙂', 'Bom'], [80, '😊', 'Ótimo']];
export const moodOf = v => MOODS[Math.max(0, Math.min(4, Math.floor(v / 20)))];
export const FEEL = ['Família', 'Amigos', 'Amor', 'Saúde', 'Atividade física', 'Trabalho', 'Estudos', 'Sono', 'Alimentação', 'Dinheiro', 'Lazer', 'Clima'];
export const num = v => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
export const unitOf = (u, n) => (u === 'vez' ? (n === 1 ? 'vez' : 'vezes') : u);

// nome, cor, meta, unidade, período
const c = (name, color, target = 1, unit = 'vez', period = 'day', extra = {}) => ({ name, color, target, unit, period, ...extra });
const neg = { goal: 'neg' };
// Medida corporal: a unidade fica em `wunit`.
const m = (name, color, wunit) => c(name, color, 1, 'vez', 'day', { wunit });
export const SUGGEST = [
  { type: 'count', icon: 'checkbox', title: 'Contagem', text: 'Acompanhe quantas vezes você faz uma atividade', rows: {
    'Físico': [c('Exercício', '#f7a1ab'), c('Correr', '#9fa8da', 3, 'vez', 'week'), c('Cardio', '#f6ad94', 30, 'minutos'), c('Musculação', '#57b3aa', 4, 'vez', 'week'), c('Passos', '#98d0c9', 10000, 'passos'), c('Caminhar', '#f7c97f', 30, 'minutos'), c('Ioga', '#f6df95'), c('Alongar', '#c0acdb', 2)],
    'Saúde': [c('Beber água', '#b3bce0', 8, 'copos'), c('Acordar cedo', '#f6df95'), c('Dormir cedo', '#c0acdb'), c('Comer frutas', '#57b3aa', 3, 'porções'), c('Passar fio dental', '#f6ad94'), c('Vitaminas', '#b2d8b4')],
    'Mente': [c('Ler', '#7f89c7', 30, 'minutos'), c('Estudar', '#f67f55', 2, 'horas'), c('Aprender', '#b2d8b4'), c('Meditar', '#f6ad94', 10, 'minutos'), c('Praticar idioma', '#a3cdf0', 20, 'minutos'), c('Tocar instrumento', '#a78dcf', 30, 'minutos')],
    'Casa': [c('Limpar', '#c0acdb', 2, 'vez', 'week'), c('Lavar louça', '#b9c6c7'), c('Lavar roupa', '#b3bce0', 1, 'vez', 'week'), c('Aspirar', '#859aa3', 1, 'vez', 'week'), c('Regar plantas', '#a9d4ab', 2, 'vez', 'week')],
    'Reduzir': [c('Menos cigarro', '#4ac9d9', 5, 'vez', 'day', neg), c('Menos álcool', '#a78dcf', 2, 'vez', 'week', neg), c('Menos doces', '#9fa8da', 1, 'vez', 'day', neg), c('Menos café', '#b9c6c7', 2, 'copos', 'day', neg), c('Menos telas', '#f7c97f', 2, 'horas', 'day', neg)] } },
  { type: 'quit', icon: 'ban', title: 'Parar', text: 'Veja há quanto tempo você parou com um mau hábito', rows: { '': [c('Parar de fumar', '#859aa3'), c('Parar de beber', '#e55384'), c('Sem redes sociais', '#61adea'), c('Sem açúcar', '#f7c97f'), c('Sem fast-food', '#f67f55'), c('Sem roer unhas', '#57b3aa')] } },
  { type: 'journal', icon: 'note', title: 'Diário', text: 'Acompanhe o quanto você escreve no diário', rows: { '': [c('Diário', '#c0acdb'), c('Autorreflexão', '#f6df95'), c('Afirmações positivas', '#9fa8da'), c('Gratidão', '#a3cdf0')] } },
  { type: 'mood', icon: 'smile', title: 'Humor', text: 'Acompanhe seu humor e suas emoções', rows: { '': [c('Humor', '#9fa8da')] } },
  { type: 'weight', icon: 'scale', title: 'Medidas', text: 'Acompanhe peso, gordura, músculos e centímetros', rows: {
    'Corpo': [m('Peso corporal', '#f6ad94', 'kg'), m('% Gordura corporal', '#f7c97f', '%'), m('% Massa muscular', '#57b3aa', '%')],
    'Em cm': [m('Cintura', '#f7a1ab', 'cm'), m('Abdômen', '#c0acdb', 'cm'), m('Quadril', '#9fa8da', 'cm'), m('Peito', '#a3cdf0', 'cm'), m('Braço', '#98d0c9', 'cm'), m('Coxa', '#b2d8b4', 'cm'), m('Panturrilha', '#f6df95', 'cm'), m('Pescoço', '#b9c6c7', 'cm')],
  } },
];

// O conteúdo do diário vem de dados sincronizados: só passa o que está nesta lista.
const TAGS = new Set(['B', 'I', 'U', 'S', 'STRONG', 'EM', 'STRIKE', 'DEL', 'UL', 'OL', 'LI', 'DIV', 'P', 'BR', 'SPAN', 'FONT', 'INPUT']);
const DROP = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'IFRAME', 'OBJECT', 'SVG', 'MATH', 'NOSCRIPT']);
export function clean(html) {
  const doc = new DOMParser().parseFromString(String(html ?? ''), 'text/html');
  const out = document.createElement('div');
  const walk = (from, to) => {
    for (const n of from.childNodes) {
      if (n.nodeType === 3) to.append(n.textContent);
      else if (n.nodeType === 1 && !DROP.has(n.tagName.toUpperCase())) {
        if (!TAGS.has(n.tagName)) { walk(n, to); continue; }
        const e = document.createElement(n.tagName);
        if (n.tagName === 'INPUT') { e.type = 'checkbox'; if (n.hasAttribute('checked')) e.setAttribute('checked', ''); }
        if (n.tagName === 'FONT' && /^#[0-9a-f]{6}$/i.test(n.color)) e.setAttribute('color', n.color);
        walk(n, e);
        to.append(e);
      }
    }
  };
  walk(doc.body, out);
  return out.innerHTML;
}
export const plain = html => new DOMParser().parseFromString(String(html ?? ''), 'text/html').body.textContent;
export const avatar = (name, src, size = 40, color = '#9fa8da') => `<span class="av" style="--s:${size}px;--c:${hex(color)}" aria-hidden="true">${src ? `<img src="${esc(src)}" alt="">` : esc([...(name || '?')][0]).toUpperCase()}</span>`;
// Corta o meio da imagem em um quadrado pequeno.
export async function shrinkPhoto(file, size = 192) {
  const url = await new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = no; f.readAsDataURL(file); });
  const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
  const c = document.createElement('canvas'), x = c.getContext('2d'), m = Math.min(img.naturalWidth, img.naturalHeight);
  if (!m) throw new Error('imagem vazia');
  c.width = c.height = size;
  x.fillStyle = '#fff'; x.fillRect(0, 0, size, size);
  x.imageSmoothingQuality = 'high';
  x.drawImage(img, (img.naturalWidth - m) / 2, (img.naturalHeight - m) / 2, m, m, 0, 0, size, size);
  for (const q of [0.85, 0.7, 0.5, 0.3]) { const out = c.toDataURL('image/jpeg', q); if (out.length <= 40000) return out; }
  throw new Error('imagem grande demais');
}
