# データベース設計規約

## 設計原則

- 『達人に学ぶDB設計徹底指南書』の原則に厳格に従う。
- **安易な NULL 許容は禁止**。NULL を許すカラムには理由をコメントで残す。
- 正規化を基本とし、非正規化する場合は ADR に理由を記録。

## 命名規約

- テーブル: 複数形スネークケース（`daily_reports`）
- カラム: 単数形スネークケース（`created_at`）
- 外部キー: `<参照先単数形>_id`（`user_id`）
- boolean: `is_` / `has_` プレフィックス

## マイグレーション運用

- マイグレーションファイルは必ずレビューを通す（自動生成でも差分を読む）。
- 不可逆な変更（カラム削除・型変更）は「追加→移行→削除」の3段階で行う。
- 本番適用前に staging で必ずリハーサルする。

## マルチテナント（profile.md の宣言で選択）

- `multi_tenant: none` — 対策不要。
- `multi_tenant: row_level` — `docs/rules/security/tenancy-row.md` に従う。
- `multi_tenant: schema` — `docs/rules/security/tenancy-schema.md` に従う。
- `multi_tenant: database` — `docs/rules/security/tenancy-database.md` に従う。

## バックアップ・シード

- バックアップ: [例: 日次スナップショット・保持30日]（infra.md と整合させる）
- シードデータは `backend/<app>/fixtures/` に置き、`just seed` で投入できるようにする。

## ER図

- スキーマ変更時は `docs/diagrams/er.md` を必ず更新（`/diagram` コマンド参照）。
