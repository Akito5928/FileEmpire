import {FFmpeg} from './vendor/ffmpeg/index.js';
const $=s=>document.querySelector(s), base=new URL('./vendor/',import.meta.url).href;
let files=[], cancelFn=null, urls=[], results=[], queue=[], busy=false;

// 項目定義: [id, ラベル, 初期値または選択肢]
const F=(id,label,v='')=>[id,label,v];
const PW=F('pw','パスワード'), SEL=F('sel','対象パス（空白区切り、空なら全部）'), EXTRA=F('extra','追加オプション');
const Q=F('q','品質',['標準','高','軽量']), SS=F('ss','開始（秒）'), T=F('t','長さ（秒）');
const OPS={
 convert:['変換・圧縮',F('fmt','形式',['mp4','webm','mkv','mov','mp3','m4a','opus','ogg','flac','wav','gif','png','jpg','webp']),Q,F('vc','映像コーデック(mp4/mkv/mov)',['H.264','H.265']),F('h','高さ(px)'),F('fps','FPS'),F('mute','音声',['あり','なし']),SS,T,EXTRA,F('vb','映像ビットレート（例 2M）'),F('ab','音声ビットレート（例 192k）'),F('th','スレッド数')],
 cut:['トリミング（再エンコードなし）',SS,T],
 split:['分割',F('t','区切り（秒）','60')],
 merge:['結合（同じ形式同士、一覧の順）'],
 audio:['音声抽出',F('fmt','形式',['mp3','m4a','opus','flac','wav'])],
 frames:['画像抽出',F('fps','1秒あたりの枚数','1'),F('fmt','形式',['png','jpg'])],
 subx:['字幕抽出',F('n','字幕番号','0'),F('fmt','形式',['srt','ass','vtt'])],
 suba:['字幕追加（1番目が動画、2番目が字幕）'],
 meta:['メタデータ',F('title','タイトル'),F('strip','既存情報',['残す','消す'])],
 burn:['字幕焼き込み（動画・字幕・フォントを追加）',F('font','フォント内の名前（例 Noto Sans JP）')],
 edit:['編集・フィルター',F('crop','クロップ（幅:高さ:x:y）'),F('rot','回転・反転',['なし','右90°','左90°','180°','左右反転','上下反転']),F('bri','明るさ（-1〜1）'),F('con','コントラスト（1が標準）'),F('sat','彩度（1が標準）'),F('blur','ぼかし（例 3）'),F('sharp','シャープ（例 1）'),F('dn','映像ノイズ除去',['なし','あり']),F('speed','速度（0.5〜2）'),F('vol','音量（例 1.5、-6dB）'),F('norm','音量の正規化',['なし','あり']),F('adn','音声ノイズ除去',['なし','あり']),F('bass','低音（dB）'),F('treble','高音（dB）'),F('fade','フェードイン（秒）'),F('fout','フェードアウト（秒）'),F('text','文字入れ（フォントファイルも追加）'),F('size','文字サイズ','32'),F('color','文字色','white'),F('tx','文字の横位置','(w-text_w)/2'),F('ty','文字の縦位置','h-text_h-20'),
  ...[60,170,350,1000,3500,10000].map(f=>F('eq'+f,`イコライザー ${f}Hz（dB）`))],
 chain:['フィルターを順につなげる',F('name','フィルター名'),F('arg','引数'),F('fmt','出力形式（空なら同じ）')],
 overlay:['合成・透かし・クロマキー（1番目が土台、2番目を重ねる）',F('x','横位置','W-w-10'),F('y','縦位置','H-h-10'),F('key','抜く色（例 0x00ff00、空なら抜かない）'),F('w','重ねる側の幅(px)'),F('alpha','不透明度（0〜1）')],
 mix:['音声ミックス'],
 gen:['生成（テスト映像・単色・音）',F('src','種類',['testsrc','color','sine','noise']),F('t','長さ（秒）','5'),F('v','色または周波数','blue')],
 stream:['ストリーム選択',F('map','残すストリーム（例 0:v:0 0:a:1）','0')],
 chapter:['チャプター設定',F('ch','開始秒=名前（; 区切り）','0=開始;60=本編')],
 bsf:['Bitstream Filter',F('name','名前（例 h264_mp4toannexb）'),F('to','対象',['v','a']),F('fmt','出力形式（空なら同じ）')],
 seq:['連番画像から動画（一覧の順）',F('fps','1秒あたりの枚数','10')],
 filter:['全フィルター（名前を指定）',F('name','フィルター名'),F('arg','引数（例 sigma=3）'),F('fmt','出力形式（空なら同じ）')],
 complex:['複数入力フィルター',F('graph','filter_complex（例 [0:v][1:v]hstack[v]）'),F('map','出力ラベル','[v]'),F('fmt','出力形式','mp4')],
 info:['詳細情報（ffprobe）'],
 ffcmd:['FFmpegコマンド',F('cmd','引数（入力は /in/名前、出力は /out/名前）')],
 create:['圧縮してアーカイブ作成',F('fmt','形式',['7z','zip','tar','wim','gz','bz2','xz']),F('mx','圧縮レベル',['5','0','1','3','7','9']),PW,F('he','ファイル名も暗号化(7z)',['しない','する']),F('vol','分割サイズ（例 100m）'),F('solid','ソリッド(7z)',['on','off']),EXTRA,F('m0','圧縮方式（例 lzma2、ppmd、deflate）'),F('md','辞書サイズ（例 16m）'),F('fb','ワードサイズ'),F('mmt','スレッド数（マルチスレッド時、最大4）')],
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
 $('#chain').hidden=$('#op').value!=='chain';
 const els=OPS[$('#op').value].slice(1).map(([id,label,v])=>{
  const l=document.createElement('label'); l.textContent=label;
  const e=document.createElement(Array.isArray(v)?'select':'input'); e.id='o_'+id;
  if(Array.isArray(v)) v.forEach(x=>e.add(new Option(x))); else e.value=v;
  if(id==='pw') e.type='password';
  if(['cmd','extra','sel'].includes(id)) l.className='wide';
  if(id==='name'&&['filter','chain'].includes($('#op').value)) e.setAttribute('list','filters');
  l.append(e); return l;});
 const adv=els.filter(l=>['o_vb','o_ab','o_m0','o_md','o_fb','o_extra','o_th','o_mmt',...[60,170,350,1000,3500,10000].map(f=>'o_eq'+f)].includes(l.lastChild.id));
 const d=document.createElement('details'); d.className='wide'; d.append(Object.assign(document.createElement('summary'),{textContent:'詳細設定'}),...adv);
 const op=$('#op').value, list={convert:'ffopts',ffcmd:'ffopts',create:'zopts',zcmd:'zopts'}[op];
 if(list){
  const n=Object.assign(document.createElement('input'),{placeholder:'オプションを検索'}), v=Object.assign(document.createElement('input'),{placeholder:'値（不要なら空）'}), add=Object.assign(document.createElement('button'),{type:'button',className:'sub',textContent:'オプションを追加'});
  n.setAttribute('list',list);
  add.onclick=()=>{const t=$('#o_extra')||$('#o_cmd'), z=list==='zopts'; if(!n.value) return; t.value=`${t.value} ${n.value}${v.value?(z?'=':' ')+v.value:''}`.trim(); preview();};
  const row=document.createElement('div'); row.className='wide'; row.append(n,v,add); d.append(row);
  if(!adv.length){adv.push(row); d.prepend(d.querySelector('summary'));}
 }
 $('#opts').replaceChildren(...els.filter(l=>!adv.includes(l)),...(adv.length?[d]:[]));
}
$('#op').onchange=fields; fields();

