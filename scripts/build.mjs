import {cpSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
rmSync('dist',{recursive:true,force:true});
cpSync('src','dist',{recursive:true});
const n='node_modules/';
cpSync(n+'@ffmpeg/ffmpeg/dist/esm','dist/vendor/ffmpeg',{recursive:true});
cpSync(n+'@ffmpeg/core/dist/esm','dist/vendor/core',{recursive:true});
cpSync(n+'@ffmpeg/core-mt/dist/esm','dist/vendor/core-mt',{recursive:true});
cpSync('engines/7z','dist/vendor/7z',{recursive:true});
cpSync('LICENSE','dist/LICENSE.txt');
writeFileSync('dist/index.html',readFileSync('dist/index.html','utf8').replace('__REPO__',process.env.GITHUB_REPOSITORY||''));
// FFmpegワーカーに、/opfs/ への出力をOPFSへ直接書く処理を足す
const wf='dist/vendor/ffmpeg/worker.js', mark='await ffmpeg.exec(...args);';
const w=readFileSync(wf,'utf8');
if(!w.includes(mark)) throw new Error('worker.js の形が変わっています');
writeFileSync(wf,w.replace(mark,`const out = args[args.length - 1];
        const h = out.startsWith('/opfs/') ? await openOpfs(out) : null;
        try { await ffmpeg.exec(...args); }
        finally { if (h) { h.flush(); h.close(); } }`)+`
async function openOpfs(path) {
    const root = await navigator.storage.getDirectory();
    const h = await (await root.getFileHandle(path.slice(6), { create: true })).createSyncAccessHandle();
    const FS = ffmpeg.FS;
    try { FS.mkdir('/opfs'); } catch {}
    FS.writeFile(path, '');
    const node = FS.lookupPath(path).node, ops = node.node_ops;
    node.node_ops = { ...ops, setattr(n, attr) { const { size, ...rest } = attr; if (size !== undefined) h.truncate(size); ops.setattr(n, rest); } };
    node.stream_ops = {
        llseek: (s, off, whence) => off + (whence === 1 ? s.position : whence === 2 ? h.getSize() : 0),
        read(s, buf, off, len, pos) { const t = new Uint8Array(len), n = h.read(t, { at: pos }); buf.set(t.subarray(0, n), off); return n; },
        write: (s, buf, off, len, pos) => h.write(buf.slice(off, off + len), { at: pos }),
    };
    return h;
}
`);
writeFileSync('dist/sw.js',readFileSync('dist/sw.js','utf8').replace('__VERSION__',process.env.GITHUB_SHA||Date.now()));
