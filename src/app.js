import { buildArgs } from './core.js';
import { sniff, ARG_HELP } from './check.js';
import { extraArgs, withExtra } from './args.js';
import { parseCommand } from './cli.js';
import { targets, convertArgs } from './formats.js';
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const say = e => { $('msg').textContent = e?.message || e || ''; };
const mb = n => (n / 1048576).toFixed(2) + ' MB';
let files = [], jobs = [], busy = false;

const route = () => {
  const page = location.hash.slice(1) || 'home';
  document.body.dataset.page = page;
  document.querySelectorAll('[data-page]').forEach(n => n.hidden = !n.dataset.page.split(' ').includes(page));
  document.querySelectorAll('nav a').forEach(a => a.hash === '#' + page ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
};
addEventListener('hashchange', route); route();
const setTheme = t => { document.documentElement.dataset.theme = t; localStorage.theme = t; };
const system = () => matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
setTheme(localStorage.theme || system());
$('tsel').value = localStorage.theme || 'system';
$('tsel').onchange = e => { if (e.target.value === 'system') { document.documentElement.dataset.theme = system(); delete localStorage.theme; } else setTheme(e.target.value); };
$('theme').onclick = () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');

function setFiles(list) {
  files = [...list]; queueMicrotask(renderRows); $('entries').replaceChildren();
  $('files').replaceChildren(...files.map(f => el('li', { textContent: `${f.webkitRelativePath || f.name} (${mb(f.size)})` })));
  [...$('files').children].forEach((li, i) => mediaInfo(list[i], li));
  [...$('files').children].forEach(async (li, i) => li.append(` 形式: ${sniff(new Uint8Array(await list[i].slice(0, 12).arrayBuffer()))}`));
  const total = files.reduce((a, f) => a + f.size, 0);
  say(total > 2 ** 31 ? '合計が2GBを超えています。失敗する可能性が高いです。' : total > 2 ** 30 ? '1GBを超えています。メモリ不足で失敗する可能性があります。' : '');
}
$('folder').onchange = e => setFiles(e.target.files);
$('pick').onchange = e => setFiles(e.target.files);
addEventListener('dragover', e => e.preventDefault());
async function walk(entry, path = '') {
  if (entry.isFile) {
    const f = await new Promise((ok, ng) => entry.file(ok, ng));
    return [path ? new File([f], path + f.name, { type: f.type }) : f];
  }
  const reader = entry.createReader(), out = [];
  for (let batch; (batch = await new Promise((ok, ng) => reader.readEntries(ok, ng))).length;)
    for (const c of batch) out.push(...await walk(c, path + entry.name + '/'));
  return out;
}
addEventListener('drop', async e => {
  e.preventDefault();
  const list = [...e.dataTransfer.files], entries = [...e.dataTransfer.items].map(i => i.webkitGetAsEntry?.()).filter(Boolean);
  try { setFiles(entries.some(x => x.isDirectory) ? (await Promise.all(entries.map(x => walk(x)))).flat() : list); } catch (err) { say(err); }
});
function mediaInfo(f, li) {
  if (!/\.(mp4|webm|mov|m4v|mp3|wav)$/i.test(f.name)) return;
  const v = document.createElement('video'), url = URL.createObjectURL(f);
  v.preload = 'metadata';
  v.onloadedmetadata = () => {
    f.duration = v.duration;
    li.append(` 長さ ${v.duration.toFixed(1)}秒` + (v.videoWidth ? ` ${v.videoWidth}×${v.videoHeight}` : ''));
    if (v.videoWidth >= 3840) say('4K動画は処理が重く、端末が熱くなることがあります。');
    URL.revokeObjectURL(url);
  };
  v.onerror = () => URL.revokeObjectURL(url);
  v.src = url;
}

const command = () => withExtra(buildArgs($('op').value, settings()), extraArgs($('extra').value));
const settings = () => ({ crf: $('crf').value, start: $('start').value.trim(), end: $('end').value.trim() });
const preview = () => { try { const { args } = command(); $('cmd').textContent = 'ffmpeg ' + args.join(' '); $('help').replaceChildren(...args.filter(x => ARG_HELP[x]).map(x => el('li', { textContent: `${x}: ${ARG_HELP[x]}` }))); } catch (e) { $('cmd').textContent = e.message; $('help').replaceChildren(); } };
$('copy').onclick = () => navigator.clipboard.writeText($('cmd').textContent).catch(say);
['op', 'crf', 'start', 'end', 'extra'].forEach(i => $(i).oninput = preview); preview();

// 履歴 (IndexedDB)
const db = new Promise((ok, ng) => { const r = indexedDB.open('file-empire', 2); r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains('history')) d.createObjectStore('history', { autoIncrement: true }); d.createObjectStore('presets'); }; r.onsuccess = () => ok(r.result); r.onerror = ng; });
const store = async mode => (await db).transaction('history', mode).objectStore('history');
async function showHistory() {
  const r = (await store('readonly')).getAll();
  r.onsuccess = () => { $('recent').replaceChildren(...r.result.slice(-5).reverse().map(h => el('li', { textContent: `${h.label} ${h.status}` }))); $('history').replaceChildren(...r.result.reverse().map(h => el('li', { textContent: `${h.date} ${h.label} ${h.status} ${h.seconds}秒 (${h.inputs.join(', ')} ${mb(h.inSize)} → ${mb(h.outSize)})` }))); };
}
showHistory().catch(say);

