# /bootstrap — 開発土台の生成（kickoff 直後に1回・全プロジェクト共通）

`/kickoff` 完了後に必ず実行する。ROADMAP の **Phase 0** に対応。
ドメイン機能はここでは作らない（最初の機能は `/login-slice` で作る）。

## 着手前に必ず読むこと

- docs/rules/backend.md・frontend.md・observability.md・security.md・cicd.md・testing.md
- docs/project/profile.md（rendering / authz — 生成内容がこれに従う）
- justfile・backend/.env.example・frontend/.env.example

## 行動規範

- `/todo` の着手フローに従う: Phase 0 のタスク Issue（`/kickoff` が作成済み。無ければ `/todo` で作成）を
  実行 sub-issue に分解し、`CURRENT_TASK.md` に転記してから開始。ブランチ `feat/<タスクissue番号>-bootstrap`。

## Backend（Django + DRF / uv・backend/ に閉じる）

1. uv で初期化。依存: django / djangorestframework / drf-spectacular / structlog /
   dj-database-url / django-cors-headers / pytest / pytest-django / ruff。
   **ルートに pyproject.toml / package.json を置かない。**
2. **カスタム User を最初に作る**: accounts アプリ + `AUTH_USER_MODEL = "accounts.User"` を
   **初回 migrate の前に**設定する（後からの変更は事実上不可能。`/login-slice` の受け皿）。
3. settings: .env 読み込み（SECRET_KEY / DEBUG / DATABASE_URL / ALLOWED_HOSTS /
   CORS_ALLOWED_ORIGINS）。DATABASE_URL 未設定時は sqlite フォールバック（ローカル即起動）。
4. traceparent ミドルウェア: クライアント値を検証（信頼しない）、無ければ生成 →
   structlog の contextvars に trace_id をバインド。
5. 共通例外ハンドラ（DRF EXCEPTION_HANDLER）: 共通エラーJSON
   `{ error: { code, message, error_type(3値), trace_id, details } }` に丸める。
6. structlog: JSON・標準出力。**ファイル出力はアプリに持たせない**（`just dev` の tee が
   `Logs/` に書く: observability.md）。
7. `/healthz`（liveness）・`/readyz`（readiness: DB疎通）、`/api/v1/` 空ルータ、
   drf-spectacular のスキーマ + Swagger UI。
8. スモークテスト最低4本（healthz / readyz / traceparent 伝播 / エラーJSON整形）を TDD で。

## Frontend（Next.js + TypeScript・frontend/ に閉じる）

1. create-next-app（TS・App Router・ESLint）。profile の rendering 宣言に従う。
2. Prettier / Vitest / Playwright をセットアップ（docs/rules/testing.md）。
3. **rewrites プロキシ**: next.config で `/api/*` → バックエンド（NEXT_PUBLIC_API_BASE_URL）へ転送。
   セッション Cookie 認証を**同一オリジンで成立させる**ため（`/login-slice` の前提条件）。
4. 共通 API クライアント（src/lib/api-client）: `traceparent` ヘッダ付与・credentials 送信・
   エラー時は共通エラーJSONの `trace_id` を保持し画面表示できる形にする（observability.md）。
5. 生成型の置き場 `src/types/api/` を用意（中身は `just sync-schema` が生成）。

## 仕上げ（手動手順の自動化）

- `backend/.env.example` → `backend/.env`、`frontend/.env.example` → `frontend/.env.local` をコピー。
- `lefthook install` を実行して pre-commit を有効化。
- `just sync-schema` が backend→schema→TS型 まで通ることを確認。

## 検証（実際に実行して結果を報告。期待と違えば正直に報告）

- `cd backend && uv run pytest` → 全パス
- `just lint` → エラーなし（CI と同一結論になること: cicd.md）
- `just sync-schema` → openapi/schema.yaml 生成成功
- `just dev` → /healthz・/readyz が応答し、`Logs/backend.log`・`Logs/frontend.log` が生成される

## 完了後

- Conventional Commits でコミットし、ROADMAP Phase 0 の `/bootstrap` を `[x]` に更新。
- 次は `/login-slice`（認証の一本串）へ。
