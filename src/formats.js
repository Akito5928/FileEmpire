import { buildArgs } from './core.js';
const kind = n => /\.(mp4|mov|webm|mkv|avi|m4v|gif)$/i.test(n) ? 'video' : /\.(mp3|wav|ogg|m4a|aac|flac|opus)$/i.test(n) ? 'audio' : /\.(png|jpe?g|webp|bmp)$/i.test(n) ? 'image' : /\.(zip|7z)$/i.test(n) ? 'archive' : 'other';
export function targets(name) {
  const k = kind(name), own = name.split('.').pop().toLowerCase().replace('jpeg', 'jpg');
  const list = { video: ['mp4', 'webm', 'gif', 'mp3', 'wav'], audio: ['mp3', 'wav', 'ogg'], image: ['png', 'jpg', 'webp'], archive: ['展開'], other: [] }[k];
  return [...list.filter(x => x !== own && !(own === 'gif' && ['mp3', 'wav'].includes(x))), 'zip', '7z'];
}
export function convertArgs(to) {
  if (to === 'mp4' || to === 'webm' || to === 'mp3') return buildArgs(to);
  const opt = { gif: ['-vf', "fps=12,scale='min(640,iw)':-1:flags=lanczos"], wav: ['-vn'], ogg: ['-vn', '-c:a', 'libvorbis'], png: ['-frames:v', '1'], jpg: ['-frames:v', '1', '-q:v', '2'], webp: ['-frames:v', '1'] }[to];
  return { ext: to, args: ['-i', 'input', ...opt, 'out.' + to] };
}
