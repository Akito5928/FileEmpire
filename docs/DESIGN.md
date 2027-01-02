# 設計

## UI / UX

ファイル追加を中心にした単一画面。ファイル解析後におすすめ操作を提示し、基本設定 → 詳細設定（オプション検索） → コマンドプレビューの順に高度な操作へ進める。ジョブキュー、進捗、ログ、出力一覧を同じ画面で確認できる。ライト／ダーク表示に対応。

## アーキテクチャ

- `src/app.js`: UI、入力解析、操作候補、FFmpeg / 7-Zip の引数生成、ジョブキュー、出力処理。
- FFmpeg Worker: FFmpeg WASM を実行。
- `src/archive-worker.js`: 7-Zip WASM を実行。
- `src/sw.js`: アプリ資産のキャッシュ、クロスオリジン分離ヘッダー。
- `scripts/build.mjs`: `dist/` 生成、エンジン配置、FFmpeg フィルター／オプション一覧の生成、OPFS 出力対応の Worker 調整。
- `scripts/build7z.sh`: 固定した 7-Zip ソースを取得し、Emscripten 向けパッチを適用して ST / MT をビルド。

## データ処理

入力は Worker 内の仮想ファイルシステムへ読み取り専用で渡す。通常の出力はメモリ上に生成する。対応する単一出力操作では OPFS に直接書き込める。出力は Blob ダウンロード、または対応ブラウザの File System Access API で保存する。

## ブラウザ内保存

- `localStorage`: UI 設定、お気に入り、履歴など。
- Service Worker Cache: アプリと利用済みエンジン資産。
- OPFS: 対応操作の一時・直接出力領域。
- IndexedDB は現行実装では使用していない。

## プライバシーとセキュリティ

ファイルのアップロード機能はなく、処理対象データはブラウザ内に留まる。アプリ本体や未キャッシュのエンジンは配信元からダウンロードされる。コマンドはシェル文字列としてではなく引数配列で渡す。ブラウザのクロスオリジン分離を Service Worker で付与し、SharedArrayBuffer を使うマルチスレッドエンジンを利用可能にする。

## ビルド・デプロイ

GitHub Actions で Emscripten 4.0.9 をセットアップし、`scripts/build7z.sh` で 7-Zip をビルド、`npm ci` と `npm run build` で配布物を作成し GitHub Pages にデプロイする。

## テスト

`test.yml` は Playwright / Chromium で `tests/smoke.py` を実行する。UI 操作と各種処理の完了を確認し、一部のアーカイブ出力では内容一致も確認する。画質・音質評価、大容量ストレス、Firefox / Safari / モバイル環境は自動テストの対象外。詳細は [TESTING.md](TESTING.md)。
