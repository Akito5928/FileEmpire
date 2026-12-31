import {FFmpeg} from './vendor/ffmpeg/index.js';
const $=s=>document.querySelector(s), base=new URL('./vendor/',import.meta.url).href;
let files=[], cancelFn=null, urls=[];

// 項目定義: [id, ラベル, 初期値または選択肢]
const F=(id,label,v='')=>[id,label,v];
const PW=F('pw','パスワード'), SEL=F('sel','対象パス（空白区切り、空なら全部）'), EXTRA=F('extra','追加オプション');
const Q=F('q','品質',['標準','高','軽量']), SS=F('ss','開始（秒）'), T=F('t','長さ（秒）');
const OPS={
 convert:['変換・圧縮',F('fmt','形式',['mp4','webm','mkv','mov','mp3','m4a','opus','ogg','flac','wav','gif','png','jpg','webp']),Q,F('h','高さ(px)'),F('fps','FPS'),F('mute','音声',['あり','なし']),SS,T,EXTRA],
 cut:['トリミング（再エンコードなし）',SS,T],
 split:['分割',F('t','区切り（秒）','60')],
 merge:['結合（同じ形式同士、一覧の順）'],
 audio:['音声抽出',F('fmt','形式',['mp3','m4a','opus','flac','wav'])],
 frames:['画像抽出',F('fps','1秒あたりの枚数','1'),F('fmt','形式',['png','jpg'])],
 subx:['字幕抽出',F('n','字幕番号','0'),F('fmt','形式',['srt','ass','vtt'])],
 suba:['字幕追加（1番目が動画、2番目が字幕）'],
 meta:['メタデータ',F('title','タイトル'),F('strip','既存情報',['残す','消す'])],
 info:['詳細情報（ffprobe）'],
 ffcmd:['FFmpegコマンド',F('cmd','引数（入力は /in/名前、出力は /out/名前）')],
 create:['圧縮してアーカイブ作成',F('fmt','形式',['7z','zip','tar','wim','gz','bz2','xz']),F('mx','圧縮レベル',['5','0','1','3','7','9']),PW,F('he','ファイル名も暗号化(7z)',['しない','する']),F('vol','分割サイズ（例 100m）'),F('solid','ソリッド(7z)',['on','off']),EXTRA],
 x:['展開',PW,SEL], l:['内容を確認',PW], t:['整合性テスト',PW],
 h:['ハッシュ計算',F('alg','方式',['SHA256','CRC32','CRC64','MD5','SHA1','SHA512','SHA3-256','XXH64','BLAKE2sp'])],
 add:['アーカイブに追加（1番目がアーカイブ）',PW],
 del:['アーカイブから削除',SEL,PW],
 rn:['アーカイブ内の名前変更',F('from','現在のパス'),F('to','新しいパス'),PW],
 bench:['ベンチマーク'],
 zcmd:['7-Zipコマンド',F('cmd','引数（入力は /in/名前、出力は /out/名前）')],
 caps:['対応機能の一覧',F('kind','種類',['encoders','decoders','filters','muxers','demuxers','bsfs','protocols','7-Zip'])]
};
const ARCH=/\.(7z|zip|rar|tar|gz|bz2|xz|wim|iso|cab|arj|lzh|dmg|vhdx?|vmdk|zst|001)$/i;
for(const [k,v] of Object.entries(OPS)) $('#op').add(new Option(v[0],k));
function fields(){
 $('#opts').replaceChildren(...OPS[$('#op').value].slice(1).map(([id,label,v])=>{
  const l=document.createElement('label'); l.textContent=label;
  const e=document.createElement(Array.isArray(v)?'select':'input'); e.id='o_'+id;
  if(Array.isArray(v)) v.forEach(x=>e.add(new Option(x))); else e.value=v;
  if(id==='pw') e.type='password';
  if(['cmd','extra','sel'].includes(id)) l.className='wide';
  l.append(e); return l;}));
}
$('#op').onchange=fields; fields();

function addFiles(list){
 for(const f of list){let n=f.name,i=1; while(files.some(x=>x.name===n)) n=`${i++}_${f.name}`; files.push(new File([f],n));}
 if(files.length){$('#op').value=ARCH.test(files[0].name)?'x':'convert'; fields();}
 showFiles();
}
function showFiles(){
 $('#files').replaceChildren(...files.map((f,i)=>{const li=document.createElement('li'),b=document.createElement('button');
  b.className='sub'; b.textContent='外す'; b.onclick=()=>{files.splice(i,1);showFiles();};
  li.append(`${f.name}（${(f.size/1048576).toFixed(1)} MB） `,b); return li;}));
}
$('#pick').onchange=e=>{addFiles(e.target.files);e.target.value='';};
const drop=$('#drop');
drop.ondragover=e=>{e.preventDefault();drop.classList.add('over');};
drop.ondragleave=()=>drop.classList.remove('over');
drop.ondrop=e=>{e.preventDefault();drop.classList.remove('over');addFiles(e.dataTransfer.files);};

