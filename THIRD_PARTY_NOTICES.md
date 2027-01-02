# サードパーティライセンス・通知

File Empire 本体のソースコードは GPL-2.0-or-later で提供します。GPLv2 のライセンス本文は [LICENSE](LICENSE) を参照してください。アプリに同梱する第三者コンポーネントは、それぞれのライセンス条件に従います。

## FFmpeg WASM

- パッケージ: `@ffmpeg/ffmpeg`, `@ffmpeg/core`, `@ffmpeg/core-mt`
- バージョン: 0.13.0
- ソース: https://github.com/ffmpegwasm/ffmpeg.wasm/tree/v0.13.0
- FFmpeg upstream: https://ffmpeg.org/
- `@ffmpeg/ffmpeg` JavaScript ラッパー: MIT License
- `@ffmpeg/core` / `@ffmpeg/core-mt`: GPL-2.0-or-later

MIT License の通知:

```text
MIT License

Copyright (c) 2019 Jerome Wu

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

FFmpeg コアの GPL ライセンス本文は配布物の `LICENSE.txt`（リポジトリの `LICENSE` のコピー）を参照してください。

## 7-Zip

- バージョン: 26.07
- upstream: https://github.com/ip7z/7zip/tree/26.07
- 使用ソースコミット: `c1cca6e5e2f62b5db537c5ab7c2d918e6718cc9b`
- ビルドパッチ: [scripts/7z-emscripten.patch](scripts/7z-emscripten.patch)
- 主なライセンス: GNU LGPL 2.1-or-later。ファイルによって BSD 2-Clause、BSD 3-Clause、Public Domain 等が適用される。
- RAR 展開コードには unRAR license restriction が適用される。RAR 圧縮アルゴリズムの再実装・RAR アーカイブ作成には使用しない。

ビルド生成物には upstream の以下の通知・ライセンス文書を含めます（ST / MT の各エンジンディレクトリ内）。

- `License.txt`: 7-Zip のライセンス概要とファイル別ライセンス情報
- `LGPL-2.1.txt`: GNU LGPL 2.1 本文（upstream の `DOC/copying.txt`）
- `unRarLicense.txt`: unRAR license restriction

## ソースと変更内容

- File Empire の変更コード: このリポジトリの `src/`、`scripts/`、`docs/`。
- 7-Zip の Emscripten 向け変更: `scripts/7z-emscripten.patch`。
- FFmpeg WASM: upstream のバージョン付きソースと配布パッケージを参照。

各コンポーネントのライセンスは、File Empire 本体のライセンスと異なる場合があります。再配布・改変・商用利用を行う場合は、該当するコンポーネントのライセンス本文と条件を確認してください。
