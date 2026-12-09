import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { encrypt, vapid, newKeys, allowed, b64 } from '../supabase/functions/push/webpush.js';

test('notificação: o aparelho consegue abrir a mensagem', async () => {
  const ua = crypto.createECDH('prime256v1'), pub = ua.generateKeys(), auth = crypto.randomBytes(16);
  const out = Buffer.from(await encrypt('{"title":"Água 💧"}', b64(pub), b64(auth)));
  const salt = out.subarray(0, 16), n = out[20], as = out.subarray(21, 21 + n), body = out.subarray(21 + n);
  assert.equal(out.readUInt32BE(16), 4096);
  const h = (s, ikm, info, len) => Buffer.from(crypto.hkdfSync('sha256', ikm, s, info, len));
  const ikm = h(auth, ua.computeSecret(as), Buffer.concat([Buffer.from('WebPush: info\0'), pub, as]), 32);
  const d = crypto.createDecipheriv('aes-128-gcm', h(salt, ikm, 'Content-Encoding: aes128gcm\0', 16), h(salt, ikm, 'Content-Encoding: nonce\0', 12));
  d.setAuthTag(body.subarray(-16));
  const plain = Buffer.concat([d.update(body.subarray(0, -16)), d.final()]);
  assert.equal(plain.at(-1), 2);
  assert.equal(plain.subarray(0, -1).toString(), '{"title":"Água 💧"}');
});
test('notificação: assinatura VAPID confere', async () => {
  const k = await newKeys(), head = await vapid('https://fcm.googleapis.com/fcm/send/x', k);
  const [, t, pub] = head.match(/^vapid t=(.+), k=(.+)$/), [a, b, sig] = t.split('.');
  assert.equal(pub, k.public_key);
  assert.equal(JSON.parse(Buffer.from(b, 'base64url')).aud, 'https://fcm.googleapis.com');
  const { d, key_ops, ...jwk } = k.private_key;
  assert.ok(crypto.verify('sha256', Buffer.from(`${a}.${b}`), { key: crypto.createPublicKey({ key: jwk, format: 'jwk' }), dsaEncoding: 'ieee-p1363' }, Buffer.from(sig, 'base64url')));
});
test('notificação: só vai para serviços conhecidos', () => {
  assert.ok(allowed('https://web.push.apple.com/abc') && allowed('https://wns2-by3p.notify.windows.com/w/?t=1'));
  for (const u of ['http://fcm.googleapis.com/x', 'https://evil.com/fcm.googleapis.com/', 'https://fcm.googleapis.com.evil.com/', 'https://fcm.googleapis.com@evil.com/']) assert.ok(!allowed(u), u);
});
