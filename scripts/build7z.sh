#!/usr/bin/env bash
# 7-Zip 26.07 を公式ソースから WASM にビルドする（Emscripten 4.0.9 が必要）
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/.." && pwd); W=$(mktemp -d)
git clone -q --depth 1 -b 26.07 https://github.com/ip7z/7zip "$W"
test "$(git -C "$W" rev-parse HEAD)" = c1cca6e5e2f62b5db537c5ab7c2d918e6718cc9b
git -C "$W" apply "$ROOT/scripts/7z-emscripten.patch"
cd "$W/CPP/7zip/Bundles/Alone2"
for v in ${VARIANTS:-st mt}; do
rm -rf _o
if [ $v = st ]; then
  emmake make -j4 -f makefile.emcc ST_MODE=1 CXXFLAGS_EXTRA=-fexceptions "LDFLAGS_EMCC=-O2 -fexceptions -lnodefs.js -lworkerfs.js -sEXPORTED_RUNTIME_METHODS=FS,NODEFS,WORKERFS,callMain -sALLOW_MEMORY_GROWTH=1 -sMAXIMUM_MEMORY=4GB -sSTACK_SIZE=1MB -sMODULARIZE=1 -sEXPORT_ES6=1 -sEXPORT_NAME=SevenZip --post-js post.js --pre-js pre.js"
  D="$ROOT/engines/7z"; N=7zz.es6.js
else
  EMCC_CFLAGS=-pthread emmake make -j4 -f makefile.emcc CXXFLAGS_EXTRA=-fexceptions "LDFLAGS_EMCC=-pthread -sPTHREAD_POOL_SIZE=16 -O2 -fexceptions -lnodefs.js -lworkerfs.js -sEXPORTED_RUNTIME_METHODS=FS,NODEFS,WORKERFS,callMain -sALLOW_MEMORY_GROWTH=1 -sMAXIMUM_MEMORY=4GB -sSTACK_SIZE=1MB -sMODULARIZE=1 -sEXPORT_ES6=1 -sEXPORT_NAME=SevenZip --post-js post.js --pre-js pre.js"
  # スレッド用ワーカーが自分のファイル名を参照するため、名前は変えない
  D="$ROOT/engines/7z-mt"; N=7zz.js
fi
mkdir -p "$D"
cp _o/7zz.js "$D/$N"
cp _o/7zz.wasm "$W/DOC/License.txt" "$D/"
cp "$W/DOC/copying.txt" "$D/LGPL-2.1.txt"
cp "$W/DOC/unRarLicense.txt" "$D/"
done
