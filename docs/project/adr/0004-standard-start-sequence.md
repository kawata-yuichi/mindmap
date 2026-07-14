# ADR 0004: 開始シーケンスの標準化（kickoff → bootstrap → login-slice）

- ステータス: 承認済み
- 日付: 2026-07-12

## 文脈

プロジェクトごとに土台生成と最初の機能の進め方がぶれると、テンプレートの規約
（スキーマ駆動・traceparent・構造化ログ）が実際に機能しているかの確認が遅れる。
また Django のカスタム User は初回 migrate 後の導入が事実上不可能で、
土台生成の順序を固定しないと認証実装で後戻りが起きる。

## 決定

全プロジェクトの開始3手を固定し、ROADMAP の **Phase 0** として組み込む。

1. `/kickoff` — プロジェクト固有情報の一問一答（+ GitHub リポジトリ/ボード登録）
2. `/bootstrap` — frontend/backend の土台生成。カスタム User を初回 migrate 前に作成、
   traceparent・共通エラーJSON・structlog・healthz/readyz・Next.js rewrites プロキシ、
   `.env` 作成・lefthook install・型同期の疎通まで自動化
3. `/login-slice` — ログイン機能（セッション Cookie 既定）で DB→API→型→画面→E2E の
   一本串を通す品質ゲート。開発用ユーザーの seed を含む

あわせてローカル開発ログは `just dev` の tee でルート `Logs/` に書き出す
（gitignore 対象・アプリにファイルハンドラは持たせない・`just trace <trace_id>` で串刺し検索）。

## 結果

- どのプロジェクトも「規約が実証された状態」から Phase 1 を始められる。
- 一本串の完了条件（実ブラウザでログインし、FE/BE のログに同一 trace_id）が
  可観測性設定の検収を兼ねる。
- 認証方式の既定はセッション Cookie。別ドメイン構成で JWT を選ぶ場合は ADR に記録する。
