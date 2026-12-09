// Fotos de progresso. Ficam só no banco, na conta da pessoa: são pesadas demais para a cópia local.
// Cada foto é um registro `photo:<hábito>:<id>`, que a sincronização normal ignora.
import * as Auth from './auth.js';
import { esc, ic } from './ui.js';

const JPEG = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
const st = { hid: null, list: null, error: '', a: null, b: null };
let listeners = [];
export const onChange = f => listeners.push(f);
const emit = () => listeners.forEach(f => f());
const clear = () => { st.hid = null; st.list = null; st.a = st.b = null; st.error = ''; };
Auth.onAuth(clear);

async function call(path, opt = {}) {
  const me = Auth.user()?.id;
  for (let i = 0; ; i++) {
    const t = await Auth.token(i > 0);
    if (!t || Auth.user()?.id !== me) throw new Error('Entre na sua conta.');
    try { return await Auth.api(path, { ...opt, token: t }); } catch (e) { if (e.status !== 401 || i) throw e; }
  }
}
const like = hid => `id=like.${encodeURIComponent(`photo:${hid}:*`)}`;
const erase = q => call(`/rest/v1/records?${q}`, { method: 'PATCH', body: { data: { kind: 'photo', deleted: true } } });

const PAGE = 6;
async function load(hid) {
  clear(); st.hid = hid;
  const list = [];
  try {
    for (let from = 0; ; from += PAGE) {
      const rows = await call(`/rest/v1/records?select=id,data&${like(hid)}&data->>src=not.is.null&order=id.asc&limit=${PAGE}&offset=${from}`, { method: 'GET' });
      if (st.hid !== hid) return;
      for (const { id, data } of rows) if (JPEG.test(data?.src) && /^\d{4}-\d\d-\d\d$/.test(data.date)) list.push({ id, date: data.date, src: data.src });
      st.list = list.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
      emit();
      if (rows.length < PAGE) return;
    }
  } catch (e) {
    if (st.hid !== hid) return;
    st.error = e instanceof TypeError ? 'Precisa de internet para ver as fotos.' : e.message;
    emit();
  }
}
export async function add(hid, date, src) {
  const id = `photo:${hid}:${crypto.randomUUID()}`;
  await call('/rest/v1/rpc/push_records', { body: { items: [{ id, kind: 'photo', habitId: hid, date, src, updatedAt: Date.now() }] } });
  clear();
}
export async function remove(id) { await erase(`id=eq.${encodeURIComponent(id)}`); clear(); }
export const removeAll = hid => erase(like(hid)).then(clear);
export const get = id => st.list?.find(p => p.id === id);
export const choose = (side, id) => { st[side] = id; };
export const retry = clear;

const br = d => d.split('-').reverse().join('/');
export function view(h, weightOn) {
  if (st.hid !== h.id) load(h.id);
  if (st.error) return `<div class="empty short"><b>${esc(st.error)}</b></div><div class="foot in-page"><button class="b" data-a="pretry">Tentar de novo</button></div>`;
  if (!st.list) return '<div class="empty short"><b>Carregando fotos…</b></div>';
  const l = st.list;
  if (!l.length) return '<div class="empty short"><b>Nenhuma foto ainda</b>Adicione uma hoje e outra daqui a algumas semanas para comparar.<br><br>As fotos não aparecem para amigos nem grupos. Quem administra o app tem acesso técnico ao banco.</div>';
  const a = get(st.a) ?? l[0], b = get(st.b) ?? l.at(-1);
  const pick = (side, p, label) => `<figure><select class="in" data-ph="${side}" aria-label="${label}">${l.map(x => `<option value="${esc(x.id)}" ${x === p ? 'selected' : ''}>${br(x.date)}</option>`).join('')}</select><img src="${esc(p.src)}" alt="${label}, ${br(p.date)}"><figcaption>${label}${weightOn(p.date) ? `<b>${weightOn(p.date)}</b>` : ''}</figcaption></figure>`;
  const days = Math.round((new Date(b.date) - new Date(a.date)) / 864e5);
  return `${l.length > 1 ? `<div class="ba">${pick('a', a, 'Antes')}${pick('b', b, 'Depois')}</div>${days > 0 ? `<p class="hint center">${days} ${days === 1 ? 'dia' : 'dias'} entre as fotos</p>` : ''}` : '<p class="hint center">Com a segunda foto, aparece aqui o antes e depois.</p>'}
<div class="sec">${ic('camera', 20)}<span>Todas as fotos</span></div><div class="pgrid">${[...l].reverse().map(p => `<button data-a="pview" data-id="${esc(p.id)}" aria-label="Foto de ${br(p.date)}"><img src="${esc(p.src)}" alt=""><small>${br(p.date)}</small></button>`).join('')}</div>`;
}
// Reduz mantendo a proporção.
export async function shrink(file, max = 960) {
  const url = await new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = no; f.readAsDataURL(file); });
  const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
  const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
  if (!c.width || !c.height) throw new Error('imagem vazia');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  x.imageSmoothingQuality = 'high';
  x.drawImage(img, 0, 0, c.width, c.height);
  let out = '';
  for (const q of [0.82, 0.7, 0.55, 0.4]) { out = c.toDataURL('image/jpeg', q); if (out.length <= 180000) break; }
  return out;
}