const base_=n=>n.split('/').pop();
async function isArchive(f){
 const b=new Uint8Array(await f.slice(0,265).arrayBuffer()), m=String.fromCharCode(...b);
 return m.startsWith('PK\x03\x04')||m.startsWith('7z\xbc\xaf')||m.startsWith('Rar!')||m.startsWith('\x1f\x8b')||m.startsWith('BZh')||m.startsWith('\xfd7zXZ')||m.slice(257,262)==='ustar'||ARCH.test(f.name);
}
async function addFiles(list){
 for(const f of [...list]){
  const path=f.relPath||f.webkitRelativePath||f.name; let n=path,i=1;
  while(files.some(x=>x.name===n)) n=path.replace(/[^/]*$/,m=>`${i++}_${m}`);
  const file=new File([f],n,{type:f.type}); file.arch=await isArchive(file); files.push(file);
 }
 if(files.length){filterOps(); $('#op').value=files[0].arch?'x':files.some(f=>f.name.includes('/'))?'create':'convert'; fields();}
 showFiles(); analyze();
}
async function walk(entry,out){
 if(entry.isFile){const f=await new Promise((r,j)=>entry.file(r,j)); f.relPath=entry.fullPath.slice(1); out.push(f);}
 else{const rd=entry.createReader(); for(;;){const part=await new Promise((r,j)=>rd.readEntries(r,j)); if(!part.length) break; for(const e of part) await walk(e,out);}}
}
let streams=null, FILTERS=[];
fetch('filters.json').then(r=>r.json()).then(l=>{FILTERS=l; $('#filters').replaceChildren(...l.map(f=>new Option(f.desc,f.name)));});
// 先頭のメディアをffprobeで調べ、使えない操作を隠す
async function analyze(){
 streams=null; $('#probe').textContent=''; const f=files[0]; if(!f||f.arch) return filterOps();
 const ff=new FFmpeg();
 try{
  await ff.load({coreURL:base+'core/ffmpeg-core.js',wasmURL:base+'core/ffmpeg-core.wasm'});
  await ff.createDir('/in'); await ff.mount('WORKERFS',{files:[f]},'/in');
  await ff.ffprobe(['-v','error','-show_streams','-of','json','/in/'+f.name,'-o','/p.json']);
  const s=JSON.parse(new TextDecoder().decode(await ff.readFile('/p.json'))).streams||[];
  if(f!==files[0]||!s.length) return;
  streams=s.map(x=>x.codec_type);
  $('#probe').textContent=s.map(x=>[x.index,x.codec_type,x.codec_name,x.width&&`${x.width}x${x.height}`].filter(v=>v!==undefined&&v!=='').join(' ')).join(' / ');
  filterOps(); suggest();
 }catch(e){log(e.message||String(e));}finally{ff.terminate();}
}
function suggest(){
 const f=files[0]; let ops=[];
 if(f?.arch) ops=['x','l','t'];
 else if(f){
  if(/\.(png|jpe?g|webp|bmp|tiff?)$/i.test(f.name)) ops=['convert','overlay',...(files.length>1?['seq']:[]),'create'];
  else if(streams?.includes('video')) ops=['convert','edit','cut',...(streams.includes('audio')?['audio']:[]),...(streams.includes('subtitle')?['subx']:['suba']),'frames'];
  else if(streams?.includes('audio')) ops=['convert','edit','cut',...(files.length>1?['mix','merge']:[])];
  else ops=['create','h'];
 }
 $('#suggest').replaceChildren(...ops.map(k=>{const b=Object.assign(document.createElement('button'),{type:'button',className:'sub',textContent:OPS[k][0].split('（')[0]}); b.onclick=()=>{$('#op').value=k; fields(); preview();}; return b;}));
}
fetch('options.json').then(r=>r.json()).then(l=>$('#ffopts').replaceChildren(...l.map(o=>new Option(o.desc,o.name))));
for(const [n,d] of Object.entries({'-mx':'圧縮レベル','-m0':'方式','-md':'辞書','-mfb':'ワードサイズ','-ms':'ソリッド','-mmt':'スレッド','-mhe':'ヘッダー暗号化','-mem':'ZIPの暗号方式','-mtm':'更新日時を保存','-x!':'除外（例 -x!*.tmp）','-i!':'対象指定','-xr!':'再帰的に除外','-ssc':'大文字小文字を区別','-scs':'リストの文字コード','-sdel':'圧縮後に削除','-stl':'日時を最新ファイルに合わせる','-bb3':'詳しいログ','-slt':'詳細一覧','-aoa':'すべて上書き','-aos':'既存を残す','-aou':'別名で展開','-so':'標準出力','-t':'形式指定','-u-':'更新方法'})) $('#zopts').append(new Option(d,n));
const MEDIA_OPS=['chain','complex','stream','chapter','bsf','seq','filter','edit','overlay','mix','gen','convert','cut','split','merge','audio','frames','subx','suba','burn','meta','info','ffcmd','create','h','caps'];
const ARCH_OPS=['x','l','t','h','add','del','rn','create','zcmd','bench','caps'];
function filterOps(){
 const ok=!files.length||$('#all').checked?null:files[0].arch?ARCH_OPS:MEDIA_OPS;
 const no=$('#all').checked?[]:[...(streams&&!streams.includes('audio')?['audio','mix']:[]),...(streams&&!streams.includes('subtitle')?['subx']:[])];
 for(const e of $('#op').options) e.hidden=e.disabled=!!ok&&(!ok.includes(e.value)||no.includes(e.value));
 if($('#op').selectedOptions[0]?.disabled){$('#op').value=ok[0]; fields();}
}
$('#all').onchange=()=>{filterOps(); preview();};
function showFiles(){
 suggest();
 $('#entries').replaceChildren();
 filterOps(); queueMicrotask(preview);
 $('#files').replaceChildren(...files.map((f,i)=>{const li=document.createElement('li'),b=document.createElement('button');
  b.className='sub'; b.textContent='外す'; b.onclick=()=>{files.splice(i,1);showFiles();};
  li.append(`${f.name}（${(f.size/1048576).toFixed(1)} MB） `,b); return li;}));
}
$('#pick').onchange=e=>{addFiles(e.target.files);e.target.value='';};
const drop=$('#drop');
drop.ondragover=e=>{e.preventDefault();drop.classList.add('over');};
drop.ondragleave=()=>drop.classList.remove('over');
drop.ondrop=e=>{e.preventDefault();drop.classList.remove('over');
 const entries=[...e.dataTransfer.items].map(i=>i.webkitGetAsEntry?.()).filter(Boolean);
 if(!entries.some(x=>x.isDirectory)) return addFiles(e.dataTransfer.files);
 (async()=>{const out=[]; for(const x of entries) await walk(x,out); await addFiles(out);})();};
