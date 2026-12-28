import { buildArgs } from './core.js';
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const say = e => { $('msg').textContent = e?.message || e || ''; };
const mb = n => (n / 1048576).toFixed(2) + ' MB';
let files = [], jobs = [], busy = false;

const route = () => {
  const page = location.hash.slice(1) || 'home';
  document.querySelectorAll('[data-page]').forEach(n => n.hidden = !n.dataset.page.split(' ').includes(page));
  document.querySelectorAll('nav a').forEach(a => a.hash === '#' + page ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
};
addEventListener('hashchange', route); route();
const setTheme = t => { document.documentElement.dataset.theme = t; localStorage.theme = t; };
setTheme(localStorage.theme || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'));
$('theme').onclick = () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');

function setFiles(list) {
  files = [...list]; $('entries').replaceChildren();
  $('files').replaceChildren(...files.map(f => el('li', { textContent: `${f.name} (${mb(f.size)})` })));
  const total = files.reduce((a, f) => a + f.size, 0);
  say(total > 2 ** 30 ? '1GBを超えています。メモリ不足で失敗する可能性があります。' : '');
}
$('pick').onchange = e => setFiles(e.target.files);
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); setFiles(e.dataTransfer.files); });

const settings = () => ({ crf: $('crf').value, start: $('start').value.trim(), end: $('end').value.trim() });
const preview = () => { try { $('cmd').textContent = 'ffmpeg ' + buildArgs($('op').value, settings()).args.join(' '); } catch (e) { $('cmd').textContent = e.message; } };
['op', 'crf', 'start', 'end'].forEach(i => $(i).oninput = preview); preview();

// 履歴 (IndexedDB)
const db = new Promise((ok, ng) => { const r = indexedDB.open('file-empire', 1); r.onupgradeneeded = () => r.result.createObjectStore('history', { autoIncrement: true }); r.onsuccess = () => ok(r.result); r.onerror = ng; });
const store = async mode => (await db).transaction('history', mode).objectStore('history');
async function showHistory() {
  const r = (await store('readonly')).getAll();
  r.onsuccess = () => $('history').replaceChildren(...r.result.reverse().map(h => el('li', { textContent: `${h.date} ${h.label} ${h.status} ${h.seconds}秒 (${h.inputs.join(', ')} ${mb(h.inSize)} → ${mb(h.outSize)})` })));
}
showHistory().catch(say);

function render() {
  $('jobs').replaceChildren(...jobs.map(j => {
    const box = el('div', { className: 'job' }, el('div', { textContent: `${j.label}: ${j.status}` }));
    if (j.status === '実行中') box.append(j.progress == null ? el('progress') : el('progress', { max: 1, value: j.progress }), el('button', { textContent: 'キャンセル', onclick: () => j.cancel() }));
    j.outputs.forEach(o => box.append(el('a', { href: o.url, download: o.name, textContent: `${o.name} を保存 (${mb(o.size)})` }), el('br')));
    if (j.log) box.append(el('details', {}, el('summary', { textContent: 'ログ' }), el('pre', { textContent: j.log })));
    if (j.status !== '実行中') box.append(
      el('button', { textContent: '削除', onclick: () => { j.outputs.forEach(o => URL.revokeObjectURL(o.url)); jobs = jobs.filter(x => x !== j); render(); } }));
    return box;
  }));
}
function add(label, inputs, exec) {
  jobs.push({ label, inputs, exec, status: '待機中', outputs: [], log: '', progress: null });
  location.hash = 'queue'; render(); next();
}
async function next() {
  const j = jobs.find(x => x.status === '待機中');
  if (busy || !j) return;
  busy = true; j.status = '実行中'; const t = Date.now(); render();
  try {
    const out = await new Promise((ok, ng) => {
      j.cancel = () => { j.stop?.(); j.cancelled = true; ng(new Error('キャンセルしました')); };
      j.exec(j).then(ok, ng);
    });
    j.outputs = out.map(o => { if (!o.data.length) throw new Error('出力が空です'); return { name: o.name, size: o.data.length, url: URL.createObjectURL(new Blob([o.data])) }; });
    j.status = '完了';
  } catch (e) { j.status = j.cancelled ? '中止' : '失敗'; j.log += '\n' + (e.message || e); }
  j.exec = null; busy = false; render();
  try {
    (await store('readwrite')).add({ date: new Date().toLocaleString(), label: j.label, status: j.status, seconds: Math.round((Date.now() - t) / 1000), inputs: j.inputs.map(f => f.name), inSize: j.inputs.reduce((a, f) => a + f.size, 0), outSize: j.outputs.reduce((a, o) => a + o.size, 0) });
    await showHistory();
  } catch (e) { say(e); }
  next();
}

