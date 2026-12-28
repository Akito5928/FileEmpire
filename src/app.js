import { targets, ffArgs, kindOf, extOf, PACK, csvToJson, jsonToCsv } from './formats.js';
import { parseCommand } from './cli.js';
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const say = t => { $('msg').textContent = t || ''; };
const mb = n => (n / 1048576).toFixed(2) + ' MB';
let items = [], cli = [], busy = false;

function addFiles(list) {
  for (const file of list) items.push({ file, to: targets(file.name)[0], opts: { crf: 23, start: '', end: '' }, password: '', status: '', outputs: [], log: '' });
  say(items.reduce((a, i) => a + i.file.size, 0) > 2 ** 30 ? '合計1GBを超えています。メモリ不足で失敗する可能性があります。' : '');
  render();
}
$('pick').onchange = e => { addFiles(e.target.files); e.target.value = ''; };
addEventListener('dragover', e => { e.preventDefault(); $('drop').classList.add('over'); });
addEventListener('dragleave', () => $('drop').classList.remove('over'));
addEventListener('drop', e => { e.preventDefault(); $('drop').classList.remove('over'); addFiles(e.dataTransfer.files); });
$('clear').onclick = () => { items.filter(i => i.status !== '変換中' && i.status !== '待機中').forEach(remove); render(); };
function release(i) { i.outputs.forEach(o => URL.revokeObjectURL(o.url)); i.outputs = []; }
function remove(i) { release(i); items = items.filter(x => x !== i); }

function card(i, head) {
  const box = el('li', {}, head);
  if (i.status) box.append(el('div', { textContent: i.status === '失敗' ? '失敗: ' + i.error : i.status }));
  if (i.status === '変換中') box.append(i.progress ? el('progress', { value: i.progress }) : el('progress'), el('button', { textContent: 'キャンセル', onclick: () => i.cancel() }));
  i.outputs.forEach(o => box.append(el('a', { className: 'dl', href: o.url, download: o.name, textContent: `ダウンロード ${o.name} (${mb(o.size)})` })));
  if (i.log && i.status !== '変換中') box.append(el('details', {}, el('summary', { textContent: 'ログ' }), el('pre', { textContent: i.log })));
  return box;
}
function render() {
  document.body.classList.toggle('has', items.length > 0);
  $('bar').hidden = !items.length;
  $('rows').replaceChildren(...items.map(i => {
    const locked = i.status === '変換中' || i.status === '待機中';
    const sel = el('select', { disabled: locked, ariaLabel: '変換先', onchange: () => { i.to = sel.value; i.status = ''; release(i); render(); } }, ...targets(i.file.name).map(t => el('option', { value: t, textContent: t.toUpperCase() })));
    sel.value = i.to;
    const box = card(i, el('div', { className: 'head' }, el('span', { textContent: `${i.file.name} (${mb(i.file.size)})` }), '→', sel, el('button', { textContent: '✕', ariaLabel: '外す', disabled: locked, onclick: () => { remove(i); render(); } })));
    const field = (label, obj, key, type = 'text') => el('label', {}, label + ' ', el('input', { type, value: obj[key], size: 8, oninput: e => { obj[key] = e.target.value; } }));
    const fields = [];
    if (['video', 'audio'].includes(kindOf(i.file.name)) && !(i.to in PACK)) fields.push(field('開始', i.opts, 'start'), field('終了', i.opts, 'end'));
    if (['mp4', 'mkv', 'mov'].includes(i.to)) fields.push(field('CRF', i.opts, 'crf', 'number'));
    if (i.to === '7z' || i.to === '展開') fields.push(field('パスワード', i, 'password', 'password'));
    if (fields.length && !locked) box.append(el('details', { className: 'opts', open: !!i.open, ontoggle: e => { i.open = e.target.open; } }, el('summary', { textContent: '設定' }), ...fields));
    return box;
  }));
  $('cli').replaceChildren(...cli.map(j => card(j, el('div', { textContent: j.label }))));
}

