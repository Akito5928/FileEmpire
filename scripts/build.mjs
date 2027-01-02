import {cpSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
rmSync('dist',{recursive:true,force:true});
cpSync('src','dist',{recursive:true});
const n='node_modules/';
cpSync(n+'@ffmpeg/ffmpeg/dist/esm','dist/vendor/ffmpeg',{recursive:true});
cpSync(n+'@ffmpeg/core/dist/esm','dist/vendor/core',{recursive:true});
cpSync(n+'@ffmpeg/core-mt/dist/esm','dist/vendor/core-mt',{recursive:true});
for(const d of ['7z','7z-mt']) cpSync('engines/'+d,'dist/vendor/'+d,{recursive:true});
cpSync('LICENSE','dist/LICENSE.txt');
cpSync('THIRD_PARTY_NOTICES.md','dist/THIRD_PARTY_NOTICES.md');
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
// 同梱FFmpegのフィルター一覧を作る（1入力1出力のみ）
const {createRequire}=await import('node:module');
const core=await createRequire(import.meta.url)('@ffmpeg/core')(), lines=[];
core.setLogger(({message})=>lines.push(message)); await core.exec('-hide_banner','-filters');
const list=lines.map(l=>l.match(/^\s*[TSC.]+\s+(\S+)\s+(V->V|A->A)\s+(.*)/)).filter(Boolean).map(m=>({name:m[1],type:m[2][0],desc:m[3]}));
if(list.length<100) throw new Error('フィルター一覧を取得できません');
writeFileSync('dist/filters.json',JSON.stringify(list));
const core2=await createRequire(import.meta.url)('@ffmpeg/core')(), help=[];
core2.setLogger(({message})=>help.push(message)); await core2.exec('-hide_banner','-h','full');
const opts=new Map(); for(const l of help){const m=l.match(/^\s*(-[A-Za-z][\w:]*)\s+(.*)/); if(m&&!opts.has(m[1])) opts.set(m[1],m[2].replace(/\s+/g,' '));}
if(opts.size<500) throw new Error('オプション一覧を取得できません');
writeFileSync('dist/options.json',JSON.stringify([...opts].map(([name,desc])=>({name,desc}))));
writeFileSync('dist/sw.js',readFileSync('dist/sw.js','utf8').replace('__VERSION__',process.env.GITHUB_SHA||Date.now()));
