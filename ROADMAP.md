# 開発ロードマップ & マイルストーン

> 人間が管理するファイル。AIは「現在地」の把握に使う。
> タスク管理は3層: このファイル（フェーズ地図）/ GitHub Projects（Issueの作業ボード）/ CURRENT_TASK.md（AIの現在1タスク）。

## プロジェクトボード（GitHub Projects）

> `/todo`・`/kickoff` が参照するボード設定。`/kickoff` で埋まる。Projects v2。

- repo: `[owner/repo]`
- project_owner: `[org または user 名]`
- project_number: `[番号]`
- project_url: `[https://github.com/orgs/<org>/projects/<番号>]`

> ⚠️ **このプロジェクト専用のボードだけを登録すること。** 他プロジェクトのボードを指定すると
> `/todo` が Issue を混入させてしまう。未登録のうちは `/todo` はボード操作を行わない。

> 各 Phase は**親 Issue（label: `phase`）**に対応させ、その番号を Phase 見出しに記録する
> （例: `## Phase 1: …（#12）`）。Phase 内の各項目は**タスク sub-issue（label: `task`）**として
> 親にリンクしてボードに載せ、Status（Todo / In Progress / Done）で進捗を管理する。
> タスクは着手時に**実行 sub-issue（label: `todo`）**へ分解する（詳細: `.claude/commands/todo.md`）。
> 親 Issue の進捗バー（n/m）で GitHub 側からフェーズ進捗が見える。

## Phase 0: 土台（全プロジェクト共通・削除しない）

> 開始シーケンスの固定部分（ADR 0004）。`/kickoff` の直後に必ずこの順で実行する。

- [ ] `/bootstrap` — frontend/backend の土台生成（カスタムUser・traceparent・共通エラーJSON・healthz・Logs/ 出力・型同期の疎通）
- [ ] `/login-slice` — ログイン機能で DB→API→型→画面→E2E の一本串を通す（品質ゲート）

## Phase 1: [フェーズ名]（Current）

- [ ] [タスクA（例: 認証基盤の構築）]
- [ ] [タスクB]

## Phase 2: [フェーズ名]

- [ ] [タスクC]
- [ ] [タスクD]
