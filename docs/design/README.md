# docs/design — Claude Design デザインシステム（ローカルの正）

このディレクトリは claude.ai/design のデザインシステム・プロジェクトのローカルソース。
`/design` コマンド（`/design-sync` スキル + `DesignSync` ツール）で同期する。

## Claude Design プロジェクト

- **projectId**: `（/design 初回実行時に create_project で発行された UUID をここに記録）`
- claude.ai ログイン必須。未認可なら `/design-login`。

## 構成

- `components/<name>/index.html` — 再利用コンポーネント（Button / Card / Form 等）
- `wireframes/<画面名>.html` — 画面ワイヤー/モック

## 規約

- preview HTML の**先頭行**に `<!-- @dsCard group="Components|Screens|Forms|..." -->`。
- 自己完結HTML（CSS インライン・外部CDN不可）・ケバブケース命名。
- **ローカルが正**。1コンポーネントずつ同期し、一括置換しない。
- `_` 始まり（例: `components/_example/`）は参照用で同期対象外。
- 実装は `/new-page` + `docs/rules/frontend.md` の分割基準（150行 / 3層）に従う。
