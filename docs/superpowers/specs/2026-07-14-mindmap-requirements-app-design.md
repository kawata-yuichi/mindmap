# マインドマップ要件定義アプリ 設計書

- 日付: 2026-07-14
- ステータス: ドラフト（ユーザーレビュー待ち）
- 関連: `.claude/commands/kickoff.md`（連携先）, `docs/rules/frontend.md`, `docs/rules/testing.md`

## 1. 目的・背景

新規プロジェクト参画時に「確認しておくべき事項」の抜け漏れをなくすためのローカル
マインドマップアプリ。要件をマインドマップ形式で可視化しながら、AI（Claude Code）が
「次に決めるべき内容」の提案・ノードの統合/分割・修正を補助する。最終的にマップを
`requirements.md` として出力し、base~ テンプレートのコピーに配置 → `/kickoff` を実行すると
スムーズに開発へ入れる状態を作る。

## 2. スコープ

### 含む

- 木構造マインドマップの作成・編集（ノードの追加/編集/削除/移動）
- **キーボードのみで完結する操作**（AI操作を含む全操作）
- AI補助: 次に決める内容の提案・漏れ確認・統合・分割・修正
- あらかじめ決めておくべき項目の初期ノードテンプレート
- ショートカット参照ページ（チートシート）
- `requirements.md` 出力
- base~ の `/kickoff` を「`requirements.md` があれば事前記入で進める」よう拡張

### 含まない

- マルチユーザー・共同編集・クラウド保存（単一ユーザー・ローカル完結）
- 認証・DB（PostgreSQL/Django は使わない）
- マウス主体の自由ドラッグ配置（レイアウトは自動整列）
- リアルタイム共同編集・履歴のサーバ同期

## 3. 全体アーキテクチャ

1プロセスの Next.js（App Router / CSR）。API Routes が薄いバックエンドとして
AI 呼び出しとファイル入出力を担う。永続化はローカルファイルのみ（DBなし）。

```
Browser (localhost:3000)  ──キー操作──▶  React UI（マインドマップ）
        │                                      │ 状態: zustand + Undo/Redo履歴
        │                                      ▼
        └──▶ Next.js API Routes（薄いバックエンド）
                 ├─ /api/ai      … claude -p を起動しノード操作を生成
                 └─ /api/mindmap … 作業JSONの読み書き ＆ requirements.md 出力
                          │
                          ▼
             ローカルファイル（DBなし）
             ├─ data/<name>.json  … 作業ファイル（自動保存）
             └─ 出力: <base~コピー>/requirements.md
```

### 技術選定

- **Next.js（App Router, CSR）** — base~ の frontend 規約を再利用。SSR不要。
- **Django / PostgreSQL は削除** — 単一ユーザーのローカル文書ツールには過剰。
- **React Flow ＋ dagre**（自動レイアウト）— ノード描画・エッジ・pan/zoom・ミニマップ。
- **zustand** — マインドマップ状態＋Undo/Redo履歴。
- **zod** — AI応答（JSON）の検証。
- **Vitest / Testing Library / Playwright** — テスト（base~ testing.md 準拠）。
- AI エンジン: **Claude CLI headless（`claude -p`）**。既存の Claude Code 認証を利用し
  別APIキー不要。`AiClient` インターフェースで抽象化し差し替え可能。

### ディレクトリ（base~ frontend 3層に準拠）

- `src/app/` — 薄いルーティング。`page.tsx` はマップの読込と `<MindmapEditor>` の組み立てのみ。
- `src/app/api/ai/route.ts` — AI操作エンドポイント（claude -p 起動）。
- `src/app/api/mindmap/route.ts` — 作業JSONの GET/PUT、requirements.md 出力（POST）。
- `src/features/mindmap/` — キャンバス描画・状態ストア・キーボードハンドラ・ノード部品。
- `src/features/ai/` — AIコマンドパレット・プロンプト生成・応答検証。
- `src/features/export/` — ツリー→requirements.md 変換 ／ 初期テンプレ読込。
- `src/features/shortcuts/` — ショートカット参照オーバーレイ（keymap から生成）。
- `src/components/ui/` — 純粋UIパーツ（ドメイン知識を持たない）。
- `src/lib/` — API クライアント・共通型。
- 1ファイル150行以内。超えたら分割。`any` 禁止。

## 4. データモデル（作業JSON）

マインドマップは木構造（ルート=プロジェクト → カテゴリ → 詳細）。フラットな map で保持し、
並び順は各ノードの子IDリストで表現（キーボードでの並べ替え・付け替えが素直）。

