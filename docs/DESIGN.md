# 設計
## UI/UX
ファイル追加を中心にした1画面。解析結果からおすすめ操作を表示し、基本設定、詳細設定（オプション検索）、コマンドの順に深くする。ライト/ダーク対応。
## アーキテクチャとデータ処理
app.js（UI・キュー）→ FFmpeg Worker / archive-worker.js → WASM。入力はWORKERFS、出力はMEMFSかOPFS、保存はダウンロードかFile System Access API。設定はlocalStorage、エンジンはService Workerでキャッシュ。IndexedDBは使っていない。
## セキュリティ・プライバシー
SPEC.mdを参照。
## ビルド・デプロイ
pages.yml: Emscripten 4.0.9 → scripts/build7z.sh → npm run build → GitHub Pages。
## テスト
test.yml: tests/smoke.py。操作の完了、展開内容の一致、分割アーカイブ、中身の選択、7-Zip MTを確認。画質・音質、大容量、他ブラウザは手動確認（利用者が担当）。