const log=m=>{$('#log').textContent=($('#log').textContent+m+'\n').slice(-60000);};
// 引用符に対応した引数分割（シェルは使わない）
const argv=s=>[...s.matchAll(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g)].map(m=>m[0].replace(/"([^"]*)"|'([^']*)'/g,(_,a,b)=>a??b));
function emit(name,data){
 const url=URL.createObjectURL(new Blob([data])); urls.push(url);
 const a=Object.assign(document.createElement('a'),{href:url,download:name.split('/').pop(),textContent:name});
 const li=document.createElement('li'); li.append(a); $('#out').append(li);
}

async function runFF(op,o,input){
 const ff=new FFmpeg(); let text=[];
 cancelFn=()=>ff.terminate();
 ff.on('log',({message})=>{log(message);text.push(message);});
 ff.on('progress',({progress})=>{if(progress>=0&&progress<=1)$('#bar').value=progress;});
 try{
  await ff.load({coreURL:base+'core/ffmpeg-core.js',wasmURL:base+'core/ffmpeg-core.wasm'});
  if(op==='caps'){await ff.exec(['-hide_banner','-'+o.kind]); $('#log').closest('details').open=true; return;}
  await ff.createDir('/in'); await ff.createDir('/out');
  if(input.length) await ff.mount('WORKERFS',{files:input},'/in');
  const src='/in/'+input[0]?.name, stem=input[0]?.name.replace(/\.[^.]+$/,'')||'output', ext=input[0]?.name.split('.').pop();
  const trim=[...(o.ss?['-ss',o.ss]:[]),...(o.t?['-t',o.t]:[])];
  if(op==='info'){
   await ff.ffprobe(['-v','error','-show_format','-show_streams','-show_chapters','-of','json',src,'-o','/out/info.json']);
   log(new TextDecoder().decode(await ff.readFile('/out/info.json'))); $('#log').closest('details').open=true;
  }else{
   let a;
   if(op==='convert'){
    const q={'高':0,'標準':1,'軽量':2}[o.q], vf=[]; a=[...trim,'-i',src];
    if(o.h) vf.push(`scale=-2:${+o.h}`); if(o.fps) vf.push(`fps=${+o.fps}`);
    if(vf.length) a.push('-vf',vf.join(','));
    if(['mp4','mkv','mov'].includes(o.fmt)) a.push('-c:v','libx264','-preset','veryfast','-crf',String([18,23,30][q]),'-pix_fmt','yuv420p','-c:a','aac');
    if(o.fmt==='webm') a.push('-c:v','libvpx','-crf',String([8,14,30][q]),'-b:v','2M','-c:a','libopus');
    if(['mp3','m4a','opus','ogg'].includes(o.fmt)) a.push('-vn','-b:a',['256k','160k','96k'][q]);
    if(['flac','wav'].includes(o.fmt)) a.push('-vn');
    if(['png','jpg','webp'].includes(o.fmt)) a.push('-frames:v','1');
    if(o.mute==='なし') a.push('-an');
    a.push(...argv(o.extra),`/out/${stem}.${o.fmt}`);
   }
   if(op==='cut') a=[...trim,'-i',src,'-map','0','-c','copy',`/out/${stem}_cut.${ext}`];
   if(op==='split') a=['-i',src,'-map','0','-c','copy','-f','segment','-segment_time',o.t,'-reset_timestamps','1',`/out/${stem}_%03d.${ext}`];
   if(op==='merge'){
    await ff.writeFile('/list.txt',input.map(f=>`file '/in/${f.name.replace(/'/g,"'\\''")}'`).join('\n'));
    a=['-f','concat','-safe','0','-i','/list.txt','-c','copy',`/out/merged.${ext}`];
   }
   if(op==='audio') a=['-i',src,'-vn',`/out/${stem}.${o.fmt}`];
   if(op==='frames') a=['-i',src,'-vf',`fps=${+o.fps}`,`/out/${stem}_%05d.${o.fmt}`];
   if(op==='subx') a=['-i',src,'-map',`0:s:${+o.n}`,`/out/${stem}.${o.fmt}`];
   if(op==='suba') a=['-i',src,'-i','/in/'+input[1]?.name,'-map','0','-map','1','-c','copy','-c:s',ext==='mp4'?'mov_text':'copy',`/out/${stem}_sub.${ext}`];
   if(op==='meta') a=['-i',src,'-map','0','-c','copy',...(o.strip==='消す'?['-map_metadata','-1']:[]),...(o.title?['-metadata','title='+o.title]:[]),`/out/${stem}_meta.${ext}`];
   if(op==='ffcmd') a=argv(o.cmd);
   const code=await ff.exec(['-hide_banner','-y',...a]);
   if(code!==0) throw new Error(`FFmpegが失敗しました（コード ${code}）。ログを確認してください`);
  }
  for(const e of await ff.listDir('/out')) if(!e.isDir) emit(e.name,await ff.readFile('/out/'+e.name));
 }finally{ff.terminate();}
}

