# プロジェクト起動テンプレート 設計書

- 日付: 2026-07-09
- ステータス: 設計承認済み（実装計画へ移行予定）
- ベース資料: `development.md`（汎用AI駆動開発のディレクトリ構成）

## 1. 目的

新規プロジェクトを立ち上げる際、開発〜保守運用まで抜け漏れが出ないよう、
最初にルートへ配置する「土台（ボイラープレート）」一式を用意する。

- `CLAUDE.md` に全部を書かず、**必要なタイミングで必要な規約だけを読み込む**構成にする。
- UIワイヤーフレーム・ER図・シーケンス図など設計図も **すべて Claude Code 上で管理**できるようにする。

## 2. 前提・決定事項

| 論点 | 決定 |
|---|---|
| テンプレの性格 | **よく使うスタックで決め打ち**（プレースホルダではなく具体規約を書き込む） |
| スタック | Frontend: **Next.js (TypeScript)** / Backend: **Django REST Framework (uv)**、API分離構成 |
| 設計図の管理 | **ハイブリッド**：UIワイヤーフレームは Claude Design（HTML）、ER図・シーケンス図は Mermaid（テキスト） |
| just-in-time ローディング | **ルーティング表方式**：薄い CLAUDE.md に「作業内容 → 読むべきファイル」の対応表を置く |
| 型の同期 | **スキーマ駆動開発**：DRF(`drf-spectacular`) が OpenAPI を出力 → フロントは `openapi-typescript` で TS 型を自動生成（手動で型を合わせない） |
| リポジトリ構成 | **モノレポ**（`frontend/` + `backend/` 同居）。ルートは独立させ、共通操作は **`justfile`**（タスクランナー）に集約。ルート直下に `package.json`/`pyproject.toml` は置かない |
| CI 最適化 | **単一ワークフロー内の `dorny/paths-filter` で差分分岐**（フロントだけの変更で重いバックエンドテストを走らせない）。ただし `backend/**`・`openapi/**` 変更時は**フロント型チェックも必ず起動**（スキーマ駆動と矛盾させない） |
| ドメイン固有の規約 | **決め打ちせず「プロジェクトプロファイル」で案件ごとに選択**（マルチテナント有無・認可モデル・SSR/CSR比率など）。スタックは固定、ドメイン軸は可変 |
| タスク管理 | **3層**（ROADMAP=フェーズ地図 / GitHub Projects v2=Issue作業ボード / CURRENT_TASK=AIの現在1タスク）。**既存 org ボードを登録して使う**（ROADMAP の「プロジェクトボード」節）。`/todo` が Issue→ボード追加→Status→クローズを担う。ADR 0003 参照 |
| Issue 階層 | **3階層**: Phase 親Issue（`phase`）→ タスク sub-issue（`task`）→ 実行 sub-issue（`todo`）。GitHub sub-issues でリンクし親に進捗バーを表示。ボードには Phase+タスクのみ。CURRENT_TASK はタスク単位・実装ステップ＝実行 sub-issue（1対1）・ブランチ/PRはタスク単位。初期作成は `/kickoff`、着手時分解は `/todo`。ADR 0005 参照 |
| 開始シーケンス | **`/kickoff` → `/bootstrap` → `/login-slice` を全プロジェクト共通の Phase 0 として固定**（ADR 0004）。bootstrap=土台生成（カスタムUser を初回 migrate 前に・rewrites プロキシ・.env/lefthook 自動化）、login-slice=認証の一本串（品質ゲート・seed ユーザー込み） |
| ローカルログ | `just dev` が標準出力を tee してルート **`Logs/`** に書き出す（`backend.log`・`frontend.log`・gitignore）。アプリにファイルハンドラは持たせず本番は標準出力のみ。`just trace <trace_id>` で串刺し検索 |
| スキーマ成果物 | `openapi/schema.yaml` を**ルートに配置**（契約はどちらの所有物でもない）。生成TS型は**コミットする**（CIで drift 検知）。ビルド時生成方式はフロントビルドがバックエンド成果物に依存するため不採用 |
| pre-commit hooks | **lefthook**（単一バイナリ・言語非依存）。husky はルート `package.json` が必要になり「ルートを言語非依存に保つ」決定と矛盾するため不採用 |
| CURRENT_TASK.md | **gitignore 対象**とし、雛形 `CURRENT_TASK.md.example` をコミット（単一ファイルのAI自動更新はコンフリクト源・並行作業と非相性のため） |
| 相関ID | **W3C Trace Context（`traceparent`）形式**を採用（将来の OpenTelemetry 移行に無改修で対応） |