async function ffmpeg(job, files, args) {
  const { FFmpeg } = await import('../vendor/ffmpeg/lib/index.js');
  const ff = new FFmpeg();
  job.stop = () => ff.terminate();
  ff.on('log', ({ message }) => { job.log = (job.log + '\n' + message).slice(-5000); });
  ff.on('progress', ({ progress }) => { if (progress > 0 && progress <= 1) { job.progress = progress; render(); } });
  try {
    const url = f => new URL('../vendor/ffmpeg/core/' + f, import.meta.url).href;
    await ff.load({ coreURL: url('ffmpeg-core.js'), wasmURL: url('ffmpeg-core.wasm') });
    for (const [name, file] of files) await ff.writeFile(name, new Uint8Array(await file.arrayBuffer()));
    if (job.cancelled) return [];
    if (await ff.exec(args)) throw new Error('変換できませんでした。ログを確認してください');
    const made = (await ff.listDir('/')).filter(x => !x.isDir && !files.some(([n]) => n === x.name));
    return await Promise.all(made.map(async x => ({ name: x.name, data: await ff.readFile(x.name) })));
  } finally { ff.terminate(); }
}
async function seven(job, msg, inputs) {
  const files = await Promise.all(inputs.map(async f => ({ name: f.name, data: new Uint8Array(await f.arrayBuffer()) })));
  const w = new Worker(new URL('worker.js', import.meta.url), { type: 'module' });
  job.stop = () => w.terminate();
  try {
    return await new Promise((ok, ng) => {
      w.onmessage = ({ data }) => data.error ? ng(new Error(data.error)) : ok(data);
      w.onerror = () => ng(new Error('7-Zipを読み込めませんでした'));
      w.postMessage({ ...msg, files }, files.map(f => f.data.buffer));
    });
  } finally { w.terminate(); }
}
async function convert(i) {
  const { file, to } = i, stem = file.name.replace(/\.[^.]*$/, '');
  if (to === '展開') return (await seven(i, { op: 'extract', password: i.password }, [file])).outputs;
  if (to in PACK) {
    const r = await seven(i, { op: 'create', format: PACK[to], level: 5, password: i.password }, [file]);
    return [{ name: (['gz', 'bz2', 'xz'].includes(to) ? file.name : stem) + '.' + to, data: r.outputs[0].data }];
  }
  if (kindOf(file.name) === 'data') return [{ name: `${stem}.${to}`, data: new TextEncoder().encode((to === 'json' ? csvToJson : jsonToCsv)(await file.text())) }];
  const out = await ffmpeg(i, [['input.' + extOf(file.name), file]], ffArgs(to, file.name, i.opts));
  return out.map(o => ({ name: `${stem}.${to}`, data: o.data }));
}
async function next() {
  const job = [...items, ...cli].find(j => j.status === '待機中');
  if (busy || !job) return;
  busy = true; Object.assign(job, { status: '変換中', progress: 0, log: '', cancelled: false, stop: null }); render();
  try {
    const out = await new Promise((ok, ng) => {
      job.cancel = () => { job.cancelled = true; job.stop?.(); ng(new Error('キャンセルしました')); };
      (job.run ? job.run(job) : convert(job)).then(ok, ng);
    });
    if (!out.length || out.some(o => !o.data.length)) throw new Error('出力が空です');
    job.outputs = out.map(o => ({ name: o.name, size: o.data.length, url: URL.createObjectURL(new Blob([o.data])) }));
    job.status = '完了';
  } catch (e) { job.status = '失敗'; job.error = String(e.message || e).slice(-200); }
  busy = false; render(); next();
}
$('go').onclick = () => { items.filter(i => i.status !== '完了' && i.status !== '変換中').forEach(i => { release(i); i.status = '待機中'; }); render(); next(); };
$('line').onkeydown = e => {
  if (e.key !== 'Enter' || e.isComposing) return;
  try {
    const { cmd, args } = parseCommand(e.target.value), files = items.map(i => i.file);
    if (!files.length) throw new Error('先にファイルを選んでください');
    cli.push({ label: cmd + ' ' + args[0], status: '待機中', outputs: [], log: '', run: async j => {
      if (cmd === 'ffmpeg') return ffmpeg(j, files.map(f => [f.name, f]), args);
      const r = await seven(j, { op: 'cli', args }, files); j.log = r.log; return r.outputs;
    } });
    e.target.value = ''; say(); render(); next();
  } catch (err) { say(err.message); }
};
navigator.serviceWorker?.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => { $('offline').textContent = 'オフラインで使えます'; }).catch(() => { $('offline').textContent = 'オフライン準備に失敗'; });
