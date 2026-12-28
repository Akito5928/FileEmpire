const ALLOWED = { '-r': /^\d{1,3}$/, '-b:a': /^\d{2,3}k$/, '-ar': /^\d{4,5}$/, '-ac': /^[12]$/, '-pix_fmt': /^yuv(420|422|444)p$/, '-preset': /^(ultrafast|veryfast|fast|medium|slow)$/ };
export function extraArgs(text) {
  const t = text.trim() ? text.trim().split(/\s+/) : [];
  for (let i = 0; i < t.length; i += 2) if (!ALLOWED[t[i]]?.test(t[i + 1] || '')) throw new Error('使えない引数です: ' + t[i]);
  return t;
}
export const withExtra = (cmd, extra) => ({ ...cmd, args: [...cmd.args.slice(0, -1), ...extra, cmd.args.at(-1)] });
