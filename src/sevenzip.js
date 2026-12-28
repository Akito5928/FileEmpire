import { parseList, safePath } from './core.js';
export async function sevenZip(SevenZip, { op, files, format, level, password, selected }) {
  const log = [];
  const z = await SevenZip({ print: l => log.push(l), printErr: l => log.push(l) });
  const run = args => {
    log.length = 0;
    const code = z.callMain(args);
    const out = log.join('\n');
    if (code || /^ERROR|Wrong password|Errors: [1-9]/m.test(out)) throw new Error(out.slice(-600) || '7-Zipが失敗しました');
    return out;
  };
  const mkdirs = path => path.split('/').slice(0, -1).reduce((d, s) => { d += '/' + s; try { z.FS.mkdir(d); } catch {} return d; }, '/in');
  z.FS.mkdir('/in');
  const names = new Set();
  for (const f of files) {
    const name = safePath(f.name);
    if (names.has(name)) throw new Error('同じ名前のファイルがあります: ' + name);
    names.add(name); mkdirs(name);
    z.FS.writeFile('/in/' + name, f.data);
  }
  if (op === 'create') {
    if (password && format !== '7z') throw new Error('パスワードは7zでのみ使えます');
    z.FS.chdir('/in');
    run(['a', '-t' + format, '-mx=' + Number(level), ...(password ? ['-p' + password, '-mhe=on'] : []), '/out.' + format, '.']);
    return { outputs: [{ name: 'archive.' + format, data: z.FS.readFile('/out.' + format) }] };
  }
  const archive = '/in/' + safePath(files[0].name), pw = '-p' + (password || '');
  const entries = parseList(run(['l', '-slt', pw, archive]));
  if (op === 'list') return { entries };
  const picked = entries.filter(e => !e.dir && (!selected || selected.includes(e.path)));
  if (picked.reduce((a, e) => a + e.size, 0) > 2 ** 31) throw new Error('展開後が2GBを超えるため中止しました');
  z.FS.mkdir('/out');
  run(['x', '-y', pw, '-o/out', archive]);
  const read = path => {
    // 展開したファイルに読み取り権限が付かないことがあるため付け直す
    let p = '/out';
    path.split('/').forEach((s, i, a) => { p += '/' + s; z.FS.chmod(p, i < a.length - 1 ? 0o777 : 0o666); });
    return z.FS.readFile(p);
  };
  return { outputs: picked.map(e => ({ name: e.path.replaceAll('/', '_'), data: read(e.path) })) };
}