$('#pickdir').onchange=e=>{addFiles([...e.target.files]).then(()=>e.target.value='');};

const log=m=>{$('#log').textContent=($('#log').textContent+m+'\n').slice(-60000);};
// 引用符に対応した引数分割（シェルは使わない）
const argv=s=>[...s.matchAll(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g)].map(m=>m[0].replace(/"([^"]*)"|'([^']*)'/g,(_,a,b)=>a??b));
function emit(name,data){
 const url=URL.createObjectURL(new Blob([data])); urls.push(url);
 const a=Object.assign(document.createElement('a'),{href:url,download:base_(name),textContent:name});
 results.push([name,data]); $('#dir').hidden=!window.showDirectoryPicker; $('#allzip').hidden=results.length<2;
 const li=document.createElement('li'); li.append(a); $('#out').append(li);
}

const FONT=/\.(ttf|otf|ttc)$/i; let chain=[];
function showChain(){
 $('#chainlist').replaceChildren(...chain.map((c,i)=>{const li=document.createElement('li'); li.append(c.text+' ');
  for(const [label,fn] of [['上へ',()=>{if(i) chain.splice(i-1,0,...chain.splice(i,1));}],['削除',()=>chain.splice(i,1)]]){
   const b=Object.assign(document.createElement('button'),{type:'button',className:'sub',textContent:label}); b.onclick=()=>{fn();showChain();preview();}; li.append(b);}
  return li;}));
}
function ffArgs(op,o,input){
 const pre=[];
  const src='/in/'+input[0]?.name, stem=input[0]?.name.split('/').pop().replace(/\.[^.]+$/,'')||'output', ext=input[0]?.name.split('.').pop();
  const trim=[...(o.ss?['-ss',o.ss]:[]),...(o.t?['-t',o.t]:[])];
   let a;
   if(op==='convert'){
    const q={'高':0,'標準':1,'軽量':2}[o.q], vf=[]; a=[...trim,'-i',src];
    if(o.h) vf.push(`scale=-2:${+o.h}`); if(o.fps) vf.push(`fps=${+o.fps}`);
    if(vf.length) a.push('-vf',vf.join(','));
    if(['mp4','mkv','mov'].includes(o.fmt)) a.push('-c:v',o.vc==='H.265'?'libx265':'libx264',...(o.vc==='H.265'?['-tag:v','hvc1']:[]),'-preset','veryfast','-crf',String([18,23,30][q]),'-pix_fmt','yuv420p','-c:a','aac');
    if(o.fmt==='webm') a.push('-c:v','libvpx','-crf',String([8,14,30][q]),'-b:v','2M','-c:a','libopus');
    if(['mp3','m4a','opus','ogg'].includes(o.fmt)) a.push('-vn','-b:a',['256k','160k','96k'][q]);
    if(['flac','wav'].includes(o.fmt)) a.push('-vn');
    if(['png','jpg','webp'].includes(o.fmt)) a.push('-frames:v','1');
    if(o.mute==='なし') a.push('-an');
    a.push(...argv(o.extra),`/out/${stem}.${o.fmt}`);
   }
   if(op==='burn'){
    const pick=r=>input.find(f=>r.test(f.name)), v=pick(/\.(mp4|mkv|mov|webm|avi)$/i), s=pick(/\.(srt|ass|vtt)$/i), font=pick(/\.(ttf|otf|ttc)$/i);
    if(!v||!s||!font) throw new Error('動画、字幕（srt/ass/vtt）、フォント（ttf/otf/ttc）を追加してください');
    const sp='/sub.'+s.name.split('.').pop().toLowerCase();
    pre.push([sp,s]);
    pre.push(['/fonts/font.'+font.name.split('.').pop(),font]);
    const style=o.font?`:force_style='FontName=${o.font.replace(/[':,\\]/g,'')}'`:'';
    a=['-i','/in/'+v.name,'-vf',`subtitles=${sp}:fontsdir=/fonts${style}`,'-c:v','libx264','-preset','veryfast','-pix_fmt','yuv420p','-c:a','aac',`/out/${v.name.replace(/\.[^.]+$/,'')}_burn.mp4`];
   }
   if(op==='cut') a=[...trim,'-i',src,'-map','0','-c','copy',`/out/${stem}_cut.${ext}`];
   if(op==='split') a=['-i',src,'-map','0','-c','copy','-f','segment','-segment_time',o.t,'-reset_timestamps','1',`/out/${stem}_%03d.${ext}`];
   if(op==='merge'){
    pre.push(['/list.txt',input.map(f=>`file '/in/${f.name.replace(/'/g,"'\\''")}'`).join('\n')]);
    a=['-f','concat','-safe','0','-i','/list.txt','-c','copy',`/out/merged.${ext}`];
   }
   if(op==='audio') a=['-i',src,'-vn',`/out/${stem}.${o.fmt}`];
   if(op==='frames') a=['-i',src,'-vf',`fps=${+o.fps}`,`/out/${stem}_%05d.${o.fmt}`];
   if(op==='subx') a=['-i',src,'-map',`0:s:${+o.n}`,`/out/${stem}.${o.fmt}`];
   if(op==='suba') a=['-i',src,'-i','/in/'+input[1]?.name,'-map','0','-map','1','-c','copy','-c:s',ext==='mp4'?'mov_text':'copy',`/out/${stem}_sub.${ext}`];
   if(op==='meta') a=['-i',src,'-map','0','-c','copy',...(o.strip==='消す'?['-map_metadata','-1']:[]),...(o.title?['-metadata','title='+o.title]:[]),`/out/${stem}_meta.${ext}`];
   if(op==='convert'){
    if(o.vb){const c=a.indexOf('-crf'); if(c>=0) a.splice(c,2); const b=a.indexOf('-b:v'); if(b>=0) a.splice(b,2); a.splice(a.length-1,0,'-b:v',o.vb);}
    if(o.th) a.splice(a.length-1,0,'-threads',o.th);
    if(o.ab) a.splice(a.length-1,0,'-b:a',o.ab);
   }
   if(op==='edit'){
    const v=[], af=[], audio=/\.(mp3|m4a|wav|flac|ogg|opus|aac)$/i.test(input[0].name);
    if(o.crop) v.push('crop='+o.crop);
    const r={'右90°':'transpose=1','左90°':'transpose=2','180°':'hflip,vflip','左右反転':'hflip','上下反転':'vflip'}[o.rot]; if(r) v.push(r);
    const eq=[['brightness',o.bri],['contrast',o.con],['saturation',o.sat]].filter(x=>x[1]).map(x=>x.join('=')); if(eq.length) v.push('eq='+eq.join(':'));
    if(o.blur) v.push('gblur=sigma='+o.blur); if(o.sharp) v.push('unsharp=5:5:'+o.sharp); if(o.dn==='あり') v.push('hqdn3d');
    if(o.speed){v.push(`setpts=PTS/${+o.speed}`); af.push('atempo='+ +o.speed);}
    if(o.vol) af.push('volume='+o.vol); if(o.norm==='あり') af.push('loudnorm'); if(o.adn==='あり') af.push('afftdn');
    if(o.bass) af.push('bass=g='+o.bass); if(o.treble) af.push('treble=g='+o.treble);
    if(o.fade){v.push('fade=t=in:d='+o.fade); af.push('afade=t=in:d='+o.fade);}
    for(const f of [60,170,350,1000,3500,10000]) if(o['eq'+f]) af.push(`equalizer=f=${f}:t=o:w=1:g=${+o['eq'+f]}`);
    if(o.fout){const d=+o.fout, st=Math.max(0,(o.dur||d)/(+o.speed||1)-d); v.push(`fade=t=out:st=${st}:d=${d}`); af.push(`afade=t=out:st=${st}:d=${d}`);}
    if(o.text&&!audio){
     const font=input.find(f=>FONT.test(f.name)); if(!font) throw new Error('文字入れにはフォントファイル（ttf/otf/ttc）も追加してください');
     const fp='/fonts/font.'+font.name.split('.').pop(); pre.push([fp,font],['/text.txt',o.text]);
     v.push(`drawtext=fontfile=${fp}:textfile=/text.txt:expansion=none:fontsize=${+o.size||32}:fontcolor=${o.color}:x=${o.tx}:y=${o.ty}`);
    }
    a=['-i',src];
    if(!audio&&v.length) a.push('-vf',v.join(','));
    if(af.length) a.push('-af',af.join(','));
    if(!audio) a.push('-c:v','libx264','-preset','veryfast','-pix_fmt','yuv420p','-c:a','aac');
    a.push(`/out/${stem}_edit.${audio?ext:'mp4'}`);
   }
   if(op==='overlay'){
    if(!input[1]) throw new Error('ファイルを2つ追加してください');
    const top=[o.key&&`chromakey=${o.key}:0.15:0.05`,o.alpha&&`format=rgba,colorchannelmixer=aa=${+o.alpha}`,o.w&&`scale=${+o.w}:-1`].filter(Boolean).join(',');
    const over=top?`[1:v]${top}[k];[0:v][k]`:'[0:v][1:v]';
    a=['-i',src,'-i','/in/'+input[1].name,'-filter_complex',`${over}overlay=${o.x}:${o.y}[v]`,'-map','[v]','-map','0:a?','-c:v','libx264','-preset','veryfast','-pix_fmt','yuv420p',`/out/${stem}_overlay.mp4`];
   }
   if(op==='mix'){
    if(input.length<2) throw new Error('音声を2つ以上追加してください');
    a=[...input.flatMap(f=>['-i','/in/'+f.name]),'-filter_complex',`amix=inputs=${input.length}:duration=longest`,'/out/mix.m4a'];
   }
   if(op==='gen'){
    const t=+o.t||5, g={testsrc:`testsrc=d=${t}`,color:`color=c=${o.v}:d=${t}`,sine:`sine=f=${+o.v||440}:d=${t}`,noise:`anoisesrc=d=${t}`}[o.src];
    const snd=['sine','noise'].includes(o.src);
    a=['-f','lavfi','-i',g,...(snd?[]:['-pix_fmt','yuv420p']),`/out/${o.src}.${snd?'wav':'mp4'}`];
   }
   if(op==='stream') a=['-i',src,...argv(o.map).flatMap(m=>['-map',m]),'-c','copy',`/out/${stem}_streams.${ext}`];
   if(op==='chapter'){
    const c=o.ch.split(';').filter(Boolean).map(x=>{const [t,...n]=x.split('=');return [+t*1000,n.join('=').replace(/[=;#\\\n]/g,'\\$&')];});
    pre.push(['/ch.txt',';FFMETADATA1\n'+c.map(([t,n],i)=>`[CHAPTER]\nTIMEBASE=1/1000\nSTART=${t}\nEND=${c[i+1]?.[0]??t+1000}\ntitle=${n}`).join('\n')]);
    a=['-i',src,'-f','ffmetadata','-i','/ch.txt','-map','0','-map_chapters','1','-c','copy',`/out/${stem}_ch.${ext}`];
   }
   if(op==='bsf') a=['-i',src,'-map',o.fmt?'0:'+o.to:'0','-c','copy','-bsf:'+o.to,o.name,`/out/${stem}_bsf.${o.fmt||ext}`];
   if(op==='seq'){
    const q=f=>`file '/in/${f.name.replace(/'/g,"'\\''")}'\nduration ${1/(+o.fps||10)}`;
    pre.push(['/seq.txt',input.map(q).join('\n')]);
    a=['-f','concat','-safe','0','-i','/seq.txt','-vf','scale=trunc(iw/2)*2:trunc(ih/2)*2','-r',String(+o.fps||10),'-pix_fmt','yuv420p','/out/sequence.mp4'];
   }
   if(op==='filter'){
    const f=FILTERS.find(x=>x.name===o.name); if(!f) throw new Error('入力欄の候補からフィルターを選んでください');
    a=['-i',src,f.type==='A'?'-af':'-vf',o.name+(o.arg?'='+o.arg:''),`/out/${stem}_${o.name}.${o.fmt||ext}`];
   }
   if(op==='complex') a=[...input.flatMap(f=>['-i','/in/'+f.name]),'-filter_complex',o.graph,'-map',o.map,`/out/complex.${o.fmt}`];
   if(op==='chain'){
    if(!chain.length) throw new Error('フィルターを「この順番に追加」してください');
    const join=t=>chain.filter(c=>c.type===t).map(c=>c.text).join(',');
    a=['-i',src,...(join('V')?['-vf',join('V')]:[]),...(join('A')?['-af',join('A')]:[]),`/out/${stem}_chain.${o.fmt||ext}`];
   }
   if(op==='ffcmd') a=argv(o.cmd);
 return {a,pre};
}
async function runFF(op,o,input){
 const ff=new FFmpeg(); let text=[];
 cancelFn=()=>ff.terminate();
 ff.on('log',({message})=>{log(message);text.push(message);});
 ff.on('progress',({progress})=>{if(progress>=0&&progress<=1){$('#bar').value=progress; $('#status').textContent=`処理しています ${Math.round(progress*100)}%`; const j=queue.find(x=>x.state==='処理中'); if(j){j.p=progress; showJobs();}}});
 try{
  const mt=$('#mt').checked||o.vc==='H.265';
  if(mt&&!crossOriginIsolated) throw new Error('マルチスレッドを使うにはページを一度再読み込みしてください（非対応ブラウザでは使えません）');
  const dir=base+(mt?'core-mt/':'core/'), core=dir+(!mt&&'Suspending' in WebAssembly?'ffmpeg-core-jspi':'ffmpeg-core');
  await ff.load({coreURL:core+'.js',wasmURL:core+'.wasm'});
  if(op==='caps'){await ff.exec(['-hide_banner','-'+o.kind]); $('#log').closest('details').open=true; return;}
  await ff.createDir('/in'); await ff.createDir('/out');
  if(input.length) await ff.mount('WORKERFS',{files:input},'/in');
  if(op==='info'){
   const src='/in/'+input[0].name;
   await ff.ffprobe(['-v','error','-show_format','-show_streams','-show_chapters','-of','json',src,'-o','/out/info.json']);
   log(new TextDecoder().decode(await ff.readFile('/out/info.json'))); $('#log').closest('details').open=true;
  }else{
   if(op==='edit'&&o.fout){
    await ff.ffprobe(['-v','error','-show_entries','format=duration','-of','csv=p=0','/in/'+input[0].name,'-o','/dur.txt']);
    o={...o,dur:+new TextDecoder().decode(await ff.readFile('/dur.txt'))||0};
   }
   const {a,pre}=ffArgs(op,o,input);
   for(const [path,d] of pre){ if(path.startsWith('/fonts/')) await ff.createDir('/fonts'); await ff.writeFile(path,typeof d==='string'?d:new Uint8Array(await d.arrayBuffer())); }
   const opfs=$('#opfs').checked&&['convert','cut','merge','audio','suba','burn','meta','edit','overlay','mix','stream','chapter','bsf','seq','filter','complex','chain'].includes(op);
   let tmp, name;
   if(opfs){name=a.at(-1).split('/').pop(); tmp=`fe-out-${Date.now()}-${name}`; a[a.length-1]='/opfs/'+tmp;}
   const code=await ff.exec(['-hide_banner','-y',...a]);
   if(code!==0) throw new Error(`FFmpegが失敗しました（コード ${code}）。ログを確認してください`);
   if(opfs) emit(name,await(await(await navigator.storage.getDirectory()).getFileHandle(tmp)).getFile());
  }
  for(const e of await ff.listDir('/out')) if(!e.isDir) emit(e.name,await ff.readFile('/out/'+e.name));
 }finally{ff.terminate();}
}

function run7z(job,onlog=log){
 return new Promise((res,rej)=>{
  const w=new Worker('archive-worker.js',{type:'module'});
  cancelFn=()=>{w.terminate();rej(new Error('中止しました'));};
  w.onerror=e=>{w.terminate();rej(new Error(e.message||'7-Zipを読み込めません'));};
  w.onmessage=({data})=>{
   if(data.log!==undefined) return onlog(data.log);
   w.terminate();
   if(data.error) return rej(new Error(data.error));
   data.outputs.forEach(f=>emit(f.name,f.data)); res();
  };
  if($('#mt').checked&&!crossOriginIsolated) return rej(new Error('ページを再読み込みしてからマルチスレッドを使ってください'));
  w.postMessage({...job,mt:$('#mt').checked});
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
  const name=`/out/${input[0].name.includes('/')?input[0].name.split('/')[0]:input[0].name.replace(/\.[^.]+$/,'')}.${o.fmt}`, type={gz:'gzip',bz2:'bzip2'}[o.fmt]||o.fmt;
  const a=['a','-t'+type,name,'/in/*','-mx='+o.mx];
  if(o.pw&&['7z','zip'].includes(o.fmt)) a.push(p);
  else if(o.pw) throw new Error('パスワードは7zとZIPだけで使えます');
  if(o.fmt==='7z') a.push('-ms='+o.solid,'-mhe='+(o.he==='する'?'on':'off'));
  if(o.vol) a.push('-v'+o.vol);
  for(const k of ['m0','md','fb']) if(o[k]) a.push(`-m${k==='m0'?(o.fmt==='zip'?'m':'0'):k}=${o[k]}`);
  if($('#mt').checked) a.push('-mmt='+Math.min(+o.mmt||4,4));
  return {args:[...a,...argv(o.extra)]};
 }
 const arc='/out/'+base_(input[0].name), pu=o.pw?[p]:[]; // 更新系で空の-pを渡すと入力待ちで中断する
 if(op==='add') return {copy:base_(input[0].name),args:['a',arc,...input.slice(1).map(f=>'/in/'+f.name),...pu]};
 if(op==='del'){if(!sel.length) throw new Error('削除するパスを入力してください'); return {copy:base_(input[0].name),args:['d',arc,...pu,'--',...sel]};}
 return {copy:base_(input[0].name),args:['rn',arc,...pu,'--',o.from,o.to]};
}

const EACH=['chain','stream','chapter','bsf','filter','edit','convert','cut','split','audio','frames','subx','meta','info','x','l','t'];
const ZIP=['create','x','l','t','h','add','del','rn','bench','zcmd'];
const values=op=>Object.fromEntries(OPS[op].slice(1).map(([id])=>[id,$('#o_'+id).value.trim()]));
const safe=(o)=>{const c={...o}; delete c.pw; for(const k of ['cmd','extra']) if(c[k]) c[k]=c[k].replace(/(^|\s)["']?-p("[^"]*"|'[^']*'|\S)*/g,''); return c;};
const load=k=>{try{return JSON.parse(localStorage.getItem(k))||[];}catch{return [];}};
const store=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch{}};
function apply({op,o}){$('#op').value=op;fields();for(const [k,v] of Object.entries(o)){const e=$('#o_'+k); if(e) e.value=v;}}
function chips(box,key,tag){
 box.replaceChildren(...load(key).map((p,i)=>{const w=document.createElement(tag),b=document.createElement('button');
  b.className='sub'; b.textContent=p.name; b.onclick=()=>apply(p); w.append(b);
  if(key==='fe-fav'){const x=document.createElement('button');x.className='sub';x.textContent='削除';x.onclick=()=>{store(key,load(key).filter((_,j)=>j!==i));draw();};w.append(x,' ');}
  return w;}));
}
function draw(){chips($('#favs'),'fe-fav','span');chips($('#hist'),'fe-recent','li');}
$('#savep').onclick=()=>{const op=$('#op').value,o=safe(values(op));
 const name=[OPS[op][0],o.fmt,o.h&&o.h+'p',o.cmd].filter(Boolean).join(' ');
 store('fe-fav',[{name,op,o},...load('fe-fav').filter(p=>p.name!==name)]);draw();};
draw();

function showJobs(){$('#jobs').replaceChildren(...queue.map(j=>{const li=Object.assign(document.createElement('li'),{textContent:`${j.state}: ${j.name}`}), p=document.createElement('progress'); if(j.state!=='処理中') p.value=j.state==='完了'?1:0; else if(j.p) p.value=j.p; li.append(p); return li;}));}
$('#run').onclick=()=>{
 if(window.Notification?.permission==='default') Notification.requestPermission();
 const op=$('#op').value, o=values(op);
 if(!files.length&&!['caps','bench','ffcmd','zcmd','gen'].includes(op)) return $('#status').textContent='先にファイルを追加してください';
 if(!busy){urls.forEach(URL.revokeObjectURL); urls=[]; results=[]; queue=[]; $('#out').replaceChildren(); $('#log').textContent=''; $('#dir').hidden=$('#allzip').hidden=true;}
 // 分割アーカイブは全巻まとめて1つのジョブにする
 const vols=files[0]?.name.match(/\.\d{3}$/)&&['x','l','t'].includes(op);
 const sorted=vols?[...files].sort((x,y)=>x.name.localeCompare(y.name)):[...files];
 const fonts=op==='edit'?sorted.filter(f=>FONT.test(f.name)):[], main=sorted.filter(f=>!fonts.includes(f));
 for(const input of !vols&&EACH.includes(op)&&main.length?main.map(f=>[f,...fonts]):[sorted])
  queue.push({op,o,input,state:'待機中',name:`${OPS[op][0]} ${input.map(f=>f.name).join(', ')}`});
 const name=[OPS[op][0],o.fmt,o.cmd&&safe(o).cmd].filter(Boolean).join(' ');
 store('fe-recent',[{name,op,o:safe(o)},...load('fe-recent').filter(p=>p.name!==name)].slice(0,10)); draw();
 showJobs(); work();
};
async function work(){
 if(busy) return; busy=true;
 let j;
 while((j=queue.find(x=>x.state==='待機中'))){
  const {op,o,input}=j; j.state='処理中'; showJobs(); $('#bar').removeAttribute('value'); $('#status').textContent='処理しています';
  try{
   if(ZIP.includes(op)||o.kind==='7-Zip'){await run7z({...args7z(op,o,input),files:input}); if(['l','t','h','bench','caps'].includes(op)) $('#log').closest('details').open=true;}
   else await runFF(op,o,input);
   j.state='完了';
  }catch(e){j.state='失敗'; let m=e.message||String(e);
   if(/memory|out of bounds|Array buffer|allocat|Aborted/i.test(m+$('#log').textContent.slice(-600))) m='メモリが足りない可能性があります。OPFS出力、低い解像度、小さい辞書サイズ、少ないスレッド数を試してください（'+m+'）';
   log(m); $('#status').textContent=m;}
  showJobs();
 }
 busy=false; cancelFn=null; $('#bar').value=0;
 const ng=queue.filter(x=>x.state==='失敗').length; $('#status').textContent=ng?`${ng}件失敗しました。ログを確認してください`:'完了しました';
 if(document.hidden&&window.Notification?.permission==='granted') navigator.serviceWorker.ready.then(r=>r.showNotification('File Empire',{body:$('#status').textContent}));
}
$('#allzip').onclick=async()=>{
 const list=results.map(([n,d])=>new File([d],n)); $('#allzip').hidden=true;
 try{await run7z({args:['a','-tzip','/out/file-empire.zip','/in/*'],files:list});}catch(e){$('#status').textContent=e.message;}
}
$('#cancel').onclick=()=>{queue=queue.filter(j=>j.state!=='待機中'); cancelFn?.(); showJobs();};
$('#dir').onclick=async()=>{
 try{const d=await showDirectoryPicker({mode:'readwrite'});
  for(const [name,data] of results){
   const parts=name.split('/'), leaf=parts.pop(); let dir=d;
   for(const p of parts) dir=await dir.getDirectoryHandle(p,{create:true});
   let n=leaf,i=1; while(await dir.getFileHandle(n).then(()=>true,()=>false)) n=`${i++}_${leaf}`;
   const w=await (await dir.getFileHandle(n,{create:true})).createWritable(); await w.write(data); await w.close();}
  $('#status').textContent='フォルダに保存しました';
 }catch(e){if(e.name!=='AbortError') $('#status').textContent='保存できませんでした: '+e.message;}
};
navigator.serviceWorker?.register('sw.js');

const quote=x=>/[\s"']/.test(x)?JSON.stringify(x):x;
function preview(){
 const op=$('#op').value, o=values(op); delete o.pw;
 try{
  if(!files.length&&!['ffcmd','zcmd','bench','gen'].includes(op)) return $('#preview').textContent='';
  const z=ZIP.includes(op);
  if(['info','caps'].includes(op)) return $('#preview').textContent='';
  $('#preview').textContent=(z?['7zz',...args7z(op,o,files).args]:['ffmpeg',...ffArgs(op,o,files).a]).map(x=>quote(z?x.replace(/^-p.+/,'-p***'):x)).join(' ');
 }catch(e){$('#preview').textContent=e.message;}
}
$('section').addEventListener('input',e=>{if(e.target.id!=='op') preview();}); $('#op').addEventListener('change',preview);
// 前回の一時出力を削除する
navigator.storage?.getDirectory().then(async d=>{for await(const n of d.keys()) if(n.startsWith('fe-out-')) d.removeEntry(n).catch(()=>{});});

$('#browse').onclick=async()=>{
 const f=files[0]; if(!f?.arch) return $('#status').textContent='先にアーカイブを追加してください';
 const paths=[], pw=$('#o_pw')?.value||'';
 try{await run7z({args:['l','-slt','-ba','/in/'+f.name,'-p'+pw],files},l=>{if(l.startsWith('Path = ')) paths.push(l.slice(7));});}
 catch(e){return $('#status').textContent='中身を読めません。展開を選び、パスワードを入力してから押してください';}
 if(!['x','del'].includes($('#op').value)){$('#op').value='x'; fields(); $('#o_pw').value=pw;}
 $('#entries').replaceChildren(...paths.map(p=>{const l=document.createElement('label'),c=document.createElement('input'); c.type='checkbox'; c.value=p;
  c.onchange=()=>{$('#o_sel').value=[...$('#entries').querySelectorAll(':checked')].map(x=>x.value.includes('"')?`'${x.value}'`:`"${x.value}"`).join(' '); preview();};
  l.append(c,' '+p); return l;}));
};

$('#chainadd').onclick=()=>{
 const o=values('chain'), f=FILTERS.find(x=>x.name===o.name);
 if(!f) return $('#status').textContent='候補からフィルターを選んでください';
 chain.push({type:f.type,text:o.name+(o.arg?'='+o.arg:'')}); showChain(); preview();
};
