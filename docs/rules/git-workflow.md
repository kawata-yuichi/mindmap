# Git 運用規約

## ブランチ

- GitHub Flow。命名: `feat/<issue番号>-<短い説明>`・`fix/<issue番号>-<短い説明>`
  （番号は**タスク sub-issue** のもの。下記「Issue / タスク管理」参照）。
- `main` は常にデプロイ可能。直接 push 禁止。

## コミット

- Conventional Commits に従う: `feat:` `fix:` `docs:` `refactor:` `test:` `chore:`。
- 1コミット1関心事。スキーマ変更（openapi/schema.yaml + 生成型）は API 実装と同一コミット。

## PR

- テンプレート（.github/PULL_REQUEST_TEMPLATE.md）の全項目を埋める。
- セルフレビューしてから依頼する。CI（ci-ok）グリーン必須。
- レビュー観点: 該当する docs/rules/*.md への準拠。

## Issue / タスク管理（3層 × Issue 3階層）

- 管理は3層: **ROADMAP.md**（フェーズ地図・人間管理）/ **GitHub Projects**（作業ボード・Status 管理）/
  **CURRENT_TASK.md**（AI が今見ている1タスク）。ボード設定は ROADMAP.md「プロジェクトボード」節。
- Issue は **3階層**で管理し、GitHub 側から進捗を可視化する（詳細: `.claude/commands/todo.md`）:
  **Phase 親Issue**（label: `phase`）→ **タスク sub-issue**（label: `task`）→ **実行 sub-issue**（label: `todo`）。
  GitHub の sub-issues でリンクし、親 Issue に進捗バー（n/m）を表示させる。
- **close は下から上へ**: 実行がすべて閉じたらタスクを閉じ、タスクがすべて閉じたら Phase を閉じる。
- ボードに載せるのは Phase 親とタスク（実行 sub-issue は親の進捗バーで見る）。
- 着手時はタスクを `CURRENT_TASK.md` に転記（実装ステップ＝実行 sub-issue と1対1）し、
  Status を In Progress にする（CLAUDE.md の行動規範参照）。
- **ブランチ / PR はタスク sub-issue 単位**。PR マージでタスクを close する。
- 操作はすべて `/todo` コマンド経由（作成 → 親子リンク → ボード追加 → Status 遷移 → クローズ）。
- WIP（In Progress）は絞る。1人が並行して In Progress を増やさない。
