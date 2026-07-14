# /todo — GitHub Issues + Projects による GTD タスク管理（3階層）

引数: $ARGUMENTS（例: 「今日やることは？」「日報のCSV出力を思いついた」「#42 に着手」）

タスク管理は3層:
- **ROADMAP.md** … フェーズ地図（人間管理）
- **GitHub Projects** … Issue の作業ボード（Status で進捗管理）
- **CURRENT_TASK.md** … AI が今見ている1タスク

## Issue の3階層（GitHub 側から進捗を見えるようにする）

| 階層 | label | 対応するもの | close 条件 |
|---|---|---|---|
| Phase 親Issue | `phase` | ROADMAP の Phase（例: Phase 1: MVP） | 配下のタスクがすべて closed |
| タスク sub-issue | `task` | Phase 内の1項目（ROADMAP の箇条書き） | 配下の実行 sub-issue がすべて closed（PR マージ） |
| 実行 sub-issue | `todo` | タスクの実装ステップ（`CURRENT_TASK.md` の Step と**1対1**） | 該当ステップの完了 |

- 親子リンクは GitHub の **sub-issues** を使う（親 Issue に進捗バー n/m が自動表示される）。
- ボードには **Phase 親とタスク sub-issue** を載せる。実行 sub-issue は親タスクの進捗バーで
  見えるため、既定ではボードに載せない。
- `CURRENT_TASK.md` は**タスク単位**で転記し、実装ステップに実行 sub-issue 番号を併記する。
- ブランチ/PR は**タスク単位**（`feat/<タスクissue番号>-<説明>`）。

## ボード設定とガード

ボード設定は `ROADMAP.md`「プロジェクトボード」節から読む（`project_owner` / `project_number` / `repo`）。

**ガード（重要）**: 値がプレースホルダ（`[...]`）のまま、または未登録なら、**ボード操作（`gh project` 系）と
Issue 階層の作成を一切実行しない**。`/kickoff` の Q14 で**このプロジェクト専用のボード**を登録するよう
促すだけにとどめる。他プロジェクトのボードには絶対に Issue を追加しない。

## 前提

- `gh` CLI に Projects スコープ（無ければ `gh auth refresh -s project`）。
- sub-issues の操作は REST API（`<repo>` は ROADMAP の `repo:` 値）:
  - 子の ID 取得: `gh api repos/<repo>/issues/<子番号> --jq .id`
  - 親子リンク: `gh api repos/<repo>/issues/<親番号>/sub_issues -F sub_issue_id=<ID>`
  - 子一覧: `gh api repos/<repo>/issues/<親番号>/sub_issues --jq '.[] | "#\(.number) \(.state) \(.title)"'`
  - **フォールバック**: sub-issues API が使えない場合は親 Issue 本文のタスクリスト
    （`- [ ] #<番号>`）で代替する（これでも進捗表示は出る）。
- Projects の組み込みワークフロー「Auto-add to project」「Item closed → Done」の有効化を推奨。

## 手順（引数の意図で分岐）

### 追加（思いつき・依頼）
1. どの階層かを判断する（迷ったらユーザーに確認）: Phase 内の新項目 → `task` ／
   既存タスクの作業分解 → `todo` ／ 新しいフェーズ → `phase`（通常は ROADMAP 更新とセット）。
2. `gh issue create --title "<要約>" --body "<詳細>" --label <階層label>`
3. sub-issues API で親にリンクする（`todo` はタスクへ、`task` は Phase 親へ）。
4. `phase`・`task` はボードへ追加:
   `gh project item-add <project_number> --owner <project_owner> --url <Issue URL>`
   （Auto-add 有効時は二重追加に注意）。

### 確認（今日やること・一覧）
- `gh project item-list <project_number> --owner <project_owner> --format json` を
  Status（Todo / In Progress / Done）ごとに整理して表示し、優先順を提案。
- 着手中タスクは sub-issues 一覧で**残りの実行 sub-issue** を提示する。
- In Progress が複数あれば「WIP を絞る」よう促す。

### 着手（タスク単位）
1. 対象タスクに**実行 sub-issue が無ければ、実装ステップに分解して作成**し、親子リンクする
   （`CURRENT_TASK.md` の実装ステップと1対1になる粒度で）。
2. CLAUDE.md の行動規範に従い、タスク内容を `CURRENT_TASK.md` に転記する
   （Phase 番号・タスク番号・各ステップの実行 sub-issue 番号を記録）。
3. タスクの Status を **In Progress** に更新。ID は以下で都度取得:
   - project-id: `gh project view <project_number> --owner <project_owner> --format json`（`.id`）
   - Status フィールド/オプションID: `gh project field-list <project_number> --owner <project_owner> --format json`
   - item-id: `gh project item-list ... --format json` から対象 Issue の item を特定
   - 更新: `gh project item-edit --id <item-id> --project-id <project-id> --field-id <status-field-id> --single-select-option-id <In Progress の option-id>`

### 完了（下の階層から上へ伝播させる）
1. **ステップ完了ごと**: `CURRENT_TASK.md` のチェックを `[x]` にし、対応する実行 sub-issue を
   `gh issue close <番号>` で閉じる。
2. **タスク完了**（実行 sub-issue がすべて closed・PR マージ）: タスク sub-issue を close
   （「Item closed → Done」有効なら Status は自動で Done）。`CURRENT_TASK.md` をリセット
   （`CURRENT_TASK.md.example` の内容に戻す）。
3. **Phase 完了**（タスクがすべて closed）: Phase 親Issue を close し、ROADMAP.md の該当 Phase の
   チェックを `[x]` に更新する。

## ブランチ名との対応

- ブランチは**タスク sub-issue** 単位: `feat/<タスクissue番号>-<短い説明>`（`docs/rules/git-workflow.md`）。
