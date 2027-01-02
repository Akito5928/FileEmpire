# File Empire 0.1.0
仕様は docs/（SPEC, CATALOG, ENGINES, DESIGN, FORMATS）、フィルター評価は docs/FILTERS.md。
公開: GitHubにpushし、Settings → Pages → Source を「GitHub Actions」にする。ローカルにNode.jsは不要。

7-Zipは 26.07 を scripts/build7z.sh でソースからビルドする（Actionsが自動実行）。

OPFS直接出力は、出力が1ファイルの操作（変換・結合・焼き込みなど）が対象。

ライセンス: GPL-2.0-or-later（FFmpegコア）。7-ZipはLGPL + unRAR制限。公開時はLICENSE全文と対応ソースへの案内を追加すること。