```ts
type NodeStatus = 'todo' | 'decided' | 'na'; // 未決 / 決定 / 対象外
type NodeOrigin = 'user' | 'ai';

type MindNode = {
  id: string;
  text: string;              // ノード見出し
  note?: string;             // 決定した内容の詳細（長文可）
  childrenIds: string[];     // 子の順序を保持
  parentId: string | null;   // ルートは null
  status: NodeStatus;        // 抜け漏れ追跡用
  collapsed?: boolean;
  origin?: NodeOrigin;       // AI提案ノードは承認まで区別表示
};

type MindmapDoc = {
  version: number;
  projectName: string;
  rootId: string;
  nodes: Record<string, MindNode>;
};
```

`status` により「未決（todo）」項目が一目で分かり、抜け漏れ防止の可視化に直結する。

## 5. UI・レイアウト

- **React Flow ＋ dagre** による左→右のツリー自動レイアウト。ユーザーはドラッグしない。
- 「移動」＝ドラッグではなく**兄弟間の並べ替え／親の付け替え**として扱う。
- 未決/決定/対象外を色・アイコンで区別。AI提案ノード（`origin:'ai'`）は承認まで別色。
- pan/zoom・ミニマップは React Flow に委譲。

## 6. キーボード操作スキーム（アウトライナー方式）

キーマップは単一の定義データ（後述の「単一の正」）から生成する。

| キー | 動作 |
|---|---|
| ↑ / ↓ | 兄弟ノード間を移動 |
| ← / → | 親へ / 最初の子へ（折りたたみ時は展開） |
| Enter | 弟ノードを追加して即編集 |
| Tab | 子ノードを追加して即編集 |
| F2 / e | 選択ノードを編集 |
| Esc | 編集を確定してナビに戻る |
| Delete / Backspace | 削除（子があれば確認） |
| Alt+↑ / Alt+↓ | 兄弟間で並べ替え |
| Alt+← / Alt+→ | アウトデント / インデント（親の付け替え） |
| Space | 折りたたみ / 展開 |
| Shift+↑ / Shift+↓ | 兄弟を複数選択（統合用） |
| Cmd/Ctrl+Z / Cmd/Ctrl+Shift+Z | Undo / Redo（AI操作も含めすべて取り消せる） |
| Cmd/Ctrl+K | AIコマンドパレット（矢印＋Enterで選択） |
| Cmd/Ctrl+S | 保存 |
| Cmd/Ctrl+E | requirements.md 出力 |
| ? （Shift+/） | ショートカット参照オーバーレイ |

- 編集中は Enter=確定、Esc=キャンセル。ナビ中と編集中でモードを分け、入力の取り合いを防ぐ。
- 実装は純粋なリデューサ（キー＋現在状態→次状態）に寄せ、テスト容易性を確保する。

## 7. ショートカット参照ページ

- **単一の正:** keymap を `{ keys, action, group, mode }` の配列として1箇所に定義。
  キーボードハンドラとチートシートの両方をこの定義から生成し、両者が絶対にズレないようにする。
- **表示:** `?`（Shift+/）でオーバーレイ（モーダル）を開く。グループ別に一覧、Esc で閉じる。
- `src/features/shortcuts/` に実装。keymap は `src/features/mindmap` と共有。

## 8. AI操作（claude -p 連携）

`/api/ai` が Claude CLI を headless 起動（`claude -p <prompt> --output-format json`）。
既存の Claude Code 認証を利用し別APIキー不要。モデルには JSON のみ返すよう指示し、
zod で検証、失敗時は1回リトライ。`AiClient` インターフェースで抽象化しテストで差し替える。

| 操作 | 入力 | 出力（適用前にレビュー） |
|---|---|---|
| 次に決める内容を提案 | 対象ノード＋文脈（先祖/兄弟/既存子） | 子ノード候補リスト（`origin:'ai'` で仮挿入） |
| 漏れ確認 | ツリー全体＋標準チェックリスト | 不足トピック＋あるべき親 |
| 統合 | 複数選択ノード（＋部分木） | 統合後の1ノード（子も重複排除） |
| 分割 | 1ノード | 論点ごとに分割した複数ノード |
| 修正 | ノード＋指示文 | 書き換え後テキスト（必要なら小構造） |

- 各操作にプロンプトビルダー（対象部分木の文脈＋標準チェックリスト＋操作指示）と出力スキーマ。
- すべて**適用前にステージング表示 → Cmd+Enter で承認 / Esc・Undo で却下**。勝手に確定しない。
- すべての AI 変更は Undo 履歴に載せる。

