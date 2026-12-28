import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';
rmSync('dist', { recursive: true, force: true }); mkdirSync('dist/vendor/sevenzip', { recursive: true });
for (const p of ['index.html', 'manifest.webmanifest', 'app.css', 'src', 'licenses']) cpSync(p, 'dist/' + p, { recursive: true });
cpSync('node_modules/@ffmpeg/ffmpeg/dist/esm', 'dist/vendor/ffmpeg/lib', { recursive: true });
cpSync('node_modules/@ffmpeg/core/dist/esm', 'dist/vendor/ffmpeg/core', { recursive: true });
for (const f of ['7zz.es6.js', '7zz.wasm']) cpSync('node_modules/7z-wasm/' + f, 'dist/vendor/sevenzip/' + f);
const chunk = (type, data) => { const b = Buffer.concat([Buffer.from(type), data]), n = Buffer.alloc(4), c = Buffer.alloc(4); n.writeUInt32BE(data.length); c.writeUInt32BE(crc32(b)); return Buffer.concat([n, b, c]); };
for (const s of [192, 512]) {
  const head = Buffer.alloc(13); head.writeUInt32BE(s, 0); head.writeUInt32BE(s, 4); head.set([8, 2], 8);
  const rows = Buffer.alloc(s * (s * 3 + 1));
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const gold = x > s * .3 && x < s * .7 && y > s * .35 && y < s * .68 && (y > s * .52 || Math.abs((x / s - .3) % .2 - .1) > .1 - (y / s - .35) / 2);
    rows.set(gold ? [245, 185, 66] : [11, 16, 32], y * (s * 3 + 1) + 1 + x * 3);
  }
  writeFileSync(`dist/icon-${s}.png`, Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', head), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]));
}

// 全ファイルを事前キャッシュする（完全オフライン用）
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
const files = readdirSync('dist', { recursive: true }).filter(f => statSync('dist/' + f).isFile()).sort();
const hash = createHash('sha256'); files.forEach(f => hash.update(readFileSync('dist/' + f)));
writeFileSync('dist/sw.js', readFileSync('sw.js', 'utf8').replace('__HASH__', hash.digest('hex').slice(0, 12)).replace('__FILES__', JSON.stringify(['./', ...files])));
