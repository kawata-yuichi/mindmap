# シーケンス図: [機能名]

> このファイルをコピーして `<機能名>.md` を作成する。
> 相関ID（traceparent）の伝播を含む場合は明記すること（observability.md）。

```mermaid
sequenceDiagram
    participant U as Browser
    participant FE as Next.js
    participant BE as Django REST
    participant DB as PostgreSQL

    U->>FE: [操作]
    Note over FE: traceparent 検証/生成
    FE->>BE: POST /api/v1/[resource]（traceparent 伝播）
    BE->>DB: INSERT
    DB-->>BE: OK
    BE-->>FE: 201 Created
    FE-->>U: [画面更新]
```
