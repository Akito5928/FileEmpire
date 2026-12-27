import { FFmpeg } from '../vendor/ffmpeg/index.js';
import { buildArgs } from './command.js';
const $ = (id) => document.getElementById(id);
let ffmpeg = null, busy = false, cancelled = false, url = null;
const read = () => buildArgs({ op: $('op').value, crf: $('crf').value, start: $('start').value, end: $('end').value });
function preview() {
  try { $('cmd').textContent = 'ffmpeg ' + read().args.join(' '); }
  catch (e) { $('cmd').textContent = e.message; }
}
for (const id of ['op', 'crf', 'start', 'end']) $(id).addEventListener('input', preview);
preview();
async function engine() {
  if (ffmpeg) return ffmpeg;
  $('status').textContent = 'エンジンを読み込み中';
  const f = new FFmpeg();
  f.on('log', ({ message }) => { $('log').textContent = ($('log').textContent + message + '\n').slice(-5000); });
  f.on('progress', ({ progress }) => {
    if (progress >= 0 && progress <= 1) $('bar').value = progress; else $('bar').removeAttribute('value');
  });
  ffmpeg = f;
  const at = (n) => new URL('../vendor/core/' + n, import.meta.url).href;
  await f.load({ coreURL: at('ffmpeg-core.js'), wasmURL: at('ffmpeg-core.wasm') });
  return f;
}
function reset() { ffmpeg?.terminate(); ffmpeg = null; }
$('cancel').onclick = () => { cancelled = true; reset(); };
$('run').onclick = async () => {
  const file = $('file').files[0];
  if (busy) return;
  if (!file?.size) { $('status').textContent = '空でないMP4を選んでください'; return; }
  if (file.size > 1e9 && !confirm('1GBを超えています。メモリ不足になる可能性があります。続けますか？')) return;
  busy = true; cancelled = false; $('run').disabled = true; $('cancel').disabled = false;
  $('result').textContent = ''; $('log').textContent = ''; $('bar').value = 0;
  try {
    const { args, output } = read();
    const f = await engine();
    if (cancelled) throw new Error('cancelled');
    await f.writeFile('input.mp4', new Uint8Array(await file.arrayBuffer()));
    $('status').textContent = '変換中';
    if (await f.exec(args) !== 0) throw new Error('変換に失敗しました。ログを確認してください');
    const data = await f.readFile(output);
    if (!data.length) throw new Error('出力が空です');
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(new Blob([data]));
    const a = Object.assign(document.createElement('a'), { href: url, download: file.name.replace(/\.[^.]*$/, '') + '.' + output.split('.')[1], textContent: '保存する' });
    $('result').append(a);
    $('bar').value = 1; $('status').textContent = '完了';
  } catch (e) {
    $('status').textContent = cancelled ? '中止しました' : e.message || String(e);
  } finally {
    reset(); // 仮想FSとメモリを解放
    busy = false; $('run').disabled = false; $('cancel').disabled = true;
  }
};
