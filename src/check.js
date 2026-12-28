export function sniff(b) {
  const h = [...b.slice(0, 12)].map(x => x.toString(16).padStart(2, '0')).join('');
  if (h.startsWith('504b0304') || h.startsWith('504b0506')) return 'zip';
  if (h.startsWith('377abcaf271c')) return '7z';
  if (h.startsWith('1a45dfa3')) return 'webm';
  if (h.slice(8, 16) === '66747970') return 'mp4';
  if (h.startsWith('494433') || /^ff[ef]/.test(h)) return 'mp3';
  return '不明';
}
export const ARG_HELP = { '-i': '入力', '-vn': '映像を除く', '-c:v': '映像コーデック', '-c:a': '音声コーデック', '-crf': '画質（小さいほど高画質）', '-preset': '速度と圧縮率', '-b:v': '映像ビットレート上限', '-q:a': '音声品質', '-ss': '開始秒', '-to': '終了秒' };
