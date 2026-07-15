# 要件定義マインドマップ（Mindmap）

新規プロジェクトの **要件定義をマインドマップで組み立て、AI に壁打ちしながら、Markdown（`requirements.md`）に書き出す** ためのツールです。キーボード中心で素早くツリーを編集でき、生成 AI が「次に決めるべき項目の提案」「抜け漏れの洗い出し」「文言の書き換え」を手伝います。

- **フロントエンド完結**（別バックエンド不要）。Next.js 16 App Router + React 19。
- **データはブラウザの localStorage に保存**（サーバDB不要・端末ごと）。
- **AI は各自の API キー持ち込み**（Claude / OpenAI / Gemini）。ローカルで Claude Code を使う場合はキー不要。

---

## クイックスタート（ローカル）

前提: **Node.js 20 以上**。

```bash
cd frontend
npm install
npm run dev
```

ブラウザで http://localhost:3000 を開くと、テンプレートから最初のプロジェクトが自動生成されます。

> リポジトリ直下から [just](https://github.com/casey/just) を使う場合は `just dev`（内部で `cd frontend && npm run dev` を実行）でも起動できます。

---

## 使い方

### 1. プロジェクトを作る／切り替える

左サイドバーでプロジェクトの作成・切り替えができます。作成時にテンプレート（既定／空／自作）を選べます。編集内容は **自動保存**（localStorage・500ms デバウンス）されるので、保存操作は基本不要です（手動保存は `Cmd/Ctrl + S`）。

### 2. マインドマップを編集する（キーボード中心）

ノードを選択して矢印キーで移動、`Tab` で子・`Enter` で弟ノードを追加、`e`/`F2` で編集します。全ショートカットは下表、またはアプリ内で `?` を押すと一覧が出ます。

| 分類 | キー | 動作 |
|---|---|---|
| ナビゲーション | `↑` / `↓` | 同じ階層の前／次のノードへ（親をまたぐ） |
| | `←` / `→` | 親へ／最初の子へ（折りたたみ時は展開） |
| 編集 | `Tab` | 子ノードを追加 |
| | `Enter` | 弟ノードを追加（編集中は確定） |
| | `e` / `F2` | ノードを編集 |
| | `Esc` | 編集を確定して戻る |
| | `Delete` / `Backspace` | ノードを削除 |
| 構造 | `Alt + ↑/↓` | 兄弟内で上／下へ移動 |
| | `Alt + ←/→` | アウトデント／インデント |
| | `Space` | 折りたたみ／展開 |
| | `Shift + ←/→` | 選択ノードを折りたたむ／展開する |
| 選択 | `Shift + ↑/↓` | 選択範囲を上／下へ拡張 |
| 履歴 | `Cmd/Ctrl + Z` | 元に戻す |
| | `Cmd/Ctrl + Shift + Z` | やり直す |
| レイアウト | `Shift + L` | 自動整列（全体を画面にフィット） |
| AI | `Cmd/Ctrl + K` | AI コマンドパレット |
| ファイル | `Cmd/Ctrl + S` | 保存 |
| | `Cmd/Ctrl + E` | `requirements.md` をダウンロード |
| ヘルプ | `?` | ショートカット一覧 |

### 3. AI に手伝ってもらう（`Cmd/Ctrl + K`）

コマンドパレットから 3 つの操作が使えます。提案された項目はいったんプレビュー表示され、`Cmd/Ctrl + Enter` で確定・`Esc` で取消します。

| コマンド | 内容 |
|---|---|
| 次に決める内容を提案 | 選択ノードの配下に、要件定義で確認すべき子項目を提案 |
| 漏れ確認 | ツリー全体から、確認漏れになりがちなトピックを洗い出し |
| 修正（指示を入力） | 選択ノードを、入力した指示に従って書き換え |

AI を使うには、初回に **設定でプロバイダと API キーを登録**してください（下記「AI の設定」）。

### 4. 要件定義を書き出す（`Cmd/Ctrl + E`）

マインドマップを Markdown に変換した **`requirements.md` がブラウザからダウンロード**されます（ブランチは見出し・末端は箇条書きに整形）。ローカル・Vercel いずれの環境でも同じように動きます。

### 5. バックアップ（全プロジェクトの退避／復元）

設定パネルの「データ」タブから、全プロジェクトとテンプレートを **1 つの JSON でエクスポート／インポート**できます（API キーは含まれません）。端末の移行や共有に使えます。

---

## AI の設定

設定パネルの「使用 LLM」でプロバイダを選び、API キーを登録します。キーは **各自のブラウザの localStorage に保存**され、リポジトリやサーバには保存されません（AI 呼び出し時にリクエストヘッダで各プロバイダの API に渡されます）。

| プロバイダ | 既定モデル | キーの取得先 |
|---|---|---|
| Claude（Anthropic） | `claude-haiku-4-5-20251001` | Anthropic Console |
| OpenAI | `gpt-4o-mini` | OpenAI Platform |
| Gemini（Google） | `gemini-2.0-flash` | Google AI Studio |

> **ローカルで Claude Code を使っている場合**は、`claude` CLI が検出されれば API キー未登録でも AI を利用できます（Vercel などサーバ環境では CLI が無いため、キー登録が必須です）。

---

## Vercel へのデプロイ

このリポジトリはそのまま Vercel にインポートできます。**1 点だけ設定が必要**です。

- **Root Directory = `frontend`**（Next.js アプリがサブディレクトリにあるため）。
- サーバ側の環境変数は不要（AI キーは各利用者がブラウザで入力するため）。
- データは各利用者のブラウザ localStorage に保存されます（サーバ側の永続化はありません）。

---

## 開発者向け

```bash
# 開発サーバー（http://localhost:3000）
cd frontend && npm run dev        # または just dev

# テスト（Vitest：単体・コンポーネント）
cd frontend && npm test           # または just test

# Lint / Format（ESLint + Prettier）
cd frontend && npm run lint       # または just lint
cd frontend && npm run format

# E2E（Playwright）
cd frontend && npm run test:e2e

# 本番ビルド
cd frontend && npm run build
```

### 技術スタック

- Next.js 16（App Router） / React 19 / TypeScript
- [@xyflow/react](https://reactflow.dev/)（マインドマップ描画） / dagre（自動レイアウト）
- Zustand（状態管理） / Zod（スキーマ検証）
- AI 連携は Next.js のルートハンドラ（`src/app/api/ai`）経由で各プロバイダを呼び出し

### ディレクトリ

- `frontend/` — アプリ本体（Next.js）
  - `src/app/` — ルーティング・API ルートハンドラ
  - `src/features/` — 機能単位（mindmap / ai / projects / export / settings …）
  - `src/lib/` — 共通基盤（localStorage・クライアント等）
  - `e2e/` — Playwright E2E
- `docs/` — プロジェクト情報・開発規約（`docs/rules/`）・図・デザイン
- `CLAUDE.md` — Claude Code（AI）で開発する際の行動規範・ルーティング表

AI 支援で開発する場合は、まず `CLAUDE.md` とルーティング表が示す `docs/rules/*.md` を参照してください。