function run7z(job){
 return new Promise((res,rej)=>{
  const w=new Worker('archive-worker.js',{type:'module'});
  cancelFn=()=>{w.terminate();rej(new Error('中止しました'));};
  w.onerror=e=>{w.terminate();rej(new Error(e.message||'7-Zipを読み込めません'));};
  w.onmessage=({data})=>{
   if(data.log!==undefined) return log(data.log);
   w.terminate();
   if(data.error) return rej(new Error(data.error));
   data.outputs.forEach(f=>emit(f.name,f.data)); res();
  };
  w.postMessage(job);
 });
}
function args7z(op,o,input){
 const src='/in/'+input[0]?.name, p='-p'+(o.pw||''), sel=o.sel?argv(o.sel):[];
 if(op==='bench') return {args:['b']};
 if(op==='caps') return {args:['i']};
 if(op==='zcmd') return {args:argv(o.cmd)};
 if(op==='x') return {args:['x',src,p,'-o/out','-y','--',...sel]};
 if(op==='l'||op==='t') return {args:[op,src,p]};
 if(op==='h') return {args:['h','-scrc'+o.alg,'/in/*']};
 if(op==='create'){
  const name=`/out/${input[0].name.replace(/\.[^.]+$/,'')}.${o.fmt}`, type={gz:'gzip',bz2:'bzip2'}[o.fmt]||o.fmt;
  const a=['a','-t'+type,name,'/in/*','-mx='+o.mx];
  if(o.pw&&['7z','zip'].includes(o.fmt)) a.push(p);
  else if(o.pw) throw new Error('パスワードは7zとZIPだけで使えます');
  if(o.fmt==='7z') a.push('-ms='+o.solid,'-mhe='+(o.he==='する'?'on':'off'));
  if(o.vol) a.push('-v'+o.vol);
  return {args:[...a,...argv(o.extra)]};
 }
 const arc='/out/'+input[0].name;
 if(op==='add') return {copy:input[0].name,args:['a',arc,...input.slice(1).map(f=>'/in/'+f.name),p]};
 if(op==='del'){if(!sel.length) throw new Error('削除するパスを入力してください'); return {copy:input[0].name,args:['d',arc,p,'--',...sel]};}
 return {copy:input[0].name,args:['rn',arc,p,'--',o.from,o.to]};
}

$('#run').onclick=async()=>{
 const op=$('#op').value, input=[...files];
 const o=Object.fromEntries(OPS[op].slice(1).map(([id])=>[id,$('#o_'+id).value.trim()]));
 if(!input.length&&!['caps','bench','ffcmd','zcmd'].includes(op)) return $('#status').textContent='先にファイルを追加してください';
 urls.forEach(URL.revokeObjectURL); urls=[]; $('#out').replaceChildren(); $('#log').textContent='';
 $('#run').disabled=true; $('#bar').removeAttribute('value'); $('#status').textContent='処理しています';
 try{
  const zip=['create','x','l','t','h','add','del','rn','bench','zcmd'].includes(op)||o.kind==='7-Zip';
  if(zip){await run7z({...args7z(op,o,input),files:input}); if(['l','t','h','bench','caps'].includes(op)) $('#log').closest('details').open=true;}
  else await runFF(op,o,input);
  if(o.cmd) saveHist(op,o.cmd);
  $('#status').textContent='完了しました';
 }catch(e){$('#status').textContent=e.message||String(e);}
 $('#run').disabled=false; $('#bar').value=0; cancelFn=null;
};
$('#cancel').onclick=()=>cancelFn?.();

function readHist(){try{return JSON.parse(localStorage.getItem('fe-hist'))||[];}catch{return [];}}
function saveHist(op,cmd){try{localStorage.setItem('fe-hist',JSON.stringify([[op,cmd],...readHist().filter(h=>h[1]!==cmd)].slice(0,20)));}catch{}showHist();}
function showHist(){$('#hist').replaceChildren(...readHist().map(([op,cmd])=>{const li=document.createElement('li'),b=document.createElement('button');
 b.className='sub'; b.textContent=cmd; b.onclick=()=>{$('#op').value=op;fields();$('#o_cmd').value=cmd;}; li.append(b); return li;}));}
showHist();
navigator.serviceWorker?.register('sw.js');