function render() {
  renderRows();
  $('jobs').replaceChildren(...jobs.map(j => {
    const box = el('div', { className: 'job' }, el('div', { textContent: `${j.label}: ${j.status}` }));
    if (j.status === '失敗') box.append(el('div', { textContent: j.reason }));
    if (j.status === '実行中' && j.eta) box.append(el('div', { textContent: j.eta }));
    if (j.status === '実行中') box.append(j.progress == null ? el('progress') : el('progress', { max: 1, value: j.progress }), el('button', { textContent: 'キャンセル', onclick: () => j.cancel() }));
    j.outputs.forEach(o => box.append(el('a', { href: o.url, download: o.name, textContent: `${o.name} を保存 (${mb(o.size)})`, onclick: e => save(e, o) }), el('br')));
    if (j.log) box.append(el('details', { open: !!j.cli }, el('summary', { textContent: 'ログ' }), el('pre', { textContent: j.log })));
    if (j.exec && ['失敗', '中止'].includes(j.status)) box.append(el('button', { textContent: '再試行', onclick: () => { Object.assign(j, { status: '待機中', cancelled: false, stop: null, log: '', progress: null, eta: '' }); render(); next(); } }));
    if (j.media && j.status === '失敗') box.append(el('button', { textContent: '安全な設定で再試行（720p幅）', onclick: () => { Object.assign(j, { safe: true, status: '待機中', log: '', progress: null }); render(); next(); } }));
    if (j.log) box.append(el('button', { textContent: '診断をコピー', onclick: () => navigator.clipboard.writeText(diag(j)).catch(say) }), el('a', { textContent: 'ログを保存', download: 'file-empire.log', href: 'data:text/plain;charset=utf-8,' + encodeURIComponent(diag(j)) }));
    if (j.status === '完了') box.append(el('div', { textContent: `入力 ${mb(j.inputs.reduce((n, f) => n + f.size, 0))} → 出力 ${mb(j.outputs.reduce((n, o) => n + o.size, 0))}、${j.seconds}秒` }));
    if (j.outputs.length > 1) box.append(el('button', { textContent: 'まとめてZIP', onclick: () => bundle(j) }));
    if (j.status !== '実行中') box.append(
      el('button', { textContent: '削除', onclick: () => { j.outputs.forEach(o => URL.revokeObjectURL(o.url)); jobs = jobs.filter(x => x !== j); render(); } }));
    return box;
  }));
}
function add(label, inputs, exec, secret) {
  jobs.push({ secret, label, inputs, exec, status: '待機中', outputs: [], log: '', progress: null });
  location.hash = 'queue'; render(); next();
}
async function next() {
  const j = jobs.find(x => x.status === '待機中');
  if (busy || !j) return;
  busy = true; j.status = '実行中'; const t = j.t = Date.now(); render();
  try {
    const out = await new Promise((ok, ng) => {
      j.cancel = () => { j.stop?.(); j.cancelled = true; ng(new Error('キャンセルしました')); };
      j.exec(j).then(ok, ng);
    });
    j.outputs = out.map(o => { if (!o.data.length) throw new Error('出力が空です'); return { path: o.path, name: o.name, size: o.data.length, url: URL.createObjectURL(new Blob([o.data])) }; });
    j.status = '完了';
  } catch (e) { j.status = j.cancelled ? '中止' : '失敗'; j.reason = explain(e.message || String(e)); j.log += '\n' + (e.message || e); }
  if (j.secret || j.status === '完了') j.exec = null;
  j.seconds = Math.round((Date.now() - t) / 1000);
  busy = false; render();
  try {
    (await store('readwrite')).add({ date: new Date().toLocaleString(), label: j.label, status: j.status, seconds: Math.round((Date.now() - t) / 1000), inputs: j.inputs.map(f => f.name), inSize: j.inputs.reduce((a, f) => a + f.size, 0), outSize: j.outputs.reduce((a, o) => a + o.size, 0) });
    await showHistory();
  } catch (e) { say(e); }
  next();
}

