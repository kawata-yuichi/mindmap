---
# プロジェクトプロファイル（案件開始時に必ず設定。AI・CI双方が参照）
domain: internal-tool        # internal-tool | saas | btoc
multi_tenant: none           # none | row_level | schema | database
authz: rbac                  # simple | rbac | abac
rendering: csr               # csr | ssr | ssg_isr
seo: false                   # true | false
---

# プロファイルの読み方

上の宣言に応じて、以下の選択式ルールを読むこと。

| 宣言 | 読むファイル |
|---|---|
| `authz: rbac` | `docs/rules/security/rbac.md` |
| `authz: abac` | `docs/rules/security/abac.md` |
| `multi_tenant: row_level` | `docs/rules/security/tenancy-row.md` |
| `multi_tenant: schema` | `docs/rules/security/tenancy-schema.md` |
| `multi_tenant: database` | `docs/rules/security/tenancy-database.md` |
| `rendering` / `seo` | `docs/rules/frontend.md` 内の該当ブロック |
