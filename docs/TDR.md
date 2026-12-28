# 技術決定記録
- FFmpeg: ffmpeg.wasm 0.12.10 + 単一スレッドcore 0.12.6（SharedArrayBuffer不要）。ジョブごとに生成し破棄。
- 7-Zip: 7z-wasm 1.1.0 を専用Workerで実行。JS7zとの比較評価は未実施。
- Worker構成: UI → ffmpeg.wasm内蔵Worker / src/worker.js。
- 制限: 入力は全体をメモリに読み込む。コーデック対応はブラウザ上で未検証。
