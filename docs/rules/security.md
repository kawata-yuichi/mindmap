# セキュリティ規約（共通）

## シークレット管理

- シークレットは `.env`（ローカル）と Secrets Manager（クラウド）で管理。
- **リポジトリへのコミット絶対禁止**。`.env.example` にキー名のみ記載。
- 誤コミット時は即ローテーション（削除コミットでは無効化されない）。

## 依存脆弱性

- `.github/dependabot.yml` による自動更新PRを週次で処理する。
- CI で `pip-audit`（backend）・`npm audit --audit-level=high`（frontend）を実行。

## 入力・出力

- 入力検証は境界（DRF Serializer / フォームスキーマ）で必ず行う。
- SQL は ORM 経由のみ。生SQLは Service 層でパラメータバインド必須。
- XSS: React の標準エスケープに任せ、`dangerouslySetInnerHTML` は原則禁止。
- CSRF: セッション認証の場合は Django 標準の CSRF 保護を無効化しない。
- CORS: 許可オリジンは環境変数で明示列挙。`*` 禁止。
- CSP: 本番では最低限 `default-src 'self'` を設定。

## 個人情報

- 個人情報カラムは entities.md に明示し、ログへの出力を禁止する。
- 削除要求に応えられるよう、物理削除 or 匿名化の方針を設計時に決める。

## 監査ログ

- 認証イベント（ログイン成否）・権限変更・重要データの更新は監査ログに記録。

## 選択式ルール（profile.md の宣言 → 読むファイル）

| 宣言 | ファイル |
|---|---|
| `authz: simple` | 追加ルールなし（認証のみ） |
| `authz: rbac` | `security/rbac.md` |
| `authz: abac` | `security/abac.md` |
| `multi_tenant: row_level` | `security/tenancy-row.md` |
| `multi_tenant: schema` | `security/tenancy-schema.md` |
| `multi_tenant: database` | `security/tenancy-database.md` |
