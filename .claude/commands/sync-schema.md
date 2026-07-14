# /sync-schema — OpenAPI スキーマ → TS 型の同期

## 手順

1. `just sync-schema` を実行する。
   （内部: drf-spectacular で `openapi/schema.yaml` 再生成 → openapi-typescript で
   `frontend/src/types/api/schema.d.ts` 生成）
2. `git diff openapi/ frontend/src/types/api/` で差分を確認し、意図しない契約変更が
   ないかレビューする。
3. 差分がある場合、関連する API 実装と**同一コミット**でコミットする。
4. フロントで型エラーが出た場合は「バックエンドの契約変更にフロントが未追従」を意味する。
   型エラーを握りつぶさず、フロント実装を契約に合わせて修正する。
