# [プロジェクト名]

[プロジェクトの1〜2行説明]

## このリポジトリの読み方

| 読者 | 入口 |
|---|---|
| 人間（初見） | この README → `docs/project/overview.md` → `ROADMAP.md` |
| AI（Claude Code） | `CLAUDE.md`（ルーティング表に従って必要なルールだけを読む） |

## セットアップ

1. 必要ツール: [just](https://github.com/casey/just) / [lefthook](https://github.com/evilmartians/lefthook) / uv / Node.js / [gh](https://cli.github.com/)（Projects スコープ: `gh auth refresh -s project`）
2. **Claude Code で `/kickoff` を実行** — 一問一答でプロジェクト固有情報（overview / profile / entities / ROADMAP / プロジェクトボード）が埋まる
3. **`/bootstrap` を実行** — frontend/backend の土台を生成（lefthook install・`.env` 作成・型同期の疎通まで自動）
4. **`/login-slice` を実行** — ログイン機能で DB→API→型→画面→E2E の一本串を通す
5. `just dev` で frontend / backend を同時起動（ログは `Logs/` にも出力される）

> **注意（テンプレ配置直後の状態）**: `frontend/` と `backend/` は空のスタブです。
> アプリ本体は手順3の `/bootstrap` で生成します。`just dev`・`just test`・CI の各ジョブは生成後に有効になります。

## よく使うコマンド

- `just dev` — 開発サーバー同時起動（ログを `Logs/` にも出力）
- `just trace <trace_id>` — `Logs/` を trace_id で串刺し検索（エラー調査）
- `just test` — 全テスト
- `just sync-schema` — OpenAPI スキーマから TS 型を再生成
- `just wireframe <name>` — 画面ワイヤーフレームをブラウザで開く
- `just component <name>` — コンポーネント preview をブラウザで開く
- `/design` — Claude Design で UI を作成・同期（Claude Code 内）

## ドキュメント構成

- `docs/project/` — プロジェクト固有情報（人間が最初に埋める）
- `docs/rules/` — 領域別開発規約（AIが作業前に読む）
- `docs/diagrams/` — ER図・シーケンス図（Mermaid）
- `docs/design/` — UIデザインシステム（Claude Design と同期・`/design`）
