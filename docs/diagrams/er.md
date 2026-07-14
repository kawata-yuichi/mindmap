# ER図

> 更新ルール: DBスキーマ変更と同一PRで更新する（`/diagram` 参照）。
> 分割基準: 1図あたり最大10エンティティ程度。超えたらドメイン単位で
> `er-<domain>.md` に分割し、このファイルは目次にする。

```mermaid
erDiagram
    USER ||--o{ EXAMPLE : "作成する"
    USER {
        bigint id PK
        varchar email UK "NOT NULL"
        timestamptz created_at "NOT NULL"
    }
    EXAMPLE {
        bigint id PK
        bigint user_id FK "NOT NULL"
        varchar title "NOT NULL"
        timestamptz created_at "NOT NULL"
    }
```
