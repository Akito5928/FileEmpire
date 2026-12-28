// シェルは使わない。引用符を解釈して引数の配列にするだけ
export function parseCommand(line) {
  const t = [...line.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)].map(m => m[1] ?? m[2] ?? m[3]);
  const [cmd, ...args] = t;
  if (!['ffmpeg', '7z'].includes(cmd)) throw new Error('使えるコマンドは ffmpeg、7z、ls、help、clear です');
  for (const a of args) {
    const v = a.replace(/^-o/, '');
    if (/^([\\/]|@|[a-z]{2,}:)|\.\.|\ba?movie=/i.test(v) || /^-s[io]/.test(a)) throw new Error('使えない指定です: ' + a);
  }
  if (cmd === '7z' && !['a', 'x', 'e', 'l', 't'].includes(args[0])) throw new Error('7z は a x e l t が使えます');
  if (!args.length) throw new Error('引数がありません');
  return { cmd, args };
}
