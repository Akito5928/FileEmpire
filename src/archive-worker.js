onmessage=async({data:{args,files,copy,mt}})=>{
 try{
  const {default:SevenZip}=await import(mt?'./vendor/7z-mt/7zz.js':'./vendor/7z/7zz.es6.js');
  const s=await SevenZip({print:l=>postMessage({log:l}),printErr:l=>postMessage({log:l}),stdin:()=>null});
  const FS=s.FS; FS.mkdir('/in'); FS.mkdir('/out');
  if(files.length) FS.mount(s.WORKERFS,{files},'/in');
  // 更新系は読み取り専用の入力をコピーしてから書き換える
  if(copy) FS.writeFile('/out/'+copy,new Uint8Array(await files[0].arrayBuffer()));
  const code=s.callMain([...args]);
  if(code) throw new Error(`7-Zipが失敗しました（コード ${code}）。パスワードと形式を確認してください`);
  const outputs=[];
  (function walk(dir){for(const n of FS.readdir(dir)){ if(n==='.'||n==='..') continue;
   const p=dir+'/'+n, st=FS.lstat(p);
   if(FS.isDir(st.mode)) walk(p); else if(FS.isFile(st.mode)) outputs.push({name:p.slice(5),data:FS.readFile(p)});}})('/out');
  postMessage({outputs},outputs.map(o=>o.data.buffer));
 }catch(e){postMessage({error:e.message||String(e)});}
};