## 9. 初期ノードテンプレート

`templates/requirements-seed.json`（編集可）。新規作成時にルート配下へ展開する
「抜け漏れ防止チェックリスト」。/kickoff の Q1–Q14 ＋ ユーザー要望の項目を統合:

- 基本情報（目的 / 背景）
- スコープ（含む / 含まない）
- 主要ユーザー・関係者（誰が / 何人 / 役割）
- 成功条件・KPI
- ドメイン種別（internal-tool / saas / btoc）
- 機能要件（Phase 1 候補）
- 非機能要件（性能 / 可用性 / セキュリティ / 拡張性 / 保守性）
- インフラ・環境（クラウド / オンプレ・環境構成 local/dev/stg/prod）
- 使用規模（想定ユーザー数 / データ量 / トラフィック / ピーク）
- データ・エンティティ・不変条件
- 認可・権限モデル（simple / rbac / abac）
- マルチテナント要件（none / row_level / schema / database）
- 外部連携（外部API / 既存システム連携）
- 制約・前提（予算 / 期限 / 技術制約 / 法令・コンプラ）
- リスク・懸念

## 10. requirements.md 出力仕様

ツリー→Markdown 変換。見出しを固定し、/kickoff が機械的に対応先へマップできるようにする。

| requirements.md セクション | /kickoff の埋め先 |
|---|---|
| 目的 / スコープ / ユーザー / 成功条件 | `docs/project/overview.md` |
| プロファイル（domain / multi_tenant / authz / rendering / seo） | `docs/project/profile.md` |
| エンティティ / 不変条件 | `docs/project/entities.md` |
| 機能要件（Phase 1 候補） | `ROADMAP.md` Phase 1 |
| 非機能 / インフラ / 規模 / 外部連携 / 制約 / リスク | 新規 `docs/project/requirements.md`（overview からリンク） |

## 11. /kickoff 連携（base~ テンプレ拡張）

`.claude/commands/kickoff.md` の冒頭に次のステップを追加する:

> repo 直下に `requirements.md` があれば読み込み、Q1–Q14 を事前記入した「確認モード」で
> 進める（白紙で聞き直さない）。requirements.md に無い項目のみ通常どおり質問する。
> /kickoff の対象外セクション（非機能 / インフラ / 規模 / 外部連携 / 制約 / リスク）は
> `docs/project/requirements.md` に転記し、overview.md からリンクする。

- この変更は**実プロジェクトがコピーする base~ 原本（デスクトップ `base-of-new-project`）にも
  反映が必要**。実装時にユーザーへ確認してから原本へ反映する。
- 本リポジトリのコピーにも同じ拡張を入れる。

## 12. エラー処理・エッジケース

- claude 未インストール / 未認証 → `/api/ai` が明示エラーを返す。UI はトースト表示。
  **編集自体は継続可能**（AIはあくまで補助）。
- AI応答が不正JSON → 1回リトライ → だめなら中断（ツリーは無変更）。
- 自動保存はデバウンス。作業JSON がクラッシュ復旧の正。
- AI実行中は対象ノードをロックし、多重適用を防ぐ。
- requirements.md 出力先が未指定/不正パス → エラー表示し既定パスを案内。

## 13. テスト戦略（base~ testing.md 準拠・TDD）

- **Unit(Vitest):** ツリー操作リデューサ（追加/削除/移動/付け替え/並べ替え）／md変換・テンプレ読込／
  zod パーサ／キーマップ→ハンドラ対応。
- **Component(Testing Library):** キーイベント→ツリー変化の検証、`?` でショートカット表示。
- **E2E(Playwright):** キーボードでマップ構築 → `/api/ai` をモック → 出力 → requirements.md 内容検証。
- `AiClient` を注入/フェイク化（外部APIはクライアント差し替え）。claude CLI 不在も正常系として扱う。
- 副作用（時刻・ファイルIO・claude）は境界で分離。

## 14. 実装フェーズ（ビルド順）

- **Phase A — エディタ中核:** ノードCRUD・キーボードナビ・dagre自動レイアウト・
  保存/読込・ショートカット参照ページ・初期テンプレ読込。
- **Phase B — 出力と橋渡し:** requirements.md 出力 ＋ /kickoff 拡張（本コピー＆原本）。
- **Phase C — AI操作:** 提案 / 漏れ確認 / 統合 / 分割 / 修正（claude -p 連携）。

各フェーズ末で `just lint` / テストを緑にしてから次へ進む。
