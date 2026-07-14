# /login-slice — ログイン機能で「一本串」を通す（bootstrap 直後に1回・全プロジェクト共通）

DB → API → OpenAPI → TS型 → 画面 → E2E を最初に貫通させる**品質ゲート**。ROADMAP の **Phase 0** に対応。
これが通れば、スキーマ駆動・traceparent 伝播・Logs/ 出力のすべてが実証済みになる。

## 前提

- `/bootstrap` 完了（accounts.User・rewrites プロキシ・共通APIクライアントが存在する）。
- 既に User モデルがあるプロジェクトでは**それを使う**（新設しない）。

## 着手前に必ず読むこと

- docs/rules/backend.md・frontend.md・security.md・testing.md・observability.md
- docs/project/profile.md（authz の enforcement は後続 Phase。ここは**認証のみ**）
- .claude/commands/new-api.md（スキーマ駆動パイプラインに従う）

## 行動規範

- `/todo` の着手フローに従う: Phase 0 のタスク Issue（`/kickoff` が作成済み。無ければ `/todo` で作成）を
  実行 sub-issue に分解し、`CURRENT_TASK.md` に転記してから開始。ブランチ `feat/<タスクissue番号>-login-slice`。

## 認証方式（既定）

- **セッション Cookie（httponly）+ CSRF 保護**。rewrites プロキシにより同一オリジンで成立する。
- フロントと API を別ドメインに分ける構成のときだけ JWT を検討し、選択理由を ADR に記録する。

## Backend

1. `/api/v1/auth/login`（POST: email/password）・`/logout`（POST）・`/me`（GET）を
   Serializer → Service → View で実装（TDD。認証失敗・未認証アクセスの失敗ケースを含む）。
2. **開発用ユーザーの seed** を用意（fixtures + `just seed` で投入）。認証情報は
   `backend/.env.example` のコメントに記載し、本番では使わない旨を明記
   （これが無いと後述の完了条件「実ブラウザでログイン」が満たせない）。

## スキーマ駆動

3. `just sync-schema` → TS 型生成 → `git diff openapi/ frontend/src/types/api/` で契約レビュー →
   API 実装と**同一コミット**。

## Frontend

4. ログイン画面を実装。`docs/design/wireframes/` にワイヤーがあればそれに従う。
   無ければ先に `/design` でワイヤー作成を提案してから進める。
5. 共通クライアント経由で login → ログイン後シェルで `/me` の内容を表示 → logout。
   未認証アクセスは /login へリダイレクト。エラー時は `trace_id` を画面に表示（observability.md）。

## E2E・完了条件

6. Playwright: seed ユーザーで「ログイン → /me 表示 → ログアウト」が通る。
7. `just dev` で**実ブラウザからログインでき**、`Logs/backend.log` と `Logs/frontend.log` に
   **同一 trace_id** が記録されている（確認: `just trace <trace_id>`）。

## 完了後

- ROADMAP Phase 0 の `/login-slice` を `[x]` に更新。
- 以降は Phase 1 の機能開発へ（`/todo` で Issue 着手 → `/new-api`・`/new-page`）。
