# プロジェクト概要

[1〜2行で記述。詳細は docs/project/overview.md を参照]

# AI行動規範（必須・毎タスク）

1. タスク着手時、まず `CURRENT_TASK.md` を読む（無ければ `CURRENT_TASK.md.example` からコピーして作成）。対象 Issue の完了条件と実装ステップを転記・更新してからコードを書き始めること。
2. ステップ完了ごとに `CURRENT_TASK.md` のチェックを `[x]` に更新すること。
3. 作業着手前に下のルーティング表を参照し、該当ルールを必ず読むこと。

# ルーティング表（作業内容 → 着手前に読むファイル）

| 作業内容 | 読むファイル |
|---|---|
| フロント実装 | `docs/rules/frontend.md` |
| API/バックエンド実装 | `docs/rules/backend.md` + `docs/rules/database.md` |
| API追加・変更（型同期含む） | `.claude/commands/new-api.md` |
| ログ/エラー調査 | `docs/rules/observability.md` |
| セキュリティ関連 | `docs/rules/security.md` |
| CI/CD・デプロイ | `docs/rules/cicd.md` + `docs/rules/infra.md` |
| テスト方針 | `docs/rules/testing.md` |
| Git運用・PR作成 | `docs/rules/git-workflow.md` |
| タスク/ボード操作 | `.claude/commands/todo.md` |
| UI作成（Claude Design） | `.claude/commands/design.md` |
| 図（ER/シーケンス）の作成・更新 | `.claude/commands/diagram.md` |
| （全作業共通） | `docs/project/overview.md`・`profile.md`・`entities.md` |

# コマンドリファレンス

- プロジェクト初期化（コピー直後に1回）: `/kickoff`
- 土台生成（kickoff 直後に1回）: `/bootstrap`
- ログイン一本串（bootstrap 直後に1回）: `/login-slice`
- UI作成（Claude Design）: `/design`
- 開発サーバー起動: `just dev`（ログは `Logs/` にも出力）
- ログの trace_id 串刺し検索: `just trace <trace_id>`
- テスト実行: `just test`
- Lint/Format: `just lint`
- API型同期: `just sync-schema`
- ワイヤーフレーム表示: `just wireframe <name>`

# 開発の進め方

- 開始シーケンス（全プロジェクト共通・ROADMAP の Phase 0）: `/kickoff` → `/bootstrap` → `/login-slice` → Phase 1 の機能開発。
- タスク管理は3層: `ROADMAP.md`（フェーズ地図）/ GitHub Projects（Issue の作業ボード・Status 管理）/ `CURRENT_TASK.md`（AIの現在1タスク）。
- Issue は3階層で管理: Phase 親Issue → タスク sub-issue → 実行 sub-issue（GitHub 側から進捗可視化。詳細は `.claude/commands/todo.md`）。
- 日々のタスクは `/todo` で操作（Issue 作成 → 親子リンク → ボード追加 → Status 遷移 → クローズ）。ボード設定は `ROADMAP.md` の「プロジェクトボード」節。