async function ffmpeg(job, file, { args, ext }) {
  const { FFmpeg } = await import('../vendor/ffmpeg/lib/index.js');
  const ff = new FFmpeg(); // ジョブごとに作り直してメモリを解放
  job.stop = () => ff.terminate();
  ff.on('log', ({ message }) => { job.log = (job.log + '\n' + message).slice(-4000); });
  ff.on('progress', ({ progress }) => { if (progress > 0 && progress <= 1) { job.progress = progress; render(); } });
  try {
    const url = p => new URL('../vendor/ffmpeg/core/' + p, import.meta.url).href;
    await ff.load({ coreURL: url('ffmpeg-core.js'), wasmURL: url('ffmpeg-core.wasm') });
    if (job.cancelled) return [];
    await ff.writeFile('input', new Uint8Array(await file.arrayBuffer()));
    if (await ff.exec(args)) throw new Error('FFmpegが失敗しました。ログを確認してください');
    return [{ name: file.name.replace(/\.[^.]*$/, '') + '_fe.' + ext, data: await ff.readFile('out.' + ext) }];
  } finally { ff.terminate(); }
}
$('run-media').onclick = () => {
  try {
    if (!files.length) throw new Error('ファイルを選んでください');
    const op = $('op').value, cmd = buildArgs(op, settings());
    files.forEach(f => add($('op').selectedOptions[0].text + ' ' + f.name, [f], j => ffmpeg(j, f, cmd)));
    say();
  } catch (e) { say(e); }
};

async function zip(job, msg, inputs) {
  const data = await Promise.all(inputs.map(async f => ({ name: f.name, data: new Uint8Array(await f.arrayBuffer()) })));
  const w = new Worker(new URL('worker.js', import.meta.url), { type: 'module' });
  job.stop = () => w.terminate();
  try {
    if (job.cancelled) return {};
    return await new Promise((ok, ng) => {
      w.onmessage = ({ data }) => data.error ? ng(new Error(data.error)) : ok(data);
      w.onerror = () => ng(new Error('7-Zipを読み込めませんでした'));
      w.postMessage({ ...msg, files: data }, data.map(f => f.data.buffer));
    });
  } finally { w.terminate(); }
}
function archive(op, extra = {}) {
  if (!files.length) return say('ファイルを選んでください');
  const inputs = op === 'create' ? files : [files[0]];
  const msg = { op, format: $('fmt').value, level: $('level').value, password: $('pw').value, ...extra };
  $('pw').value = ''; say();
  add({ create: '圧縮', list: '一覧', extract: '展開' }[op], inputs, async j => {
    const r = await zip(j, msg, inputs);
    if (r.entries) {
      $('entries').replaceChildren(...r.entries.filter(e => !e.dir).map(e => el('label', {}, el('input', { type: 'checkbox', checked: true, value: e.path }), ` ${e.path} (${mb(e.size)})${e.encrypted ? ' 暗号化' : ''}`, el('br'))));
      location.hash = 'archive';
    }
    return r.outputs || [];
  });
}
$('create').onclick = () => archive('create');
$('list').onclick = () => archive('list');
$('extract').onclick = () => {
  const boxes = [...$('entries').querySelectorAll('input')];
  archive('extract', { selected: boxes.length ? boxes.filter(b => b.checked).map(b => b.value) : null });
};
navigator.serviceWorker?.register('service-worker.js').catch(say);