async function ffmpeg(job, file, { args, ext }) {
  const { FFmpeg } = await import('../vendor/ffmpeg/lib/index.js');
  $('engines').textContent = 'エンジン: FFmpeg 読み込み中';
  const ff = new FFmpeg(); // ジョブごとに作り直してメモリを解放
  job.stop = () => ff.terminate();
  ff.on('log', ({ message }) => { job.log = (job.log + '\n' + message).slice(-4000); });
  ff.on('progress', ({ progress }) => { if (progress > 0 && progress <= 1) { job.progress = progress; const sec = (Date.now() - job.t) / 1000; job.eta = sec > 5 ? `経過 ${Math.round(sec)}秒 / 残り約 ${Math.round(sec * (1 - progress) / progress)}秒` : ''; render(); } });
  try {
    const url = p => new URL('../vendor/ffmpeg/core/' + p, import.meta.url).href;
    await ff.load({ coreURL: url('ffmpeg-core.js'), wasmURL: url('ffmpeg-core.wasm') });
    $('engines').textContent = 'エンジン: FFmpeg 準備完了';
    if (job.cancelled) return [];
    await ff.writeFile('input', new Uint8Array(await file.arrayBuffer()));
    const safe = job.safe && ext !== 'mp3' ? ['-vf', "scale='trunc(min(1280,iw)/2)*2':-2"] : [];
    if (await ff.exec(withExtra({ args }, safe).args)) throw new Error('FFmpegが失敗しました。ログを確認してください');
    const data = await ff.readFile('out.' + ext);
    if (['mp3', 'mp4', 'webm'].includes(ext) && sniff(data) !== ext) throw new Error('出力の形式を確認できませんでした');
    return [{ name: file.name.replace(/\.[^.]*$/, '') + '_fe.' + ext, data }];
  } finally { ff.terminate(); }
}
$('run-media').onclick = () => {
  try {
    if (!files.length) throw new Error('ファイルを選んでください');
    const op = $('op').value, cmd = command();
    if (op === 'trim' && files.some(f => f.duration && Number(cmd.args[cmd.args.indexOf('-to') + 1]) > f.duration)) throw new Error('終了時間が動画の長さを超えています');
    files.forEach(f => { add($('op').selectedOptions[0].text + ' ' + f.name, [f], j => ffmpeg(j, f, cmd)); jobs.at(-1).media = true; });
    render();
    say();
  } catch (e) { say(e); }
};

