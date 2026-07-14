# /diagram — 図（Mermaid）の生成・更新

引数: $ARGUMENTS（例: 「日報提出のシーケンス図」「ER図更新」）

> UI（ワイヤーフレーム・コンポーネント）は Claude Design で管理する。`/design` を使うこと。
> このコマンドは Mermaid のテキスト図（ER / シーケンス / アーキテクチャ）専用。

## 図の種類と置き場所

| 種類 | 形式 | 保存先 |
|---|---|---|
| ER図 | Mermaid `erDiagram` | `docs/diagrams/er.md`（分割時 `er-<domain>.md`） |
| シーケンス図 | Mermaid `sequenceDiagram` | `docs/diagrams/sequences/<機能名>.md` |
| アーキテクチャ図 | Mermaid `graph` | `docs/rules/architecture.md` 内 |

## ルール

- **ER図**: 1図あたり最大10エンティティ程度。超えたらドメイン単位で
  `er-<domain>.md` に分割し、`er.md` を目次にする。DBスキーマ変更時は必ず更新。
- **シーケンス図**: 相関ID（traceparent）の伝播を含む場合は明記する。
- 図はコードと同じ PR に含め、乖離させない。
