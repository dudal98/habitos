// Gera icon.png (512x512) com o mesmo desenho de icon.svg: node tools/icon.mjs
import { deflateSync, crc32 } from 'node:zlib';
import { writeFileSync } from 'node:fs';
const N = 512, raw = Buffer.alloc((N * 3 + 1) * N);
const seg = (x, y, a, b, c, d) => { const t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2))); return Math.hypot(x - a - t * (c - a), y - b - t * (d - b)); };
const box = (x, y) => { const qx = Math.abs(x - 256) - 60, qy = Math.abs(y - 256) - 60; return Math.abs(Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - 70); };
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  const a = Math.max(0, Math.min(1, 17.5 - box(x, y)));
  const b = Math.max(0, Math.min(1, 17.5 - Math.min(seg(x, y, 196, 262, 238, 304), seg(x, y, 238, 304, 322, 212))));
  [0x8f, 0x9a, 0xd6].forEach((c, i) => { const v = 0x15 * (1 - a) + c * a; raw[y * (N * 3 + 1) + 1 + x * 3 + i] = v * (1 - b) + 255 * b; });
}
const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), c = Buffer.alloc(4); l.writeUInt32BE(d.length); c.writeUInt32BE(crc32(b)); return Buffer.concat([l, b, c]); };
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(N, 0); ihdr.writeUInt32BE(N, 4); ihdr[8] = 8; ihdr[9] = 2;
writeFileSync('icon.png', Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
