# ［選択式］認可: RBAC（ロールベース）

## 原則

- ロールは DB で管理（`roles` / `user_roles`）。コード内へのロール名ハードコード禁止。
- 権限チェックは DRF Permission クラスに集約。View 内の if 文での判定禁止。
- 「デフォルト拒否」: 明示的に許可されないアクセスはすべて 403。

## 実装指針

- `backend/<app>/permissions.py` に `HasRole("admin")` 形式の共通 Permission を定義。
- フロントは画面出し分けのみに権限情報を使う（真の防御は必ず API 側）。
- ロール一覧と権限マトリクスは `docs/project/entities.md` からリンクされる別表で管理。
