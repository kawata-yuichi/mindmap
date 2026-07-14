# UIワイヤーフレーム（Claude Design / 画面モック）

画面全体のワイヤー/モックを置く。`docs/design/`（デザインシステム）の一部として
`/design` コマンドで claude.ai/design と同期する。運用の詳細は `docs/design/README.md`。

## 運用ルール

- 生成: `/design` で `<画面名>.html` として本ディレクトリに保存する。
- **@dsCard**: 先頭行に `<!-- @dsCard group="Screens" -->` を付ける。
- **プレビュー**: `just wireframe <画面名>` でブラウザ表示して確認する。
- **スクリーンショット併置**: 更新時は同名の `<画面名>.png` を併置し、PR でビジュアル差分を見られるようにする。
- 命名: ケバブケース（例: `daily-report-list.html`）。
- 実装は `/new-page` + `docs/rules/frontend.md` の分割基準（150行 / 3層）に従う。
