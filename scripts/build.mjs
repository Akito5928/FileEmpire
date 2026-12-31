import {cpSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
rmSync('dist',{recursive:true,force:true});
cpSync('src','dist',{recursive:true});
const n='node_modules/';
cpSync(n+'@ffmpeg/ffmpeg/dist/esm','dist/vendor/ffmpeg',{recursive:true});
cpSync(n+'@ffmpeg/core/dist/esm','dist/vendor/core',{recursive:true});
cpSync(n+'@ffmpeg/core-mt/dist/esm','dist/vendor/core-mt',{recursive:true});
for(const f of ['7zz.es6.js','7zz.wasm','License.txt']) cpSync(n+'7z-wasm/'+f,'dist/vendor/7z/'+f);
writeFileSync('dist/sw.js',readFileSync('dist/sw.js','utf8').replace('__VERSION__',process.env.GITHUB_SHA||Date.now()));
