# Backend 開発規約（Django REST Framework / uv）

## レイヤー設計

- **View は薄く**。リクエスト解釈とレスポンス整形のみ。
- **ビジネスロジックは Service 層**（`<app>/services.py`）にカプセル化。
- Model にはデータ整合性のみ（fat model 禁止）。

## コーディング

- すべての関数に型ヒントを付ける。`print` 禁止（ログは structlog 経由）。
- バリデーションは DRF Serializer で行う。View 内での手動検証禁止。

## API 規約

- パスは `/api/v1/` でバージョニング。
- **API を追加・変更したら必ず `just sync-schema` を実行**し、
  `openapi/schema.yaml` と生成型を同一コミットに含める（CI が drift を検知して落とす）。
- 手順の詳細は `.claude/commands/new-api.md`。

## 共通レスポンス形式

- 成功: リソースをそのまま返す（エンベロープなし）。
- エラー: 例外をそのまま漏らさず、共通ハンドラで以下に丸める:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "入力内容に誤りがあります",
    "error_type": "application",
    "trace_id": "<traceparent の trace-id>",
    "details": []
  }
}
```

- `error_type` は 3値: `application`（コード起因）/ `infrastructure`（環境起因）/ `external`（依存先起因）。
  分類基準は `docs/rules/observability.md`。

## 認可

- profile.md の `authz` 宣言に応じて `docs/rules/security/` の該当ファイルを読むこと。
