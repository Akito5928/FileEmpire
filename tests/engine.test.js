// 配布するFFmpegエンジンそのもので、代表的な変換先を試す
import test from 'node:test';
import assert from 'node:assert';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { VIDEO, AUDIO, IMAGE, ffArgs } from '../src/formats.js';
const create = createRequire(import.meta.url)('../node_modules/@ffmpeg/core/dist/umd/ffmpeg-core.js');
const wasmBinary = readFileSync('node_modules/@ffmpeg/core/dist/umd/ffmpeg-core.wasm');
for (const to of Object.keys({ ...VIDEO, ...AUDIO, ...IMAGE })) test(to, async () => {
  const core = await create({ wasmBinary });
  const src = to in AUDIO ? 'in.wav' : 'in.gif';
  core.exec('-f', 'lavfi', '-i', to in AUDIO ? 'sine=duration=0.3' : 'color=red:s=65x49:d=0.3', src);
  core.reset();
  core.FS.writeFile('input.' + src.slice(3), core.FS.readFile(src));
  core.exec(...ffArgs(to, src));
  assert.equal(core.ret, 0);
  assert.ok(core.FS.readFile('out.' + to).length > 0);
});
