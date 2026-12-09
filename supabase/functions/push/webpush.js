// Web Push (RFC 8291 e 8292) só com WebCrypto.
const te = new TextEncoder(), subtle = crypto.subtle;
export const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
export const unb64 = s => Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
const cat = (...l) => { const o = new Uint8Array(l.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of l) { o.set(x, i); i += x.length; } return o; };
const EC = { name: 'ECDH', namedCurve: 'P-256' }, DSA = { name: 'ECDSA', namedCurve: 'P-256' };

// Só os serviços de notificação dos navegadores.
export const allowed = u => /^https:\/\/(fcm\.googleapis\.com|[a-z0-9-]+\.push\.apple\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]+\.notify\.windows\.com)\//.test(u);

export async function newKeys() {
  const k = await subtle.generateKey(DSA, true, ['sign', 'verify']);
  return { public_key: b64(await subtle.exportKey('raw', k.publicKey)), private_key: await subtle.exportKey('jwk', k.privateKey) };
}
export async function vapid(endpoint, { public_key, private_key }) {
  const part = o => b64(te.encode(JSON.stringify(o)));
  const head = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: 'https://dudal98.github.io/habitos/' })}`;
  const key = await subtle.importKey('jwk', private_key, DSA, false, ['sign']);
  return `vapid t=${head}.${b64(await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, te.encode(head)))}, k=${public_key}`;
}
async function hkdf(salt, ikm, info, len) {
  const k = await subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, len * 8));
}
export async function encrypt(text, p256dh, auth) {
  const ua = unb64(p256dh), mine = await subtle.generateKey(EC, true, ['deriveBits']), pub = new Uint8Array(await subtle.exportKey('raw', mine.publicKey));
  const shared = new Uint8Array(await subtle.deriveBits({ name: 'ECDH', public: await subtle.importKey('raw', ua, EC, false, []) }, mine.privateKey, 256));
  const ikm = await hkdf(unb64(auth), shared, cat(te.encode('WebPush: info\0'), ua, pub), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await subtle.importKey('raw', await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']);
  const iv = await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  const data = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv }, key, cat(te.encode(text), new Uint8Array([2]))));
  return cat(salt, new Uint8Array([0, 0, 16, 0, pub.length]), pub, data);
}