## 3. ディレクトリ構造

```text
base-of-new-project/                 # → 新規プロジェクトのルートに配置
├── README.md                        # 人間・GitHub向けの入口（初見者のガイド）
├── CLAUDE.md                        # 憲法（薄い）: 概要 + ルーティング表 + AI行動規範 + 共通コマンド
├── ROADMAP.md                       # マイルストーン（人間が管理）
├── CURRENT_TASK.md.example          # 作業机の雛形（実体 CURRENT_TASK.md は gitignore）
├── justfile                         # ルート共通コマンド（frontend/backend同時起動・型同期など）
├── lefthook.yml                     # コミット前の品質ゲート（単一バイナリ・言語非依存）
├── openapi/
│   └── schema.yaml                  # ★APIの唯一の正（DRFが出力・フロントが型生成に使用）
│
├── .claude/
│   ├── commands/                    # 定型作業の手順（slash command）
│   │   ├── todo.md                  #   GTDタスク管理（GitHub Issues連携）
│   │   ├── new-api.md               #   新規API追加の定型手順（スキーマ駆動パイプライン）
│   │   ├── new-page.md              #   新規フロント画面追加の定型手順
│   │   ├── sync-schema.md           #   OpenAPIスキーマ→TS型の自動生成手順
│   │   └── diagram.md               #   ER図/シーケンス図/ワイヤー生成の定型手順
│   └── settings.json                # 権限・フック設定（ルーティング表遵守の機械的補強）
│
├── .github/
│   ├── workflows/
│   │   ├── ci.yml                   # 単一ワークフロー内で dorny/paths-filter 分岐
│   │   └── deploy.yml               # 環境別デプロイ
│   ├── dependabot.yml               # 依存脆弱性の自動更新
│   ├── PULL_REQUEST_TEMPLATE.md
│   └── ISSUE_TEMPLATE/              # /todo のGitHub Issues連携に対応
│
├── docs/
│   ├── project/                     # 【人間が最初に書く】プロジェクト固有情報
│   │   ├── overview.md              #   目的・スコープ（RDD相当）
│   │   ├── profile.md               #   ★プロジェクトプロファイル（ドメイン軸の選択）
│   │   ├── entities.md              #   ドメインモデル・用語集
│   │   └── adr/                     #   意思決定記録（0001-xxxx.md）
│   │
│   ├── rules/                       # ★ルーティング表が指す局所ルール群（just-in-time）
│   │   ├── architecture.md
│   │   ├── frontend.md
│   │   ├── backend.md
│   │   ├── database.md
│   │   ├── security.md              #   共通規約（選択式ブロックは security/ 配下）
│   │   ├── security/                #   ［選択式］rbac.md / abac.md / tenancy-row.md 等
│   │   ├── observability.md         #   ログ + エラー切り分け（相関ID）を一体で
│   │   ├── cicd.md
│   │   ├── infra.md
│   │   ├── testing.md
│   │   └── git-workflow.md
│   │
│   ├── diagrams/                    # テキスト管理（Mermaid・git差分が見える）
│   │   ├── er.md                    #   ER図
│   │   └── sequences/               #   シーケンス図（機能ごと）
│   └── design/                      # ビジュアル管理（Claude Design）
│       └── wireframes/              #   UIワイヤーフレーム（HTMLアーティファクト）
│
├── frontend/                        # Next.js（初期はスタブ、Phase1で生成）
└── backend/                         # Django REST + uv（初期はスタブ）
```

### 役割分離
- `docs/project/` … **人間が最初に埋める**プロジェクト固有情報。
- `docs/rules/` … **テンプレとして雛形が入っている**規約（just-in-time で読む）。
- ルールはコード同居ではなく `docs/rules/` に**集約**（ルーティング表が綺麗で参照が安定するため）。

