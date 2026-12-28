def sub(f, a, b):
    s = open(f).read(); assert a in s, a; open(f, 'w').write(s.replace(a, b, 1))
h, a, z = 'index.html', 'src/app.js', 'src/sevenzip.js'
for p in ['history', 'about', 'presets', 'settings']:
    sub(h, f'<a href="#{p}">', f'<a class="extra" href="#{p}">')
sub(h, '<a href="#queue">', '<a class="extra" href="#cli">コマンド</a><a href="#queue">')
sub(h, '</nav>', '<button id="more">その他</button></nav>')
sub(h, 'ファイルをドロップ、または選択<input', 'ここにファイルをドロップ<input')
sub(h, 'data-page="home media archive">ファイルを', 'data-page="home media archive cli">ファイルを') if False else None
sub(h, 'id="drop" data-page="home media archive"', 'id="drop" data-page="home media archive cli"')
sub(h, 'id="files" data-page="home media archive"', 'id="files" data-page="home media archive cli"')
sub(h, '<section data-page="media">', '<section data-page="cli"><h1>コマンド</h1><p>選んだファイルに対して ffmpeg と 7z を実行できます。例: ffmpeg -i "入力.mp4" -vn out.mp3 / 7z a out.7z .</p><pre id="term" aria-live="polite">help で一覧を表示</pre><input id="line" aria-label="コマンド" placeholder="コマンドを入力してEnter" autocomplete="off" spellcheck="false"></section>\n<section data-page="media">')
sub(h, '<section data-page="home">', '<section data-page="home"><p class="quick"><a href="#media">動画・音声を変換</a><a href="#archive">圧縮・展開</a><a href="#cli">コマンドを使う</a></p>')
sub(h, '<label>CRF（', '<label>画質 CRF（')
sub(h, '</body>', '<script type="module" src="src/ui.js"></script></body>')

sub(z, "name: e.path.replaceAll('/', '_'), data: read(e.path)", "name: e.path.replaceAll('/', '_'), path: e.path, data: read(e.path)")
sub(z, "  const archive = '/in/'", """  if (op === 'cli') {
    z.FS.chdir('/in');
    const [sub, ...rest] = args;
    if (sub === 'x' || sub === 'e') {
      const target = rest.find(x => !x.startsWith('-'));
      parseList(run(['l', '-slt', rest.find(x => x.startsWith('-p')) || '-p', safePath(target || '')]));
    }
    const text = run(args.some(x => x.startsWith('-p')) ? args : [...args, '-p']);
    const outputs = [];
    const walk = dir => z.FS.readdir('/in/' + dir).filter(n => n !== '.' && n !== '..').forEach(n => {
      const path = dir + n, full = '/in/' + path, mode = z.FS.lstat(full).mode;
      if (z.FS.isLink(mode)) return;
      z.FS.chmod(full, z.FS.isDir(mode) ? 0o777 : 0o666);
      if (z.FS.isDir(mode)) walk(path + '/');
      else if (!names.has(path)) outputs.push({ name: path.replaceAll('/', '_'), path, data: z.FS.readFile(full) });
    });
    walk('');
    return { outputs, log: text };
  }
  const archive = '/in/'""")
sub(z, "{ op, files, format, level, password, selected }", "{ op, files, format, level, password, selected, args }")
sub(z, "for (const f of files) {", "for (const f of files) {")

sub(a, "import { extraArgs, withExtra } from './args.js';", "import { extraArgs, withExtra } from './args.js';\nimport { parseCommand } from './cli.js';")
sub(a, "return { name: o.name, size:", "return { path: o.path, name: o.name, size:")
sub(a, "o.name : i + '_' + o.name)", "o.path || o.name : i + '_' + o.name)")
sub(a, "j.status = j.cancelled ? '中止' : '失敗';", "j.status = j.cancelled ? '中止' : '失敗'; j.reason = explain(e.message || String(e));")
sub(a, "if (j.status === '実行中' && j.eta)", "if (j.status === '失敗') box.append(el('div', { textContent: j.reason }));\n    if (j.status === '実行中' && j.eta)")
sub(a, "el('details', {}, el('summary'", "el('details', { open: !!j.cli }, el('summary'")
sub(a, "// 保存\n", """const explain = m => /memory|OOM/i.test(m) ? 'メモリ不足です。小さいファイルや低い解像度で試してください。' : /password/i.test(m) ? '入力エラー: パスワードを確認してください。' : /quota/i.test(m) ? '保存エラー: 空き容量が足りません。' : /load|fetch|読み込め/i.test(m) ? 'エンジンエラー: 読み込めませんでした。通信状態を確認して再試行してください。' : m.slice(0, 200);
// コマンド
async function ffmpegCli(job, inputs, args) {
  const { FFmpeg } = await import('../vendor/ffmpeg/lib/index.js');
  const ff = new FFmpeg();
  job.stop = () => ff.terminate();
  ff.on('log', ({ message }) => { job.log = (job.log + '\\n' + message).slice(-6000); });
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
  const line = e.target.value.trim(), print = t => { $('term').textContent += '\\n' + t; };
  if (!line) return;
  e.target.value = '';
  if (line === 'clear') return void ($('term').textContent = '');
  if (line === 'help') return print('ffmpeg <引数>\\n7z a|x|e|l|t <引数>\\nls 選択中のファイル\\nclear 画面を消す');
  if (line === 'ls') return print(files.map(f => `${f.name}  ${mb(f.size)}`).join('\\n') || 'ファイルが未選択です');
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
// 保存
""")
sub('service-worker.js', 'fe-0.1.2', 'fe-0.2.0')
sub('service-worker.js', "'src/args.js',", "'src/args.js', 'src/cli.js', 'src/ui.js',")
sub('README.md', '任意のコマンド取り込み、エラーの分類表示、モバイルの「その他」メニュー、', 'エラー分類の詳細、')
sub('README.md', 'フォルダ構造を保つ展開（出力名は「_」区切り）、', '個別保存時のフォルダ構造（まとめてZIPでは保持）、')
