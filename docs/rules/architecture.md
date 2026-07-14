# アーキテクチャ規約

## システム構成

```mermaid
graph LR
    U[Browser] --> FE[Next.js<br>frontend/]
    FE -->|"REST /api/v1/<br>traceparent 伝播"| BE[Django REST<br>backend/]
    BE --> DB[(PostgreSQL)]
    BE -.-> EXT[外部API]
    SCHEMA[openapi/schema.yaml] -.->|型生成| FE
    BE -.->|自動出力| SCHEMA
```

## 決定事項（変更時は ADR 必須）

- **スキーマ駆動開発**: `openapi/schema.yaml` が API 契約の唯一の正。
  backend（drf-spectacular）が出力し、frontend（openapi-typescript）が型を生成する。
  型の手書き同期は禁止。手順は `.claude/commands/new-api.md`。
- **モノレポ**: `frontend/` と `backend/` は独立。共通操作は `justfile` に集約。
  ルートに `package.json` / `pyproject.toml` を置いてはならない。
- **相関ID**: W3C Trace Context（`traceparent`）を FE→BE→DB まで伝播。
  詳細は `docs/rules/observability.md`。

## 環境

| 環境 | 用途 | 備考 |
|---|---|---|
| local | 開発 | `just dev` |
| dev | 結合確認 | main への push で自動デプロイ |
| staging | リリース前検証 | [手動承認] |
| prod | 本番 | [手動承認] |

## 技術選定の理由

- 選定の経緯は `docs/project/adr/` を参照。新たな重要決定も必ず ADR に残すこと。
