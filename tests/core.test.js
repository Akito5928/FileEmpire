import test from 'node:test';
import assert from 'node:assert';
import Real from '7z-wasm';
import { readFileSync } from 'node:fs';
const wasmBinary = readFileSync('node_modules/7z-wasm/7zz.wasm');
const SevenZip = o => Real({ ...o, wasmBinary });
import { buildArgs, parseTime, safePath } from '../src/core.js';
import { sevenZip } from '../src/sevenzip.js';
test('時間とコマンド', () => {
  assert.equal(parseTime('00:01:15.500'), 75.5);
  assert.ok(buildArgs('mp3').args.includes('libmp3lame'));
  assert.throws(() => buildArgs('trim', { start: '10', end: '5' }));
});
test('危険なパスを拒否', () => { for (const p of ['../a', '/a', 'C:\\a', '\\\\host\\a']) assert.throws(() => safePath(p)); });
for (const [format, password] of [['zip', ''], ['7z', ''], ['7z', 'secret']]) test(`${format} 往復 ${password ? 'パスワード付き' : ''}`, async () => {
  const files = () => [{ name: 'dir/a.txt', data: new TextEncoder().encode('hello') }];
  const { outputs } = await sevenZip(SevenZip, { op: 'create', files: files(), format, level: 5, password });
  const r = await sevenZip(SevenZip, { op: 'extract', files: [outputs[0]], password });
  assert.equal(new TextDecoder().decode(r.outputs[0].data), 'hello');
});
import { sniff } from '../src/check.js';
test('形式判定', () => { assert.equal(sniff(new Uint8Array([80, 75, 3, 4])), 'zip'); assert.equal(sniff(new Uint8Array([0, 0, 0, 32, 102, 116, 121, 112])), 'mp4'); });
import { extraArgs } from '../src/args.js';
test('追加引数の検証', () => { assert.deepEqual(extraArgs('-r 30'), ['-r', '30']); assert.throws(() => extraArgs('-i /etc/passwd')); });
import { parseCommand } from '../src/cli.js';
test('コマンド解析', () => {
  assert.deepEqual(parseCommand('ffmpeg -i "a b.mp4" o.mp3').args, ['-i', 'a b.mp4', 'o.mp3']);
  for (const l of ['rm -rf x', '7z x a.7z -o/tmp', 'ffmpeg -i http://x o.mp4', '7z a ../o.7z .']) assert.throws(() => parseCommand(l));
});
test('7z コマンド実行', async () => {
  const data = () => new TextEncoder().encode('hi');
  const a = await sevenZip(SevenZip, { op: 'cli', args: ['a', 'o.7z', '.'], files: [{ name: 'd/a.txt', data: data() }] });
  const x = await sevenZip(SevenZip, { op: 'cli', args: ['x', 'o.7z', '-oout'], files: [{ name: 'o.7z', data: a.outputs[0].data }] });
  assert.equal(x.outputs[0].path, 'out/d/a.txt');
});
test('GIF向けの指定', () => {
  assert.ok(buildArgs('webm').args.join(' ').includes('-auto-alt-ref 0'));
  assert.ok(buildArgs('mp4').args.includes('yuv420p'));
});
import { targets, convertArgs } from '../src/formats.js';
test('変換先の候補', () => {
  assert.ok(!targets('a.gif').includes('mp3') && targets('a.gif').includes('webm'));
  assert.equal(targets('a.7z')[0], '展開');
  assert.equal(convertArgs('gif').args.at(-1), 'out.gif');
});
