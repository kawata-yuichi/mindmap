# インフラ規約

## 原則

- インフラは IaC（Terraform）で管理し、手動変更（ClickOps）禁止。
- 環境差分は変数ファイルのみで表現し、構成コードは全環境共通にする。

## コンテナ

- frontend / backend それぞれに Dockerfile を置く（マルチステージビルド）。
- ローカル開発は `just dev`（非コンテナ）を基本とし、Docker は本番同等性確認に使う。

## 環境変数

- 定義は各ディレクトリの `.env.example` を唯一のカタログとする（キー追加時は必ず更新）。
- 本番のシークレットは Secrets Manager（security.md 参照）。

## ホスティング（プロジェクト開始時に決定して追記）

- frontend: [例: Vercel / Cloud Run]
- backend: [例: Cloud Run / ECS]
- DB: [例: Cloud SQL / RDS]（バックアップ: database.md と整合させる）

## DNS / TLS

- ドメインと証明書の管理場所を明記: [例: Route53 + ACM 自動更新]

## 監視

- ヘルスチェック（observability.md の /healthz・/readyz）を外形監視に登録。
- アラート通知先: [例: Slack #alerts チャンネル]