### プロジェクトプロファイル（ドメイン軸の可変化）
スタック（Next.js + DRF）は固定するが、ドメインによって変わる方針は決め打ちせず、
案件開始時に `docs/project/profile.md` で選択する。ルーティング表の「全作業共通」に含め、
Claude は常にこのプロファイルを読んでから該当ルールを適用する。

`profile.md` は散文ではなく **YAMLフロントマターで機械可読に宣言**する
（Claude の解釈が確実になり、CI・コマンド側でも分岐に使える）：

```yaml
---
domain: internal-tool        # internal-tool | saas | btoc
multi_tenant: none           # none | row_level | schema | database
authz: rbac                  # simple | rbac | abac
rendering: csr               # csr | ssr | ssg_isr
seo: false
---
```

宣言する主な軸：

| 軸 | 選択肢の例 | 影響する rules |
|---|---|---|
| ドメイン種別 | 社内ツール / SaaS / BtoC | 全体 |
| マルチテナント | なし / 行レベル分離 / スキーマ分離 / DB分離 | `database.md`・`security.md` |
| 認可モデル | ロールベース(RBAC) / 属性ベース(ABAC) / 単純ログインのみ | `security.md`・`backend.md` |
| レンダリング比率 | CSR中心 / SSR中心 / SSG+ISR | `frontend.md` |
| SEO/OGP 要件 | 不要 / 必須 | `frontend.md` |

ドメイン感応度の高い規約は、1ファイルに全選択肢を併記すると行数目安（50〜120行）を超えるため、
**選択肢ごとにサブファイルへ分割**し（例: `docs/rules/security/rbac.md`・`tenancy-row.md`）、
親ファイル（`security.md` 等）には共通規約と「プロファイルの宣言に応じてどのサブファイルを読むか」の
対応表のみを置く。just-in-time の思想をルール内部にも貫く。

## 4. ルーティング機構（CLAUDE.md の中身イメージ）

CLAUDE.md 本体は薄く保ち、頭脳部分は「作業内容 → 読むべきファイル」の対応表にする。
Claude は作業着手前にこの表を見て、該当する `docs/rules/*.md` を**そのとき初めて**読み込む。

| 作業内容 | 着手前に必ず読むファイル |
|---|---|
| フロント実装 | `docs/rules/frontend.md` |
| API/バックエンド実装 | `docs/rules/backend.md` + `docs/rules/database.md` |
| ログ/エラー調査 | `docs/rules/observability.md` |
| セキュリティ関連 | `docs/rules/security.md` |
| CI/CD・デプロイ | `docs/rules/cicd.md` + `docs/rules/infra.md` |
| API追加（型同期含む） | `.claude/commands/new-api.md` + `.claude/commands/sync-schema.md` |
| 図の作成・更新 | `.claude/commands/diagram.md` |
| （全作業共通） | `docs/project/overview.md`・`profile.md`・`entities.md` |

## 5. 各 `docs/rules/*.md` の中身

各ファイルは「絶対に譲れない規約」を凝縮（1ファイル目安 50〜120行）。

