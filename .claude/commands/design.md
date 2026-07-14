# /design — Claude Design でUIを作り、プロジェクトに反映する

引数: $ARGUMENTS（例: 「日報一覧画面」「Button コンポーネント」「日報フォーム」）

UI を claude.ai/design のデザインシステム・プロジェクトとして作り、そのソースを本リポジトリの
`docs/design/` に置いて同期する。オーケストレーションは **`/design-sync` スキル**に従い、
**`DesignSync` ツール**で push / pull する（スキルが無い環境では DesignSync を直接叩く）。

## 前提

- claude.ai ログイン（デザインスコープ）が必要。未認可なら `/design-login` で認可する。
  ヘッドレス/cron 実行ではデザイン連携が使えないことがある点に注意。
- **ローカル（`docs/design/`）が正（source of truth）**、claude.ai/design 側はビジュアルなギャラリー。
  両者を**1コンポーネントずつ**同期する（一括置換はしない）。

## 置き場所と規約

| 種類 | 保存先 | group 例 |
|---|---|---|
| 再利用コンポーネント | `docs/design/components/<name>/index.html` | Components / Forms |
| 画面ワイヤー/モック | `docs/design/wireframes/<画面名>.html` | Screens |

- 各 preview HTML の**先頭行**に `<!-- @dsCard group="..." -->` を付ける
  （claude.ai/design のギャラリーがこれを読んでカード化する）。
- 自己完結HTML（CSS はインライン。外部CDN不可）・命名はケバブケース。
- `_` で始まるファイル/ディレクトリ（例: `components/_example/`）は参照用。同期対象に含めない。

## 手順

1. **プロジェクト確認/作成**: `DesignSync list_projects` で書き込み可能なデザインシステムを探す。
   無ければ `create_project`（name = プロジェクト名）。
   発行された **projectId を `docs/design/README.md` に記録**し、以後同じ先へ同期する。
2. **ローカルで作成/更新**: 上表の場所に preview HTML を作る（@dsCard マーカー必須）。
   画面は `docs/project/profile.md` の `rendering` / `seo` を踏まえた構成にする。
3. **プレビュー（ローカル）**: `just wireframe <画面名>` / `just component <name>` でブラウザ確認。
4. **同期（push）**: `finalize_plan`（writes に対象パス、deletes は空配列、localDir = `docs/design`）
   → `write_files` で claude.ai/design へアップロード。**1コンポーネントずつ**行い、一括置換しない。
5. **カード登録**: `write_files` の直後に必ず `register_assets` を実行する
   （`@dsCard` からの自動索引は Web を開くまで走らないことがあり、push しただけでは
   ギャラリーにカードが出ない。明示登録で確実にカード化する）。
   asset は `name`・`path`（plan の writes 内）・`group`・`viewport`（画面は概ね 1280×900）を指定。
6. **確認**: claude.ai/design の Design System ペインを再読み込みしてカード表示を確認する。
7. **pull**: リモートで編集された場合は `list_files` / `get_file` で取得し `docs/design/` に取り込む。

## 実装への橋渡し

- 承認された UI を Next.js に落とすときは `/new-page`（画面）を使い、
  `docs/rules/frontend.md` の分割基準に従う。
- `docs/design/components/<name>` は `src/components/ui/` の実装対象と1対1に対応させる。
