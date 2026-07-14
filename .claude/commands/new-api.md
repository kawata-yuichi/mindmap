# /new-api — 新規/変更 API のスキーマ駆動パイプライン

引数: $ARGUMENTS（例: 「日報の一覧取得API」）

## 前提（必読）

- `docs/rules/backend.md`（Service層・共通エラーJSON）
- `docs/rules/database.md`（モデル変更を伴う場合）

## 手順（順序厳守・型の手書き禁止）

1. **DRF で実装**: Serializer → Service → View → URL。テストも書く（docs/rules/testing.md）。
2. **スキーマ出力**: `just sync-schema` を実行（`openapi/schema.yaml` と
   `frontend/src/types/api/schema.d.ts` が再生成される）。
3. **差分確認**: `git diff openapi/ frontend/src/types/api/` で意図した契約変更かレビュー。
4. **フロント実装**: 生成された型のみを使い、共通APIクライアント経由で実装。
5. **同一コミット**: API実装・schema.yaml・生成型を必ず同じコミットに含める
   （分けると CI の schema-drift 検知で落ちる）。
6. DBスキーマを変更した場合は `/diagram` で ER図 も更新する。