- **architecture.md** — 構成図（Next.js ⇄ Django REST・DB・外部）／環境（local/dev/staging/prod）／技術選定理由（ADRリンク）／**スキーマ駆動開発の決定事項**（OpenAPI を Single Source of Truth とし、型はフロント・バック間で自動同期する）。
- **frontend.md** — App Router 前提のディレクトリ規約／状態管理／スタイリング（Tailwind 想定）／型必須・`any`禁止／ESLint+Prettier／テスト（Vitest + Playwright）／API呼び出しは共通クライアント経由・**`traceparent` ヘッダ付与**／**API型は `sync-schema` で生成した型のみ使用（手書き禁止）**／**Claude Design の静的HTML/Tailwind を Next.js コンポーネントへ落とす分割基準**（1ファイル150行以内・再利用パーツは `components/ui/` へ即共通化・page/feature/ui の階層）／**［案件により選択］レンダリング戦略**（CSR/SSR/SSG+ISR）・SEO/OGP 要件ごとの規約。
- **backend.md** — レイヤー設計（View は薄く、**ビジネスロジックは Service 層**）／型ヒント必須・`print`禁止／API規約（`/api/v1/` バージョニング・**共通レスポンス/エラーJSON形式**）／DRF Serializer でバリデーション／例外は共通ハンドラで JSON に丸める／**`drf-spectacular` で OpenAPI スキーマを出力（API変更時は必ず再出力）**。
- **database.md** — 『達人に学ぶDB設計』原則準拠／**安易なNULL許容禁止**・命名規約／マイグレーション運用（レビュー必須・不可逆migration注意）／バックアップ・シード方針／**［案件により選択］マルチテナント方式**（なし/行レベル/スキーマ/DB分離）ごとの設計規約。
- **security.md** — 認証・認可方式／**シークレットは`.env`+Secrets Manager、コミット禁止**／依存脆弱性（Dependabot/Renovate + `pip-audit`/`npm audit`）／入力検証・SQLi/XSS/CSRF/CORS/CSP／個人情報取り扱い／監査ログ対象／**［案件により選択］認可モデル・テナント分離**は `security/` 配下のサブファイル（`rbac.md`・`abac.md`・`tenancy-*.md`）に分割し、プロファイルが指す。
- **observability.md** — 構造化JSONログ・ログレベル運用・**相関ID**・ヘルスチェック・エラー分類・Sentry（§7で詳述）。
- **cicd.md** — パイプライン（lint→type→test→security→build→deploy）／**差分検知は単一ワークフロー内の `dorny/paths-filter` 分岐**（GitHub Actions ネイティブの `paths` トリガーは required checks と併用すると「スキップされたチェックがマージをブロックする」既知の落とし穴があるため。スキップ時は no-op success で通す）／**トリガー規則：`frontend/**` →フロントジョブ、`backend/**` または `openapi/**` →バックジョブ＋フロント型チェック**（スキーマ経由でバックエンド変更がフロントの型を壊すため。§7.5と整合）／ブランチ戦略／PRルール・品質ゲート／lefthook（pre-commit）との役割分担。
- **infra.md** — ホスティング・IaC(Terraform)／Docker／環境変数管理／DNS/TLS。
- **testing.md** — テストピラミッド／カバレッジ目標／副作用の分離／テストデータ管理。
- **git-workflow.md** — ブランチ命名・コミット規約（Conventional Commits）／PRテンプレ／`/todo` GTD 連携。

## 6. ルート直下ファイル

- **README.md** — 人間・GitHub 向けの入口。プロジェクト概要とセットアップ手順、CLAUDE.md との役割分担を明記（初見の人間が迷わないため）。
- **CLAUDE.md** — 概要 + §4 ルーティング表 + 共通コマンドリファレンス + **AI行動規範**（薄く保つ）。
  - AI行動規範（冒頭に明記）：
    1. タスク着手時、まず `CURRENT_TASK.md` を読み（**無ければ `CURRENT_TASK.md.example` からコピーして作成**）、対象 Issue の完了条件と実装ステップを**転記・更新**してからコードを書き始める。
    2. ステップ完了ごとに `CURRENT_TASK.md` のチェックを `[x]` に更新する（自律的に進捗を見失わないため）。
    3. 作業着手前に §4 ルーティング表を参照し、該当する `docs/rules/*.md` を読む。
  - 行動規範は指示だけだと長いセッションで飛ばされがちなので、**`.claude/settings.json` の hooks で機械的に補強**する（セッション開始時にルーティング表のリマインド、コミット前に CURRENT_TASK.md の更新チェック）。
