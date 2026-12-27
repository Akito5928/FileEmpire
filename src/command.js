export function parseTime(s) {
  s = s.trim();
  if (!s) return null;
  if (!/^(\d+:){0,2}\d+(\.\d{1,3})?$/.test(s)) throw new Error('時刻の形式が正しくありません');
  return Math.round(s.split(':').reduce((t, p) => t * 60 + Number(p), 0) * 1000);
}
export function buildArgs({ op, crf = 23, start = '', end = '' }) {
  const s = parseTime(start), e = parseTime(end);
  if (e !== null && e <= (s ?? 0)) throw new Error('終了は開始より後にしてください');
  const n = Number(crf);
  if (!Number.isInteger(n) || n < 0 || n > 51) throw new Error('CRFは0〜51の整数です');
  const codec = {
    mp3: ['-vn', '-c:a', 'libmp3lame', '-q:a', '2'],
    webm: ['-c:v', 'libvpx', '-crf', '10', '-b:v', '1M', '-c:a', 'libvorbis'],
    crf: ['-c:v', 'libx264', '-crf', String(n), '-preset', 'medium', '-c:a', 'aac'],
  }[op];
  if (!codec) throw new Error('未対応の操作です');
  const output = 'output.' + (op === 'crf' ? 'mp4' : op);
  const trim = [...(s === null ? [] : ['-ss', String(s / 1000)]), ...(e === null ? [] : ['-to', String(e / 1000)])];
  return { output, args: ['-i', 'input.mp4', ...trim, ...codec, output] };
}
