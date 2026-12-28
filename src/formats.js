const scale = "scale=trunc(iw/2)*2:trunc(ih/2)*2";
const x264 = ['-vf', scale, '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-c:a', 'aac'];
export const VIDEO = { mp4: x264, mkv: x264, mov: x264, webm: ['-c:v', 'libvpx', '-auto-alt-ref', '0', '-b:v', '1M', '-c:a', 'libvorbis'], avi: ['-c:v', 'mpeg4', '-c:a', 'libmp3lame'], flv: ['-vf', scale, '-c:v', 'flv1', '-ar', '44100', '-c:a', 'libmp3lame'], gif: ['-vf', "fps=12,scale='min(640,iw)':-1"] };
export const AUDIO = { mp3: ['-c:a', 'libmp3lame'], wav: [], flac: [], ogg: ['-c:a', 'libvorbis'], m4a: ['-c:a', 'aac'], aac: ['-c:a', 'aac'], aiff: [], wma: ['-c:a', 'wmav2'] };
export const IMAGE = Object.fromEntries(['png', 'jpg', 'webp', 'bmp', 'tiff'].map(e => [e, ['-frames:v', '1']]));
export const SUBS = { srt: [], vtt: [], ass: [] };
export const PACK = { zip: 'zip', '7z': '7z', tar: 'tar', gz: 'gzip', bz2: 'bzip2', xz: 'xz' };
export const extOf = n => { const e = n.split('.').pop().toLowerCase(); return { jpeg: 'jpg', tif: 'tiff' }[e] || e; };
export function kindOf(name) {
  const e = extOf(name);
  if (e in VIDEO || ['m4v', 'mpg', 'mpeg', 'ts', '3gp', 'wmv'].includes(e)) return 'video';
  if (e in AUDIO || ['opus', 'amr'].includes(e)) return 'audio';
  return e in IMAGE ? 'image' : e in SUBS ? 'subs' : e === 'csv' || e === 'json' ? 'data' : e in PACK ? 'archive' : 'other';
}
export function targets(name) {
  const e = extOf(name), k = kindOf(name);
  const base = { video: [...Object.keys(VIDEO), ...Object.keys(AUDIO)], audio: Object.keys(AUDIO), image: Object.keys(IMAGE), subs: Object.keys(SUBS), data: ['json', 'csv'], archive: ['展開'], other: [] }[k];
  const list = base.filter(t => t !== e && !(e === 'gif' && t in AUDIO));
  return [...list, ...Object.keys(PACK).filter(t => t !== e)];
}
export function ffArgs(to, name, { crf = 23, start = '', end = '' } = {}) {
  const opt = { ...VIDEO, ...AUDIO, ...IMAGE, ...SUBS }[to];
  const cut = [...(start ? ['-ss', start] : []), ...(end ? ['-to', end] : [])];
  const quality = opt === x264 ? ['-crf', String(crf)] : [];
  return ['-i', 'input.' + extOf(name), ...cut, ...(to in AUDIO ? ['-vn'] : []), ...opt, ...quality, 'out.' + to];
}
export function csvToJson(text) {
  const rows = [[]]; let cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += c; i++; } else quoted = false; }
    else if (c === '"') quoted = true;
    else if (c === ',') { rows.at(-1).push(cell); cell = ''; }
    else if (c === '\n') { rows.at(-1).push(cell); cell = ''; rows.push([]); }
    else if (c !== '\r') cell += c;
  }
  if (cell || rows.at(-1).length) rows.at(-1).push(cell); else rows.pop();
  const [head, ...body] = rows;
  return JSON.stringify(body.map(r => Object.fromEntries(head.map((h, i) => [h, r[i] ?? '']))), null, 2);
}
export function jsonToCsv(text) {
  const list = [JSON.parse(text)].flat(), head = [...new Set(list.flatMap(Object.keys))];
  const q = v => { const s = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v); return /[",\n\r]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s; };
  return [head, ...list.map(o => head.map(h => o[h]))].map(r => r.map(q).join(',')).join('\n');
}
