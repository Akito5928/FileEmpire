# エンジン情報

## 採用エンジン

| コンポーネント | バージョン | 用途 | ライセンス |
|---|---|---|---|
| `@ffmpeg/ffmpeg` | 0.13.0 | FFmpeg JavaScript / Worker API | MIT |
| `@ffmpeg/core` | 0.13.0（FFmpeg 9 系） | シングルスレッド・JSPI コア | GPL-2.0-or-later |
| `@ffmpeg/core-mt` | 0.13.0（FFmpeg 9 系） | マルチスレッド・コア | GPL-2.0-or-later |
| 7-Zip | 26.07 | アーカイブ操作（ST / MT） | LGPL-2.1-or-later + ファイル別ライセンス、unRAR 制限 |
| Emscripten | 4.0.9 | 7-Zip の WebAssembly ビルド | upstream のライセンス |

## 7-Zip の再現性

`scripts/build7z.sh` は公式リポジトリの 7-Zip 26.07 を取得し、ソースコミット `c1cca6e5e2f62b5db537c5ab7c2d918e6718cc9b` と一致することを検証してから `scripts/7z-emscripten.patch` を適用する。シングルスレッド版と pthread を使うマルチスレッド版をビルドする。

- upstream: https://github.com/ip7z/7zip/tree/26.07
- ビルドパッチ: [../scripts/7z-emscripten.patch](../scripts/7z-emscripten.patch)
- ビルドスクリプト: [../scripts/build7z.sh](../scripts/build7z.sh)

## FFmpeg WASM

FFmpeg WASM 0.13.0 の npm 配布物を使用する。JavaScript ラッパー `@ffmpeg/ffmpeg` は MIT、コアの `@ffmpeg/core` / `@ffmpeg/core-mt` は GPL-2.0-or-later。通常版とマルチスレッド版を同梱し、実装で JSPI を利用する。

- upstream: https://github.com/ffmpegwasm/ffmpeg.wasm/tree/v0.13.0
- FFmpeg: https://ffmpeg.org/

## 選定メモ

| 候補 | 判断 |
|---|---|
| ffmpeg.wasm 0.13.0 | ST / JSPI / MT と ffprobe を利用できるため採用 |
| 7z-wasm 1.2.0 | 現行の 7-Zip より古いためエンジンとしては不採用 |
| JS7z 2.5.0 | 現行の 7-Zip より古いため不採用 |
| 公式 7-Zip の Emscripten 自前ビルド | 26.07 を固定して ST / MT を構築できるため採用 |

## 実行上の注意

- マルチスレッドには SharedArrayBuffer とクロスオリジン分離が必要。
- マルチスレッドはメモリ使用量が増える場合がある。すべての端末で高速化するとは限らない。
- WASM はブラウザのメモリ・CPU 制約を受ける。大容量ファイルの処理可能性は端末依存。
- FFmpeg のビルドに含まれる機能は、同梱コアが公開する一覧が正。upstream FFmpeg 全機能を利用できるわけではない。

ライセンス詳細は [サードパーティ通知](../THIRD_PARTY_NOTICES.md) を参照。
