export function parseTime(s) {
  if (!/^(\d+:){0,2}\d+(\.\d+)?$/.test(s)) throw new Error('時間の形式が正しくありません: ' + s);
  return s.split(':').reduce((a, v) => a * 60 + Number(v), 0);
}
export function buildArgs(op, { crf = 23, start = '', end = '' } = {}) {
  const c = Number(crf);
  if (!Number.isInteger(c) || c < 0 || c > 51) throw new Error('CRFは0〜51の整数です');
  const h264 = ['-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-crf', String(c), '-preset', 'medium', '-c:a', 'aac'];
  if (op === 'mp3') return { ext: 'mp3', args: ['-i', 'input', '-vn', '-c:a', 'libmp3lame', '-q:a', '2', 'out.mp3'] };
  if (op === 'webm') return { ext: 'webm', args: ['-i', 'input', '-c:v', 'libvpx', '-auto-alt-ref', '0', '-crf', String(Math.max(4, c)), '-b:v', '1M', '-c:a', 'libvorbis', 'out.webm'] };
  if (op === 'mp4') return { ext: 'mp4', args: ['-i', 'input', ...h264, 'out.mp4'] };
  const from = parseTime(start || '0'), to = parseTime(end);
  if (to <= from) throw new Error('終了は開始より後にしてください');
  return { ext: 'mp4', args: ['-i', 'input', '-ss', String(from), '-to', String(to), ...h264, 'out.mp4'] };
}
export function safePath(p) {
  const parts = p.replace(/\\/g, '/').split('/');
  if (p.length > 1024 || parts.length > 32 || /^([a-z]:|[\\/])/i.test(p) || parts.some(s => s === '..' || s === '.' || s === '' || /[\x00-\x1f:]/.test(s)))
    throw new Error('危険なパスが含まれています: ' + p);
  return parts.join('/');
}
export function parseList(text) {
  const body = text.split(/^----------$/m)[1] || '';
  return body.split(/\n\s*\n/).map(b => Object.fromEntries(b.split('\n').filter(l => l.includes(' = ')).map(l => [l.slice(0, l.indexOf(' = ')), l.slice(l.indexOf(' = ') + 3)])))
    .filter(e => e.Path).map(e => {
      if (e['Symbolic Link'] || /(^|\s)l[rwx-]{9}/.test(e.Attributes || '')) throw new Error('リンクを含む書庫は展開できません');
      return { path: safePath(e.Path), size: Number(e.Size || 0), packed: Number(e['Packed Size'] || 0), modified: e.Modified || '', dir: e.Folder === '+' || /^D/.test(e.Attributes || ''), encrypted: e.Encrypted === '+' };
    });
}
