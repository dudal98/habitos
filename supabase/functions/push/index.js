// Entrega notificações (Web Push). Quem chama é só o banco, com o segredo que ele mesmo criou.
// Não guarda nenhuma chave no código: o par VAPID nasce aqui na primeira chamada e fica no banco.
import { encrypt, vapid, newKeys, allowed } from './webpush.js';

const URL_ = Deno.env.get('SUPABASE_URL'), KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default;
const db = (path, method = 'GET', body) => fetch(`${URL_}/rest/v1/${path}`, { method, body: body && JSON.stringify(body), headers: { apikey: KEY, ...(KEY.startsWith('sb_') ? {} : { Authorization: `Bearer ${KEY}` }), 'Content-Type': 'application/json' } });

// Compara sem revelar, pelo tempo, quantas letras acertaram.
function same(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

Deno.serve(async req => {
  if (req.method !== 'POST') return new Response('', { status: 405 });
  const [cfg] = await (await db('push_config?select=secret,public_key,private_key')).json();
  if (!cfg || !same(req.headers.get('x-push-secret'), cfg.secret)) return new Response('', { status: 401 });
  const { init, subs = [], msg } = await req.json();
  if (init) {
    if (!cfg.public_key) await db('push_config?id=eq.1&public_key=is.null', 'PATCH', await newKeys());
    return new Response('ok');
  }
  if (!cfg.public_key) return new Response('', { status: 503 });
  const results = await Promise.all(subs.filter(s => allowed(s.endpoint)).map(async s => {
    try {
      const r = await fetch(s.endpoint, {
        method: 'POST', body: await encrypt(JSON.stringify(msg), s.p256dh, s.auth), signal: AbortSignal.timeout(10000),
        headers: { Authorization: await vapid(s.endpoint, cfg), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '3600', Urgency: 'high' },
      });
      // Aparelho que desinstalou ou bloqueou sai da lista.
      if (r.status === 404 || r.status === 410) await db('push_subs?endpoint=eq.' + encodeURIComponent(s.endpoint), 'DELETE');
      return r.status;
    } catch { return 0; }
  }));
  return Response.json(results);
});