async function zip(job, msg, inputs) {
  const data = await Promise.all(inputs.map(async f => ({ name: f.webkitRelativePath || f.name, data: new Uint8Array(await f.arrayBuffer()) })));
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
  const name = $('aname').value.replace(/[\\/:*?"<>|]/g, '_') || 'archive';
  $('pw').value = ''; say();
  add({ create: '圧縮', list: '一覧', extract: '展開' }[op], inputs, async j => {
    $('engines').textContent = 'エンジン: 7-Zip 実行中';
    const r = await zip(j, msg, inputs);
    $('engines').textContent = 'エンジン: 7-Zip 準備完了';
    if (op === 'create') r.outputs[0].name = name + '.' + msg.format;
    if (r.entries) {
      const total = r.entries.reduce((n, e) => n + e.size, 0);
      if (total > 2 ** 32 || total > inputs[0].size * 100) say('注意: 展開後のサイズが非常に大きい書庫です (' + mb(total) + ')');
    }
    if (r.entries) {
      $('entries').replaceChildren(...r.entries.filter(e => !e.dir).map(e => el('label', {}, el('input', { type: 'checkbox', checked: true, value: e.path }), ` ${e.path} (${mb(e.size)}${e.packed ? '、圧縮後 ' + mb(e.packed) : ''}${e.modified ? '、' + e.modified.slice(0, 19) : ''})${e.encrypted ? ' 暗号化' : ''}`, el('br'))));
      location.hash = 'archive';
    }
    return r.outputs || [];
  }, !!msg.password);
}
$('all').onclick = () => { const b = [...$('entries').querySelectorAll('input')], on = b.some(x => !x.checked); b.forEach(x => x.checked = on); };
$('create').onclick = () => archive('create');
$('list').onclick = () => archive('list');
$('extract').onclick = () => {
  const boxes = [...$('entries').querySelectorAll('input')];
  archive('extract', { selected: boxes.length ? boxes.filter(b => b.checked).map(b => b.value) : null });
};
const diag = j => `File Empire 0.3.0\n${navigator.userAgent}\n${j.media ? 'FFmpeg' : '7-Zip'} / ${j.label} / ${j.status}\n${j.log}`;
async function bundle(j) {
  const list = await Promise.all(j.outputs.map(async (o, i) => new File([await (await fetch(o.url)).blob()], j.outputs.findIndex(x => x.name === o.name) === i ? o.path || o.name : i + '_' + o.name)));
  add('まとめてZIP', list, async job => (await zip(job, { op: 'create', format: 'zip', level: 5 }, list)).outputs);
}
const explain = m => /memory|OOM/i.test(m) ? 'メモリ不足です。小さいファイルや低い解像度で試してください。' : /password/i.test(m) ? '入力エラー: パスワードを確認してください。' : /quota/i.test(m) ? '保存エラー: 空き容量が足りません。' : /load|fetch|読み込め/i.test(m) ? 'エンジンエラー: 読み込めませんでした。通信状態を確認して再試行してください。' : m.slice(0, 200);
// コマンド
async function ffmpegCli(job, inputs, args) {
  const { FFmpeg } = await import('../vendor/ffmpeg/lib/index.js');
  const ff = new FFmpeg();
  job.stop = () => ff.terminate();
  ff.on('log', ({ message }) => { job.log = (job.log + '\n' + message).slice(-6000); });
  try {
    const url = p => new URL('../vendor/ffmpeg/core/' + p, import.meta.url).href;
    await ff.load({ coreURL: url('ffmpeg-core.js'), wasmURL: url('ffmpeg-core.wasm') });
    for (const f of inputs) await ff.writeFile(f.name, new Uint8Array(await f.arrayBuffer()));
    if (await ff.exec(args)) throw new Error('コマンドが失敗しました。ログを確認してください');
    const made = (await ff.listDir('/')).filter(x => !x.isDir && !inputs.some(f => f.name === x.name));
    return await Promise.all(made.map(async x => ({ name: x.name, data: await ff.readFile(x.name) })));
  } finally { ff.terminate(); }
}
$('line').onkeydown = e => {
  if (e.key !== 'Enter' || e.isComposing) return;
  const line = e.target.value.trim(), print = t => { $('term').textContent += '\n' + t; };
  if (!line) return;
  e.target.value = '';
  if (line === 'clear') return void ($('term').textContent = '');
  if (line === 'help') return print('ffmpeg <引数>\n7z a|x|e|l|t <引数>\nls 選択中のファイル\nclear 画面を消す');
  if (line === 'ls') return print(files.map(f => `${f.name}  ${mb(f.size)}`).join('\n') || 'ファイルが未選択です');
  try {
    const { cmd, args } = parseCommand(line), inputs = [...files], secret = args.some(x => x.startsWith('-p'));
    if (!inputs.length) throw new Error('先にファイルを選んでください');
    add(`${cmd} ${args[0]}`, inputs, async j => {
      if (cmd === 'ffmpeg') return ffmpegCli(j, inputs, args);
      const r = await zip(j, { op: 'cli', args }, inputs);
      j.log = r.log || ''; return r.outputs || [];
    }, secret);
    jobs.at(-1).cli = true; render();
  } catch (err) { print(err.message); }
};
// 変換画面
const choices = new Map(), linked = new Map();
function renderRows() {
  if (!$('rows')) return;
  $('actions').hidden = !files.length;
  $('rows').replaceChildren(...files.map(f => {
    const j = linked.get(f), sel = el('select', { onchange: e => { choices.set(f, e.target.value); linked.delete(f); renderRows(); } }, ...targets(f.name).map(t => el('option', { value: t, textContent: t === '展開' ? t : t.toUpperCase() })));
    sel.value = choices.get(f) || targets(f.name)[0];
    sel.setAttribute('aria-label', f.name + ' の変換先');
    const row = el('div', { className: 'row' }, el('span', { className: 'name', textContent: f.name }), el('small', { textContent: mb(f.size) }), sel,
      el('button', { textContent: '✕', onclick: () => setFiles(files.filter(x => x !== f)) }));
    row.lastChild.setAttribute('aria-label', f.name + ' を外す');
    if (j) {
      const state = el('div', { className: 'state' }, j.status === '失敗' ? '失敗: ' + j.reason : j.status);
      if (j.status === '実行中') state.append(j.progress == null ? el('progress') : el('progress', { max: 1, value: j.progress }), el('button', { textContent: 'キャンセル', onclick: () => j.cancel() }));
      j.outputs.forEach(o => state.append(el('a', { className: 'dl', href: o.url, download: o.name, textContent: 'ダウンロード ' + o.name, onclick: e => save(e, o) })));
      if (j.status === '失敗') state.append(el('button', { textContent: '診断をコピー', onclick: () => navigator.clipboard.writeText(diag(j)).catch(say) }));
      row.append(state);
    }
    return row;
  }));
}
function start(f, to) {
  if (to === 'zip' || to === '7z' || to === '展開') {
    const msg = to === '展開' ? { op: 'extract' } : { op: 'create', format: to, level: 5 };
    add(to + ' ' + f.name, [f], async j => {
      const r = await zip(j, msg, [f]);
      if (to !== '展開') r.outputs[0].name = f.name.replace(/\.[^.]*$/, '') + '.' + to;
      return r.outputs;
    });
  } else {
    const cmd = convertArgs(to);
    add(to.toUpperCase() + ' に変換 ' + f.name, [f], j => ffmpeg(j, f, cmd));
    jobs.at(-1).media = true;
  }
  linked.set(f, jobs.at(-1));
}
$('go').onclick = () => {
  files.filter(f => !['待機中', '実行中', '完了'].includes(linked.get(f)?.status)).forEach(f => start(f, choices.get(f) || targets(f.name)[0]));
  location.hash = 'home'; render();
};
$('allzip').onclick = () => add('まとめてZIP', [...files], async j => (await zip(j, { op: 'create', format: 'zip', level: 5 }, j.inputs)).outputs);
$('addmore').onchange = e => { setFiles([...files, ...e.target.files]); e.target.value = ''; };
// 保存
async function save(e, o) {
  if (!window.showSaveFilePicker) return;
  e.preventDefault();
  try {
    const w = await (await showSaveFilePicker({ suggestedName: o.name })).createWritable();
    await w.write(await (await fetch(o.url)).blob()); await w.close();
  } catch (err) { if (err.name !== 'AbortError') say(err); }
}
// プリセット
const builtin = [['小さめ', 30], ['バランス', 23], ['高画質', 18]].map(([name, crf]) => ({ name, op: 'mp4', crf, start: '', end: '', builtin: true }));
let user = [];
const pstore = async mode => (await db).transaction('presets', mode).objectStore('presets');
function clean(p) {
  const q = { name: String(p.name).slice(0, 60), op: p.op, crf: Number(p.crf), start: String(p.start || ''), end: String(p.end || '') };
  if (!['mp3', 'webm', 'mp4', 'trim'].includes(q.op)) throw new Error('不明な操作です');
  buildArgs(q.op, q); return q;
}
function showPresets() {
  $('presets').replaceChildren(...[...builtin, ...user].map(p => el('li', {}, p.name + ' ',
    el('button', { textContent: '使う', onclick: () => { for (const k of ['op', 'crf', 'start', 'end']) $(k).value = p[k]; preview(); location.hash = 'media'; } }),
    el('button', { textContent: '複製', onclick: () => setPresets([...user, { ...p, builtin: false, name: p.name + ' のコピー' }]) }),
    ...p.builtin ? [] : [el('button', { textContent: '削除', onclick: () => setPresets(user.filter(x => x !== p)) })])));
}
async function setPresets(list) { user = list; showPresets(); try { (await pstore('readwrite')).put(list, 'user'); } catch (e) { say(e); } }
pstore('readonly').then(s => { const r = s.get('user'); r.onsuccess = () => { user = r.result || []; showPresets(); }; }).catch(say);
$('psave').onclick = () => { try { setPresets([...user, clean({ name: $('pname').value || '無題', op: $('op').value, ...settings() })]); say(); } catch (e) { say(e); } };
$('pexport').onclick = () => { const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(user)])), download: 'file-empire-presets.json' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
$('pimport').onchange = async e => { try { setPresets([...user, ...JSON.parse(await e.target.files[0].text()).map(clean)]); say(); } catch (err) { say('読み込めませんでした: ' + err.message); } e.target.value = ''; };
// 設定と状態
$('clear').onclick = async () => { try { (await store('readwrite')).clear(); await showHistory(); say('履歴を削除しました'); } catch (e) { say(e); } };
const status = async () => {
  $('status').textContent = navigator.onLine ? 'オンライン' : 'オフライン';
  const q = await navigator.storage?.estimate?.();
  if (q) $('usage').textContent = `保存領域: ${mb(q.usage)} / ${mb(q.quota)}`;
};
addEventListener('online', status); addEventListener('offline', status); status();
// 更新通知
navigator.serviceWorker?.register('service-worker.js').then(reg => {
  const ready = w => { $('update').hidden = false; $('update').onclick = () => { if (busy) return say('処理が終わってから更新してください'); navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); w.postMessage('skip'); }; };
  if (reg.waiting) ready(reg.waiting);
  reg.onupdatefound = () => { const w = reg.installing; w.onstatechange = () => { if (w.state === 'installed' && navigator.serviceWorker.controller) ready(w); }; };
}).catch(say);