- **ROADMAP.md** — Phase 単位のマイルストーン（人間が管理）。
- **CURRENT_TASK.md** — 着手中1タスクの完了条件と実装ステップ（**AIが自動更新**、使い捨て）。**gitignore 対象**とし、雛形 `CURRENT_TASK.md.example` をコミットする（単一ファイルの自動更新はコミット対象だと常時コンフリクト源になり、複数セッション・git worktree での並行作業と相性が悪いため）。
- **justfile** — ルート共通コマンド（`just dev`=前後同時起動、`just sync-schema`=型同期、`just test` など）。ルートに `package.json`/`pyproject.toml` は置かず、各サブディレクトリに閉じる。
- **lefthook.yml** — pre-commit 品質ゲート。husky ではなく lefthook を採用（husky はルート `package.json` が必要で、上記のルート言語非依存の決定と矛盾するため）。
- **常時読むファイルの行数バジェット** — 「全作業共通」で読む `overview.md`・`profile.md`・`entities.md` は薄さの思想と緊張するため、**各30行以内**を目安とする（超える詳細は別ファイルに逃がしてリンク）。

## 7. ログ × エラー切り分け戦略（observability.md の核心）

「6.ログ」と「7.エラー切り分け（コード起因 vs インフラ起因）」は、**相関ID を1本通す**ことで一体解決する。

```mermaid
sequenceDiagram
    participant U as Browser (Next.js)
    participant FE as Next.js Server
    participant BE as Django REST
    participant DB as DB / 外部

    U->>FE: リクエスト
    Note over FE: traceparent を検証または生成<br>（クライアント値は信頼しない）
    FE->>BE: traceparent を伝播
    BE->>DB: クエリ（同IDをログに記録）
    Note over FE,BE: 全ログに trace_id を含む構造化JSON
    BE-->>FE: エラー時 共通JSON{code, trace_id}
    FE-->>U: trace_id を画面/レスポンスに表示
```

### 設計原則
- **相関IDは W3C Trace Context（`traceparent`）形式**を採用（独自ヘッダより、将来 OpenTelemetry に載せるとき無改修で済む）。FE→BE→DB まで伝播し、全ログの JSON に必ず含める → 1エラーの全経路を追える。
- **クライアント生成のIDは信頼しない**（偽装・重複可能）。クライアント値は受け取ってもよいが、**Next.js サーバ側で必ず検証または再生成**する。
- **エラーを3値で分類**：
  - *アプリ起因* `application`（4xx / ビジネス例外 / バリデーション）→ コードの問題。
  - *インフラ起因* `infrastructure`（5xx / タイムアウト / DB接続断 / OOM）→ 環境の問題。
  - *依存先起因* `external`（外部API障害など、アプリでもインフラでもない）→ 依存先の問題。
  - 共通エラーJSONに `error_type: "application" | "infrastructure" | "external"` を持たせ、機械的に切り分け。
- **ヘルスチェック**：`/healthz`(liveness)・`/readyz`(readiness) を用意 → 障害時に「アプリは生きているか」を即判定。
- **Sentry 等**でスタックトレース、**構造化ログ**でインフラ指標、を分離して見る。
- ログレベル運用：`ERROR`=要対応・`WARN`=劣化・`INFO`=業務イベント、を明文化。
- `.claude/commands/` に「エラー調査時はまず trace_id で全ログを串刺し」という手順を入れる。

## 7.5 スキーマ駆動開発パイプライン（`.claude/commands/new-api.md` / `sync-schema.md`）

AI 開発最大の事故源である「フロント↔バックの型不一致」を、OpenAPI を唯一の正としてビルドで潰す。

新規/変更 API の厳格な手順（`new-api.md` に組み込む）：

1. **DRF で実装**（Serializer / View / URL）。
2. **スキーマ出力**：`drf-spectacular` で OpenAPI(`openapi/schema.yaml`) を再生成。
3. **フロント型生成**：`openapi-typescript` で TS 型を自動生成（`just sync-schema`）。
4. **フロント実装**：生成された型のみを使用（型の手書き禁止）。

### 成果物の配置とコミット方針
- **`openapi/schema.yaml` はルート直下**に置く（契約はフロント・バックどちらの所有物でもないため。モノレポの中立地点）。
- **スキーマも生成TS型もコミットする**方式を採用。CI は「再生成して diff が出たら失敗」でドリフトを検知する。
  - ビルド時生成方式（ドリフト自体が起きない）は、フロントのビルドがバックエンド成果物に依存し、
    CI の差分分岐とも衝突するため不採用。
- `sync-schema.md` は手順2〜3を単独で回すためのコマンド。

