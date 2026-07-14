# CI/CD 規約（GitHub Actions）

## パイプライン構成

- **単一ワークフロー（ci.yml）内で `dorny/paths-filter` により分岐**する。
  GitHub Actions ネイティブの `paths:` トリガーは required checks と併用すると
  「スキップされたチェックが永遠に pending でマージをブロックする」ため使用禁止。
- required check は集約ジョブ **`ci-ok`** のみに設定する（各ジョブのスキップは success 扱いで通す）。

## トリガー規則（スキーマ駆動と整合させる）

| 変更パス | 起動するジョブ |
|---|---|
| `frontend/**` | frontend（lint/test/build）+ frontend-types |
| `backend/**` または `openapi/**` | backend（lint/test/schema-drift）**+ frontend-types** |

- backend の API 変更はスキーマ経由でフロントの型を壊すため、
  **フロント型チェック（frontend-types）は backend 変更でも必ず起動**する。

## 品質ゲート

- パイプライン: lint → 型チェック → テスト → セキュリティスキャン → build → deploy。
- schema drift 検知: CI 上でスキーマ・型を再生成し `git diff --exit-code`。差分があれば失敗。

## ブランチ戦略

- GitHub Flow: `main` + 機能ブランチ。`main` は常にデプロイ可能に保つ。
- `main` への直接 push 禁止。PR 必須・`ci-ok` 必須。

## lefthook との役割分担

- lefthook（ローカル）: 高速なチェックのみ（staged ファイルの lint・schema drift）。
- CI（リモート）: フルテスト・セキュリティスキャン・ビルド。ローカルと同じ結論になること。

## デプロイ

- dev: `main` マージで自動。staging/prod: 手動承認（environment protection）。