## 8. 図の運用フロー（`.claude/commands/diagram.md`）

| 対象 | ツール | 保存先 | 形式 | コマンド |
|---|---|---|---|---|
| UI（コンポーネント/画面） | **Claude Design**（claude.ai/design） | `docs/design/` | HTML（@dsCard付・同期） | `/design` |
| ER図 | **Mermaid** | `docs/diagrams/er.md` | テキスト（git差分） | `/diagram` |
| シーケンス図 | **Mermaid** | `docs/diagrams/sequences/` | テキスト（git差分） | `/diagram` |
| アーキテクチャ図 | **Mermaid** | `docs/rules/architecture.md` 内 | テキスト | `/diagram` |

### UI = 本物の Claude Design 連携（決定）
- `docs/design/` を claude.ai/design のデザインシステム・プロジェクトの**ローカルソース（正）**とし、
  **`/design-sync` スキル + `DesignSync` ツール**で1コンポーネントずつ同期する（一括置換しない）。
- 構成: `components/<name>/index.html`（再利用部品）・`wireframes/<画面名>.html`（画面）。
  各 preview HTML の先頭行に `<!-- @dsCard group="..." -->` を付け、claude.ai/design のギャラリーがカード化する。
- projectId は `docs/design/README.md` に記録。claude.ai ログイン（`/design-login`）が前提。
- 実装は `/new-page` + `docs/rules/frontend.md` の分割基準（150行 / 3層・`components/<name>`↔`src/components/ui/` を1対1）。
- `/diagram` は Mermaid のテキスト図（ER/シーケンス/アーキテクチャ）専用に分離。

### 運用上の補足
- **画面ワイヤー（HTML）は git diff が読めない**ため、`just wireframe <name>` / `just component <name>` の
  プレビューと、更新時のスクリーンショット併置を規約化する。
- **ER図はエンティティ数が増えると単一 Mermaid が破綻**するため、最初から
  「1図あたり最大10エンティティ程度・ドメイン単位で `er-<domain>.md` に分割」という分割基準を diagram.md に定める。

## 9. スコープ外（YAGNI）

- 実際のアプリコード（frontend/backend 中身）の生成は本テンプレのスコープ外。テンプレ配置後、ROADMAP Phase 1 で行う。
- 特定クラウドベンダー固有の詳細設定は infra.md 内でプレースホルダとして残す（決め打ちしすぎない）。

## 10. 成果物一覧（実装計画で作るもの）

- ルート: `README.md` / `CLAUDE.md`（AI行動規範入り） / `ROADMAP.md` / `CURRENT_TASK.md.example` / `justfile` / `lefthook.yml` / `.gitignore`（`CURRENT_TASK.md` を含む） / `openapi/`（`schema.yaml` プレースホルダ）
- `.claude/commands/`: `todo.md` / `new-api.md` / `new-page.md` / `sync-schema.md` / `diagram.md` / `design.md` / `kickoff.md` / `bootstrap.md` / `login-slice.md`
- `.claude/settings.json`（hooks によるルーティング表・CURRENT_TASK 遵守の機械的補強を含む）
- `.github/`: `workflows/ci.yml`（dorny/paths-filter 分岐） / `workflows/deploy.yml` / `dependabot.yml` / `PULL_REQUEST_TEMPLATE.md` / `ISSUE_TEMPLATE/`
- `docs/project/`: `overview.md` / `profile.md`（YAMLフロントマター雛形） / `entities.md` / `adr/`（`0001-record-architecture-decisions.md`・`0002-template-distribution.md`＝テンプレ更新配布方針・`0003-github-projects-task-board.md`＝タスク管理の3層とボード登録方式・`0004-standard-start-sequence.md`＝開始シーケンスの固定・`0005-issue-hierarchy.md`＝Issueの3階層管理）
- `docs/rules/`: 上記10ファイル + `security/` 配下の選択式サブファイル（`rbac.md`・`abac.md`・`tenancy-*.md` 等の雛形）
- `frontend/`・`backend/`: 各 `.env.example`
- `docs/diagrams/`: `er.md`（分割基準記載） / `sequences/`（雛形）
- `docs/design/wireframes/`（雛形）
