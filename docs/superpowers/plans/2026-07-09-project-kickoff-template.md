# プロジェクト起動テンプレート 実装計画

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 新規プロジェクト立ち上げ時にルートへ配置する土台一式（薄いCLAUDE.md＋JITルーティング表、rules群、スキーマ駆動パイプライン、CI/CD、図の管理）を生成する。

**Architecture:** アプリコードは作らず、ドキュメント・設定ファイルのテンプレート群のみを配置する。CLAUDE.md は薄く保ち「作業内容→読むファイル」のルーティング表で `docs/rules/*.md` を just-in-time 読み込みさせる。スタックは Next.js + Django REST (uv) 決め打ち、ドメイン軸は `docs/project/profile.md` で可変。

**Tech Stack:** Markdown / justfile / lefthook / GitHub Actions (dorny/paths-filter) / Mermaid / OpenAPI (drf-spectacular + openapi-typescript 前提)

## Global Constraints

- すべてのドキュメントは日本語で書く。
- `docs/rules/*.md` は各 50〜120 行に収める。
- 常時読むファイル（`docs/project/overview.md`・`profile.md`・`entities.md`）は**各30行以内**。
- 相関IDは **W3C Trace Context（`traceparent`）** 表記で統一。`X-Request-ID` は使わない。
- エラー分類は3値：`error_type: "application" | "infrastructure" | "external"`。
- pre-commit は **lefthook**。husky・ルート直下の `package.json`/`pyproject.toml` は禁止。
- `CURRENT_TASK.md` は gitignore 対象。雛形は `CURRENT_TASK.md.example`。
- OpenAPI スキーマは **ルート `openapi/schema.yaml`**。生成TS型はコミットし CI で drift 検知。
- CI は単一ワークフロー内 `dorny/paths-filter` 分岐。`backend/**`・`openapi/**` 変更時はフロント型チェックも起動。required check は集約ジョブ `ci-ok` のみ。
- git 操作の注意: 現状 git ルートは `/Users/y.kawata/Desktop`。コミットは `cd /Users/y.kawata/Desktop && git add <paths> && git commit -- <paths>` の形でパスを限定する。
- 設計書: `docs/superpowers/specs/2026-07-09-project-kickoff-template-design.md`（要件の一次情報）。

---

### Task 1: ルート基本ファイル（.gitignore / README / CLAUDE.md / ROADMAP / CURRENT_TASK.md.example）

**Files:**
- Create: `.gitignore`
- Create: `README.md`
- Create: `CLAUDE.md`
- Create: `ROADMAP.md`
- Create: `CURRENT_TASK.md.example`

**Interfaces:**
- Produces: CLAUDE.md のルーティング表が指すパス群（`docs/rules/*.md`、`.claude/commands/*.md`、`docs/project/*.md`）と just レシピ名（`dev`/`test`/`lint`/`sync-schema`/`wireframe`）。後続タスクはこの名前と一致させること。

- [ ] **Step 1: `.gitignore` を作成**

```gitignore
# AI作業机（使い捨て・コンフリクト防止のためコミットしない）
CURRENT_TASK.md

# 環境変数
.env
.env.local
.env.*.local

# Node
node_modules/
.next/
frontend/coverage/

# Python
__pycache__/
.venv/
*.pyc
.pytest_cache/
.ruff_cache/

# OS / エディタ
.DS_Store
```

- [ ] **Step 2: `README.md` を作成（人間・GitHub向けの入口）**

```markdown
# [プロジェクト名]

[プロジェクトの1〜2行説明]

## このリポジトリの読み方

| 読者 | 入口 |
|---|---|
| 人間（初見） | この README → `docs/project/overview.md` → `ROADMAP.md` |
| AI（Claude Code） | `CLAUDE.md`（ルーティング表に従って必要なルールだけを読む） |

## セットアップ

1. 必要ツール: [just](https://github.com/casey/just) / [lefthook](https://github.com/evilmartians/lefthook) / uv / Node.js
2. `lefthook install` で pre-commit フックを有効化
3. `frontend/.env.example`・`backend/.env.example` をコピーして `.env` を作成
4. `just dev` で frontend / backend を同時起動

## よく使うコマンド

- `just dev` — 開発サーバー同時起動
- `just test` — 全テスト
- `just sync-schema` — OpenAPI スキーマから TS 型を再生成
- `just wireframe <name>` — ワイヤーフレームをブラウザで開く

## ドキュメント構成

- `docs/project/` — プロジェクト固有情報（人間が最初に埋める）
- `docs/rules/` — 領域別開発規約（AIが作業前に読む）
- `docs/diagrams/` — ER図・シーケンス図（Mermaid）
- `docs/design/wireframes/` — UIワイヤーフレーム（Claude Design / HTML）
```

- [ ] **Step 3: `CLAUDE.md` を作成（薄い憲法）**

```markdown
# プロジェクト概要

[1〜2行で記述。詳細は docs/project/overview.md を参照]

# AI行動規範（必須・毎タスク）

1. タスク着手時、まず `CURRENT_TASK.md` を読む（無ければ `CURRENT_TASK.md.example` からコピーして作成）。対象 Issue の完了条件と実装ステップを転記・更新してからコードを書き始めること。
2. ステップ完了ごとに `CURRENT_TASK.md` のチェックを `[x]` に更新すること。
3. 作業着手前に下のルーティング表を参照し、該当ルールを必ず読むこと。

# ルーティング表（作業内容 → 着手前に読むファイル）

| 作業内容 | 読むファイル |
|---|---|
| フロント実装 | `docs/rules/frontend.md` |
| API/バックエンド実装 | `docs/rules/backend.md` + `docs/rules/database.md` |
| API追加・変更（型同期含む） | `.claude/commands/new-api.md` |
| ログ/エラー調査 | `docs/rules/observability.md` |
| セキュリティ関連 | `docs/rules/security.md` |
| CI/CD・デプロイ | `docs/rules/cicd.md` + `docs/rules/infra.md` |
| テスト方針 | `docs/rules/testing.md` |
| Git運用・PR作成 | `docs/rules/git-workflow.md` |
| 図の作成・更新 | `.claude/commands/diagram.md` |
| （全作業共通） | `docs/project/overview.md`・`profile.md`・`entities.md` |

# コマンドリファレンス

- 開発サーバー起動: `just dev`
- テスト実行: `just test`
- Lint/Format: `just lint`
- API型同期: `just sync-schema`
- ワイヤーフレーム表示: `just wireframe <name>`

# 開発の進め方

- 全体マイルストーンは `ROADMAP.md` を参照。
- 日々のタスクは `/todo` で GitHub Issues による GTD 管理。
```

- [ ] **Step 4: `ROADMAP.md` を作成**

```markdown
# 開発ロードマップ & マイルストーン

> 人間が管理するファイル。AIは「現在地」の把握に使う。

## Phase 1: [フェーズ名]（Current）

- [ ] [タスクA（例: 認証基盤の構築）]
- [ ] [タスクB]

## Phase 2: [フェーズ名]

- [ ] [タスクC]
- [ ] [タスクD]
```

- [ ] **Step 5: `CURRENT_TASK.md.example` を作成**

```markdown
# 現在のターゲット: Issue #[番号] [タスク名]

> このファイルを `CURRENT_TASK.md` にコピーして使う（gitignore 対象・使い捨て）。
> AIはステップ完了ごとにチェックを `[x]` に更新すること。

## 完了条件 (Definition of Done)

- [ ] [例: 〇〇のAPIが正常にデータを返すこと]
- [ ] [例: 単体テストがすべてパスすること]

## 実装ステップ

- [ ] Step 1: [例: モデルの作成とマイグレーション]
- [ ] Step 2: [例: ロジックの実装]
- [ ] Step 3: [例: テストコードの作成と実行]
```

- [ ] **Step 6: 検証**

Run: `cd /Users/y.kawata/Desktop/base-of-new-project && ls .gitignore README.md CLAUDE.md ROADMAP.md CURRENT_TASK.md.example && grep -c "docs/rules" CLAUDE.md`
Expected: 5ファイルが列挙され、grep が 7（ルーティング表で docs/rules を含む行数）

- [ ] **Step 7: コミット**

```bash
cd /Users/y.kawata/Desktop && git add base-of-new-project/.gitignore base-of-new-project/README.md base-of-new-project/CLAUDE.md base-of-new-project/ROADMAP.md base-of-new-project/CURRENT_TASK.md.example && git commit -m "feat: ルート基本ファイル（CLAUDE.md憲法・ルーティング表）を追加" -- base-of-new-project
```

---

### Task 2: justfile / lefthook.yml / openapi プレースホルダ

**Files:**
- Create: `justfile`
- Create: `lefthook.yml`
- Create: `openapi/schema.yaml`

**Interfaces:**
- Consumes: Task 1 の CLAUDE.md が参照するレシピ名（`dev`/`test`/`lint`/`sync-schema`/`wireframe`）。
- Produces: `just sync-schema`（Task 7 の sync-schema.md・Task 8 の ci.yml が同じコマンド列を使う）。スキーマパス `openapi/schema.yaml`、生成型パス `frontend/src/types/api/schema.d.ts`。

- [ ] **Step 1: `justfile` を作成**

```just
# ルート共通コマンド。言語別の依存はルートに置かず frontend/ backend/ に閉じる。

default:
    @just --list

# frontend / backend を同時起動
dev:
    #!/usr/bin/env bash
    set -euo pipefail
    trap 'kill 0' EXIT
    (cd backend && uv run python manage.py runserver) &
    (cd frontend && npm run dev) &
    wait

# OpenAPI スキーマ再生成 → TS 型生成（スキーマ駆動の核）
sync-schema:
    cd backend && uv run python manage.py spectacular --file ../openapi/schema.yaml
    cd frontend && npx openapi-typescript ../openapi/schema.yaml -o src/types/api/schema.d.ts

# 全テスト
test:
    cd backend && uv run pytest
    cd frontend && npm test

# Lint / Format
lint:
    cd backend && uv run ruff check . && uv run ruff format --check .
    cd frontend && npx eslint . && npx prettier --check .

# ワイヤーフレームをブラウザで開く（HTMLはdiffが読めないためプレビュー必須）
wireframe name:
    open docs/design/wireframes/{{name}}.html

# シードデータ投入（fixtures は backend/<app>/fixtures/ に置く: docs/rules/database.md）
seed:
    cd backend && uv run python manage.py loaddata initial
```

- [ ] **Step 2: `lefthook.yml` を作成**

```yaml
# pre-commit 品質ゲート（ルートを言語非依存に保つため npm 非依存のフックマネージャを採用）
# 有効化: lefthook install
pre-commit:
  parallel: true
  commands:
    backend-lint:
      glob: "backend/**/*.py"
      run: cd backend && uv run ruff check {staged_files}
    frontend-lint:
      glob: "frontend/**/*.{ts,tsx}"
      run: cd frontend && npx eslint {staged_files}
    schema-drift:
      glob: "backend/**/*.py"
      run: |
        cd backend && uv run python manage.py spectacular --file ../openapi/schema.yaml
        git diff --exit-code ../openapi/schema.yaml || (echo "schema.yaml が未更新です。just sync-schema を実行してください" && exit 1)
```

- [ ] **Step 3: `openapi/schema.yaml` を作成（プレースホルダ）**

```yaml
# ⚠️ このファイルは backend の drf-spectacular が自動生成する。手動編集禁止。
# 更新コマンド: just sync-schema
openapi: 3.0.3
info:
  title: "[project] API"
  version: 0.1.0
  description: "API契約の唯一の正（Single Source of Truth）。フロントの型はここから自動生成する。"
paths: {}
```

- [ ] **Step 4: 検証**

Run: `cd /Users/y.kawata/Desktop/base-of-new-project && just --list && uvx yamllint -d relaxed lefthook.yml openapi/schema.yaml`
Expected: レシピ一覧に `dev, sync-schema, test, lint, wireframe` が表示され、yamllint がエラーなしで終了（just 未導入なら `brew install just`）

- [ ] **Step 5: コミット**

```bash
cd /Users/y.kawata/Desktop && git add base-of-new-project/justfile base-of-new-project/lefthook.yml base-of-new-project/openapi && git commit -m "feat: justfile・lefthook・OpenAPIスキーマ置き場を追加" -- base-of-new-project
```

---

### Task 3: docs/project/（overview / profile / entities / ADR×2）

**Files:**
- Create: `docs/project/overview.md`
- Create: `docs/project/profile.md`
- Create: `docs/project/entities.md`
- Create: `docs/project/adr/0001-record-architecture-decisions.md`
- Create: `docs/project/adr/0002-template-distribution.md`

**Interfaces:**
- Produces: profile.md の YAML キー（`domain`/`multi_tenant`/`authz`/`rendering`/`seo`）と値の語彙。Task 4〜6 の rules が「プロファイルの宣言に応じて読むサブファイル」をこのキーで指す。

- [ ] **Step 1: `docs/project/overview.md` を作成（30行以内厳守）**

```markdown
# プロジェクト概要（30行以内厳守・超える詳細は別ファイルへ）

## 目的

[このプロジェクトが解決する課題を2〜3行で]

## スコープ

- 含む: [例: 日報の作成・閲覧・集計]
- 含まない: [例: 勤怠管理・給与計算]

## 主要ユーザー

- [例: 社内の営業メンバー（約50名）]

## 成功条件

- [例: 日報提出率90%以上]
```

- [ ] **Step 2: `docs/project/profile.md` を作成（30行以内・YAML機械可読）**

```markdown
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
```

- [ ] **Step 3: `docs/project/entities.md` を作成（30行以内）**

```markdown
# ドメインモデル・用語集（30行以内厳守・詳細はER図へ）

> ER図: `docs/diagrams/er.md`

| 用語 | 英名（コード上の名前） | 意味 |
|---|---|---|
| [例: 日報] | DailyReport | [1営業日1件の業務報告] |
| [例: 部署] | Department | [組織の最小単位] |

## 重要な不変条件

- [例: 日報は1ユーザー1日1件まで]
```

- [ ] **Step 4: `docs/project/adr/0001-record-architecture-decisions.md` を作成**

```markdown
# ADR 0001: アーキテクチャ意思決定を記録する

- ステータス: 承認済み
- 日付: [プロジェクト開始日]

## 文脈

技術選定や設計方針の「なぜ」が失われると、後任者（人間・AI）が誤った変更をする。

## 決定

重要な技術的意思決定は本ディレクトリに ADR として連番で記録する。
フォーマット: 文脈 / 決定 / 結果（トレードオフ含む）。

## 結果

- 決定の背景が追跡可能になる。
- 変更時は新しい ADR で上書きし、古い ADR のステータスを「置換済み」にする。
```

- [ ] **Step 5: `docs/project/adr/0002-template-distribution.md` を作成**

```markdown
# ADR 0002: テンプレート自体の更新配布方針

- ステータス: 承認済み
- 日付: 2026-07-09

## 文脈

このテンプレートをコピーして作った各プロジェクトは、テンプレート本体の改善に自動追従しない
（コピー後ドリフト問題）。copier 等のテンプレートエンジンで更新配布する選択肢もある。

## 決定

初期は **コピー方式で割り切る**（YAGNI）。copier 導入はテンプレート利用プロジェクトが
3件を超え、かつ共通更新の需要が実際に発生した時点で再検討する。

## 結果

- 導入コストゼロで開始できる。
- テンプレート改善は新規プロジェクトにのみ反映される（既存には手動 backport）。
```

- [ ] **Step 6: 検証**

Run: `cd /Users/y.kawata/Desktop/base-of-new-project && for f in docs/project/overview.md docs/project/profile.md docs/project/entities.md; do echo "$f: $(wc -l < $f) lines"; done && ls docs/project/adr/`
Expected: 3ファイルとも30行以下、adr/ に 0001 と 0002

- [ ] **Step 7: コミット**

```bash
cd /Users/y.kawata/Desktop && git add base-of-new-project/docs/project && git commit -m "feat: docs/project（overview/profile/entities/ADR）を追加" -- base-of-new-project
```

---

### Task 4: docs/rules/ 前半（architecture / frontend / backend / database）

**Files:**
- Create: `docs/rules/architecture.md`
- Create: `docs/rules/frontend.md`
- Create: `docs/rules/backend.md`
- Create: `docs/rules/database.md`

**Interfaces:**
- Consumes: profile.md のキー語彙（Task 3）、`just sync-schema`・型生成先 `frontend/src/types/api/schema.d.ts`（Task 2）。
- Produces: 共通エラーJSON形式（backend.md で定義）。observability.md（Task 6）・new-api.md（Task 7）が同じ形式を参照する。

- [ ] **Step 1: `docs/rules/architecture.md` を作成**

````markdown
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
````

- [ ] **Step 2: `docs/rules/frontend.md` を作成**

```markdown
# Frontend 開発規約（Next.js / TypeScript）

## ディレクトリ規約（App Router）

- `src/app/` — ルーティング（page.tsx は薄く。データ取得と組み立てのみ）
- `src/features/<feature>/` — 機能単位のコンポーネント・hooks・ロジック
- `src/components/ui/` — 再利用可能な純粋UIパーツ（ドメイン知識を持たない）
- `src/lib/` — APIクライアント等の共通基盤
- `src/types/api/schema.d.ts` — 自動生成型（編集禁止）

## 型とAPI

- `any` 禁止。型は必ず付ける。
- **API型は `just sync-schema` で生成された型のみ使用。手書き禁止。**
- API呼び出しは `src/lib/api-client` の共通クライアント経由。
  共通クライアントは `traceparent` ヘッダを必ず付与する。

## Claude Design（ワイヤーフレーム）からの実装

- `docs/design/wireframes/` の HTML を実装する際の分割基準:
  - 1コンポーネントファイルは **150行以内**。超えたら分割。
  - 2回以上使うパーツは即 `components/ui/` へ共通化。
  - 階層は page（組み立て）→ feature（機能）→ ui（純粋部品）の3層。

## レンダリング戦略（profile.md の宣言で選択）

- `rendering: csr` — クライアント取得中心。認証後アプリ向け。SEO不要が前提。
- `rendering: ssr` — Server Components でデータ取得。初期表示・SEO重視。
- `rendering: ssg_isr` — 静的生成+再検証。コンテンツ中心サイト向け。
- `seo: true` の場合: metadata API で title/OGP を全ページ定義。

## 品質

- ESLint + Prettier（`just lint`）。エラーを残したままのコミット禁止。
- テスト: Vitest（unit/component）+ Playwright（E2E）。詳細は `docs/rules/testing.md`。
```

- [ ] **Step 3: `docs/rules/backend.md` を作成**

````markdown
# Backend 開発規約（Django REST Framework / uv）

## レイヤー設計

- **View は薄く**。リクエスト解釈とレスポンス整形のみ。
- **ビジネスロジックは Service 層**（`<app>/services.py`）にカプセル化。
- Model にはデータ整合性のみ（fat model 禁止）。

## コーディング

- すべての関数に型ヒントを付ける。`print` 禁止（ログは structlog 経由）。
- バリデーションは DRF Serializer で行う。View 内での手動検証禁止。

## API 規約

- パスは `/api/v1/` でバージョニング。
- **API を追加・変更したら必ず `just sync-schema` を実行**し、
  `openapi/schema.yaml` と生成型を同一コミットに含める（CI が drift を検知して落とす）。
- 手順の詳細は `.claude/commands/new-api.md`。

## 共通レスポンス形式

- 成功: リソースをそのまま返す（エンベロープなし）。
- エラー: 例外をそのまま漏らさず、共通ハンドラで以下に丸める:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "入力内容に誤りがあります",
    "error_type": "application",
    "trace_id": "<traceparent の trace-id>",
    "details": []
  }
}
```

- `error_type` は 3値: `application`（コード起因）/ `infrastructure`（環境起因）/ `external`（依存先起因）。
  分類基準は `docs/rules/observability.md`。

## 認可

- profile.md の `authz` 宣言に応じて `docs/rules/security/` の該当ファイルを読むこと。
````

- [ ] **Step 4: `docs/rules/database.md` を作成**

```markdown
# データベース設計規約

## 設計原則

- 『達人に学ぶDB設計徹底指南書』の原則に厳格に従う。
- **安易な NULL 許容は禁止**。NULL を許すカラムには理由をコメントで残す。
- 正規化を基本とし、非正規化する場合は ADR に理由を記録。

## 命名規約

- テーブル: 複数形スネークケース（`daily_reports`）
- カラム: 単数形スネークケース（`created_at`）
- 外部キー: `<参照先単数形>_id`（`user_id`）
- boolean: `is_` / `has_` プレフィックス

## マイグレーション運用

- マイグレーションファイルは必ずレビューを通す（自動生成でも差分を読む）。
- 不可逆な変更（カラム削除・型変更）は「追加→移行→削除」の3段階で行う。
- 本番適用前に staging で必ずリハーサルする。

## マルチテナント（profile.md の宣言で選択）

- `multi_tenant: none` — 対策不要。
- `multi_tenant: row_level` — `docs/rules/security/tenancy-row.md` に従う。
- `multi_tenant: schema` — `docs/rules/security/tenancy-schema.md` に従う。
- `multi_tenant: database` — `docs/rules/security/tenancy-database.md` に従う。

## バックアップ・シード

- バックアップ: [例: 日次スナップショット・保持30日]（infra.md と整合させる）
- シードデータは `backend/<app>/fixtures/` に置き、`just seed` で投入できるようにする。

## ER図

- スキーマ変更時は `docs/diagrams/er.md` を必ず更新（`/diagram` コマンド参照）。
```

- [ ] **Step 5: 検証**

Run: `cd /Users/y.kawata/Desktop/base-of-new-project && for f in docs/rules/architecture.md docs/rules/frontend.md docs/rules/backend.md docs/rules/database.md; do lines=$(wc -l < $f); echo "$f: $lines"; done`
Expected: 4ファイルすべて存在し、各 50〜120 行程度（±若干は許容）

- [ ] **Step 6: コミット**

```bash
cd /Users/y.kawata/Desktop && git add base-of-new-project/docs/rules && git commit -m "feat: docs/rules 前半（architecture/frontend/backend/database）を追加" -- base-of-new-project
```

---

### Task 5: docs/rules/ セキュリティ（security.md + security/ 選択式サブファイル）

**Files:**
- Create: `docs/rules/security.md`
- Create: `docs/rules/security/rbac.md`
- Create: `docs/rules/security/abac.md`
- Create: `docs/rules/security/tenancy-row.md`
- Create: `docs/rules/security/tenancy-schema.md`
- Create: `docs/rules/security/tenancy-database.md`

**Interfaces:**
- Consumes: profile.md のキー語彙（`authz`/`multi_tenant`）。
- Produces: サブファイルパス（profile.md の対応表・database.md・backend.md が参照する名前と一致させること）。

- [ ] **Step 1: `docs/rules/security.md` を作成（共通規約＋選択表）**

```markdown
# セキュリティ規約（共通）

## シークレット管理

- シークレットは `.env`（ローカル）と Secrets Manager（クラウド）で管理。
- **リポジトリへのコミット絶対禁止**。`.env.example` にキー名のみ記載。
- 誤コミット時は即ローテーション（削除コミットでは無効化されない）。

## 依存脆弱性

- `.github/dependabot.yml` による自動更新PRを週次で処理する。
- CI で `pip-audit`（backend）・`npm audit --audit-level=high`（frontend）を実行。

## 入力・出力

- 入力検証は境界（DRF Serializer / フォームスキーマ）で必ず行う。
- SQL は ORM 経由のみ。生SQLは Service 層でパラメータバインド必須。
- XSS: React の標準エスケープに任せ、`dangerouslySetInnerHTML` は原則禁止。
- CSRF: セッション認証の場合は Django 標準の CSRF 保護を無効化しない。
- CORS: 許可オリジンは環境変数で明示列挙。`*` 禁止。
- CSP: 本番では最低限 `default-src 'self'` を設定。

## 個人情報

- 個人情報カラムは entities.md に明示し、ログへの出力を禁止する。
- 削除要求に応えられるよう、物理削除 or 匿名化の方針を設計時に決める。

## 監査ログ

- 認証イベント（ログイン成否）・権限変更・重要データの更新は監査ログに記録。

## 選択式ルール（profile.md の宣言 → 読むファイル）

| 宣言 | ファイル |
|---|---|
| `authz: simple` | 追加ルールなし（認証のみ） |
| `authz: rbac` | `security/rbac.md` |
| `authz: abac` | `security/abac.md` |
| `multi_tenant: row_level` | `security/tenancy-row.md` |
| `multi_tenant: schema` | `security/tenancy-schema.md` |
| `multi_tenant: database` | `security/tenancy-database.md` |
```

- [ ] **Step 2: `docs/rules/security/rbac.md` を作成**

```markdown
# ［選択式］認可: RBAC（ロールベース）

## 原則

- ロールは DB で管理（`roles` / `user_roles`）。コード内へのロール名ハードコード禁止。
- 権限チェックは DRF Permission クラスに集約。View 内の if 文での判定禁止。
- 「デフォルト拒否」: 明示的に許可されないアクセスはすべて 403。

## 実装指針

- `backend/<app>/permissions.py` に `HasRole("admin")` 形式の共通 Permission を定義。
- フロントは画面出し分けのみに権限情報を使う（真の防御は必ず API 側）。
- ロール一覧と権限マトリクスは `docs/project/entities.md` からリンクされる別表で管理。
```

- [ ] **Step 3: `docs/rules/security/abac.md` を作成**

```markdown
# ［選択式］認可: ABAC（属性ベース）

## 原則

- 「誰が・何を・どの条件で」をポリシー関数として `backend/<app>/policies.py` に集約。
- ポリシー関数は純粋関数（DB アクセスは呼び出し側で解決した属性を渡す）にしてテスト容易性を確保。
- 属性の出所（ユーザー属性・リソース属性・環境属性）を docstring に明記。

## 実装指針

- DRF では `has_object_permission` からポリシー関数を呼ぶ形に統一。
- ポリシーは必ず単体テストを持つ（許可・拒否の両ケース）。
```

- [ ] **Step 4: `docs/rules/security/tenancy-row.md` を作成**

```markdown
# ［選択式］マルチテナント: 行レベル分離

## 原則

- 全テナント所属テーブルに `tenant_id` カラム必須（NOT NULL・FK・インデックス）。
- **クエリは必ずテナントスコープ済みマネージャ経由**。`objects.all()` の直接使用禁止。
- ミドルウェアでリクエストからテナントを解決し、リクエストスコープに保持する。

## 実装指針

- `TenantScopedManager` を共通実装し、全モデルの `objects` に指定。
- PostgreSQL の Row Level Security を併用し、アプリ層のバグに対する二重防御とする。
- テストには「他テナントのデータが見えないこと」の検証を必ず含める。
```

- [ ] **Step 5: `docs/rules/security/tenancy-schema.md` を作成**

```markdown
# ［選択式］マルチテナント: スキーマ分離

## 原則

- テナントごとに PostgreSQL スキーマを分離（django-tenants 等を利用）。
- 共有テーブル（テナント一覧・課金等）は public スキーマに置き、明確に区別する。

## 実装指針

- マイグレーションは全スキーマへの適用を CI/CD パイプラインで自動化する。
- スキーマ数の上限とプロビジョニング手順を infra.md に明記する。
- 接続時のスキーマ切り替えはミドルウェアに集約。View での手動切り替え禁止。
```

- [ ] **Step 6: `docs/rules/security/tenancy-database.md` を作成**

```markdown
# ［選択式］マルチテナント: DB分離

## 原則

- テナントごとに物理データベースを分離（最高の分離度・最高の運用コスト）。
- 契約・コンプライアンス要件がある場合のみ選択する（ADR 必須）。

## 実装指針

- Django の DATABASES ルーティングでテナント→DB を解決。ルータに集約し View から隠蔽。
- バックアップ・マイグレーション・監視はテナント数に比例するため、必ず自動化してから受け入れる。
- 新規テナントのプロビジョニングは IaC（infra.md）で完全自動化する。
```

- [ ] **Step 7: 検証**

Run: `cd /Users/y.kawata/Desktop/base-of-new-project && ls docs/rules/security/ && grep -l "選択式" docs/rules/security/*.md | wc -l`
Expected: `rbac.md abac.md tenancy-row.md tenancy-schema.md tenancy-database.md` の5ファイル、grep 結果 5

- [ ] **Step 8: コミット**

```bash
cd /Users/y.kawata/Desktop && git add base-of-new-project/docs/rules && git commit -m "feat: セキュリティ規約（共通+選択式サブファイル）を追加" -- base-of-new-project
```

---

### Task 6: docs/rules/ 後半（observability / cicd / infra / testing / git-workflow）

**Files:**
- Create: `docs/rules/observability.md`
- Create: `docs/rules/cicd.md`
- Create: `docs/rules/infra.md`
- Create: `docs/rules/testing.md`
- Create: `docs/rules/git-workflow.md`

**Interfaces:**
- Consumes: backend.md の共通エラーJSON（`error_type` 3値・`trace_id`）、Task 2 の `just sync-schema`。
- Produces: エラー調査手順（Task 7 のコマンドが参照）、CI ジョブ構成の規約（Task 8 の ci.yml が実装）。

- [ ] **Step 1: `docs/rules/observability.md` を作成**

````markdown
# 可観測性規約（ログ + エラー切り分け）

## 相関ID（トレース）

- **W3C Trace Context（`traceparent` ヘッダ）** を採用（将来の OpenTelemetry 移行に無改修で対応）。
- フロントの共通APIクライアントが付与 → Next.js サーバで**検証または再生成**
  （クライアント生成値は偽装・重複があり得るため信頼しない）→ Django へ伝播。
- 全ログ・全エラーレスポンスに `trace_id` を必ず含める。

## 構造化ログ

- 形式: **JSON・標準出力**（backend: structlog / frontend: pino 等）。
- 必須フィールド: `timestamp` / `level` / `trace_id` / `event` / `message`。
- 個人情報・シークレットのログ出力禁止（security.md）。

## ログレベル運用

| レベル | 意味 | 例 |
|---|---|---|
| ERROR | 要対応。アラート対象 | 未捕捉例外・外部API連続失敗 |
| WARN | 劣化。傾向監視 | リトライ発生・遅延超過 |
| INFO | 業務イベント | ログイン・日報提出 |
| DEBUG | 開発時のみ | 変数ダンプ |

## エラー分類（コード起因かインフラ起因かの切り分け）

共通エラーJSONの `error_type` で機械的に分類する:

| error_type | 判定基準 | 一次対応 |
|---|---|---|
| `application` | 4xx・ビジネス例外・バリデーション | コードを疑う |
| `infrastructure` | 5xx・タイムアウト・DB接続断・OOM | 環境/リソースを疑う |
| `external` | 外部API障害・依存先エラー | 依存先のステータスを確認 |

## ヘルスチェック

- `/healthz`（liveness: プロセス生存）・`/readyz`（readiness: DB等への疎通込み）を実装。
- 障害時はまず `/readyz` を叩き「アプリは生きているか」を確定させてから調査する。

## エラー調査の手順

1. エラーレスポンスまたは画面から `trace_id` を取得。
2. `trace_id` で全ログ（FE/BE）を串刺し検索。
3. `error_type` と最初に失敗したコンポーネントで原因層を特定。

## エラートラッキング

- Sentry（等）にスタックトレースを送信。`trace_id` をタグに付与しログと相互参照可能にする。
````

- [ ] **Step 2: `docs/rules/cicd.md` を作成**

```markdown
# CI/CD 規約（GitHub Actions）

## パイプライン構成

- **単一ワークフロー（ci.yml）内で `dorny/paths-filter` により分岐**する。
  GitHub Actions ネイティブの `paths:` トリガーは required checks と併用すると
  「スキップされたチェックが永遠に pending でマージをブロックする」ため使用禁止。
- required check は集約ジョブ **`ci-ok`** のみに設定する（各ジョブのスキップは success 扱いで通す）。

## トリガー規則（スキーマ駆動と整合させる）

| 変更パス | 起動するジョブ |
|---|---|
| `frontend/**` | frontend（lint/test/build）+ frontend-types |
| `backend/**` または `openapi/**` | backend（lint/test/schema-drift）**+ frontend-types** |

- backend の API 変更はスキーマ経由でフロントの型を壊すため、
  **フロント型チェック（frontend-types）は backend 変更でも必ず起動**する。

## 品質ゲート

- パイプライン: lint → 型チェック → テスト → セキュリティスキャン → build → deploy。
- schema drift 検知: CI 上でスキーマ・型を再生成し `git diff --exit-code`。差分があれば失敗。

## ブランチ戦略

- GitHub Flow: `main` + 機能ブランチ。`main` は常にデプロイ可能に保つ。
- `main` への直接 push 禁止。PR 必須・`ci-ok` 必須。

## lefthook との役割分担

- lefthook（ローカル）: 高速なチェックのみ（staged ファイルの lint・schema drift）。
- CI（リモート）: フルテスト・セキュリティスキャン・ビルド。ローカルと同じ結論になること。

## デプロイ

- dev: `main` マージで自動。staging/prod: 手動承認（environment protection）。
```

- [ ] **Step 3: `docs/rules/infra.md` を作成**

```markdown
# インフラ規約

## 原則

- インフラは IaC（Terraform）で管理し、手動変更（ClickOps）禁止。
- 環境差分は変数ファイルのみで表現し、構成コードは全環境共通にする。

## コンテナ

- frontend / backend それぞれに Dockerfile を置く（マルチステージビルド）。
- ローカル開発は `just dev`（非コンテナ）を基本とし、Docker は本番同等性確認に使う。

## 環境変数

- 定義は各ディレクトリの `.env.example` を唯一のカタログとする（キー追加時は必ず更新）。
- 本番のシークレットは Secrets Manager（security.md 参照）。

## ホスティング（プロジェクト開始時に決定して追記）

- frontend: [例: Vercel / Cloud Run]
- backend: [例: Cloud Run / ECS]
- DB: [例: Cloud SQL / RDS]（バックアップ: database.md と整合させる）

## DNS / TLS

- ドメインと証明書の管理場所を明記: [例: Route53 + ACM 自動更新]

## 監視

- ヘルスチェック（observability.md の /healthz・/readyz）を外形監視に登録。
- アラート通知先: [例: Slack #alerts チャンネル]
```

- [ ] **Step 4: `docs/rules/testing.md` を作成**

```markdown
# テスト戦略

## テストピラミッド

| 層 | ツール | 対象 | 量 |
|---|---|---|---|
| Unit | pytest / Vitest | Service層・ポリシー・純粋ロジック | 最多 |
| Component/API | pytest(DRF APIClient) / Vitest+Testing Library | エンドポイント・コンポーネント | 中 |
| E2E | Playwright | 主要ユーザーフロー | 最少（クリティカルパスのみ） |

## 原則

- TDD を基本とする: 失敗するテスト → 最小実装 → パス確認 → リファクタ。
- 副作用（DB・外部API・時刻）は境界で分離し、テスト容易性を常に確保する。
  - 時刻は注入（`now()` 直呼び禁止）、外部APIはクライアントクラスを差し替え。
- テストは実装の詳細ではなく**振る舞い**を検証する（プライベート関数を直接テストしない）。

## カバレッジ

- 目標: Service 層・ポリシー 90%以上、全体 80%以上。数字合わせの無意味なテスト禁止。

## テストデータ

- backend: factory_boy でファクトリ管理。フィクスチャの使い回しによる暗黙依存を作らない。
- E2E: シード（database.md）から独立したテスト専用データを使い、テスト間で状態を共有しない。

## マルチテナント時の必須テスト

- `multi_tenant` が none 以外の場合、「他テナントのデータにアクセスできないこと」を全リソースで検証。
```

- [ ] **Step 5: `docs/rules/git-workflow.md` を作成**

```markdown
# Git 運用規約

## ブランチ

- GitHub Flow。命名: `feat/<issue番号>-<短い説明>`・`fix/<issue番号>-<短い説明>`。
- `main` は常にデプロイ可能。直接 push 禁止。

## コミット

- Conventional Commits に従う: `feat:` `fix:` `docs:` `refactor:` `test:` `chore:`。
- 1コミット1関心事。スキーマ変更（openapi/schema.yaml + 生成型）は API 実装と同一コミット。

## PR

- テンプレート（.github/PULL_REQUEST_TEMPLATE.md）の全項目を埋める。
- セルフレビューしてから依頼する。CI（ci-ok）グリーン必須。
- レビュー観点: 該当する docs/rules/*.md への準拠。

## Issue / タスク管理

- 日々のタスクは `/todo` コマンドで GitHub Issues による GTD 管理。
- 着手時は Issue 番号を `CURRENT_TASK.md` に転記（CLAUDE.md の行動規範参照）。
```

- [ ] **Step 6: 検証**

Run: `cd /Users/y.kawata/Desktop/base-of-new-project && ls docs/rules/*.md | wc -l && grep -c "error_type" docs/rules/observability.md`
Expected: rules 直下に 10 ファイル、observability.md に `error_type` が2箇所以上

- [ ] **Step 7: コミット**

```bash
cd /Users/y.kawata/Desktop && git add base-of-new-project/docs/rules && git commit -m "feat: docs/rules 後半（observability/cicd/infra/testing/git-workflow）を追加" -- base-of-new-project
```

---

### Task 7: .claude/（commands×5 + settings.json）

**Files:**
- Create: `.claude/commands/todo.md`
- Create: `.claude/commands/new-api.md`
- Create: `.claude/commands/new-page.md`
- Create: `.claude/commands/sync-schema.md`
- Create: `.claude/commands/diagram.md`
- Create: `.claude/settings.json`

**Interfaces:**
- Consumes: `just sync-schema`（Task 2）、共通エラーJSON・調査手順（Task 4/6）、CLAUDE.md 行動規範（Task 1）。
- Produces: `/todo` `/new-api` `/new-page` `/sync-schema` `/diagram` の各コマンド。

- [ ] **Step 1: `.claude/commands/todo.md` を作成**

```markdown
# /todo — GitHub Issues による GTD タスク管理

引数: $ARGUMENTS（例: 「今日やることは？」「日報のCSV出力を思いついた」）

## 手順

1. 引数の意図を分類する:
   - **追加**（思いつき・依頼）→ `gh issue create --title "<要約>" --body "<詳細>" --label todo`
   - **確認**（今日やること・一覧）→ `gh issue list --label todo --state open` を表示し、優先順を提案
   - **完了** → `gh issue close <番号>` し、`CURRENT_TASK.md` をリセット
2. 着手を選んだ場合は CLAUDE.md の行動規範に従い、Issue 内容を `CURRENT_TASK.md` に転記してから作業を開始する。
```

- [ ] **Step 2: `.claude/commands/new-api.md` を作成**

```markdown
# /new-api — 新規/変更 API のスキーマ駆動パイプライン

引数: $ARGUMENTS（例: 「日報の一覧取得API」）

## 前提（必読）

- `docs/rules/backend.md`（Service層・共通エラーJSON）
- `docs/rules/database.md`（モデル変更を伴う場合）

## 手順（順序厳守・型の手書き禁止）

1. **DRF で実装**: Serializer → Service → View → URL。テストも書く（docs/rules/testing.md）。
2. **スキーマ出力**: `just sync-schema` を実行（`openapi/schema.yaml` と
   `frontend/src/types/api/schema.d.ts` が再生成される）。
3. **差分確認**: `git diff openapi/ frontend/src/types/api/` で意図した契約変更かレビュー。
4. **フロント実装**: 生成された型のみを使い、共通APIクライアント経由で実装。
5. **同一コミット**: API実装・schema.yaml・生成型を必ず同じコミットに含める
   （分けると CI の schema-drift 検知で落ちる）。
6. DBスキーマを変更した場合は `/diagram` で ER図 も更新する。
```

- [ ] **Step 3: `.claude/commands/new-page.md` を作成**

```markdown
# /new-page — 新規フロント画面追加

引数: $ARGUMENTS（例: 「日報一覧画面」）

## 前提（必読）

- `docs/rules/frontend.md`（3層構造・150行ルール・レンダリング戦略）
- `docs/project/profile.md`（rendering / seo の宣言）

## 手順

1. `docs/design/wireframes/` に対応するワイヤーフレームがあるか確認。
   無ければ先に `/diagram` でワイヤーフレームを作成し、ユーザーの承認を得る。
2. ルーティング: `src/app/<path>/page.tsx` を作成（薄く保つ）。
3. 機能実装: `src/features/<feature>/` にコンポーネント・hooks を実装。
   API アクセスは生成型 + 共通クライアントのみ。
4. 再利用パーツが出たら即 `src/components/ui/` へ切り出す（150行ルール）。
5. `seo: true` の場合は metadata（title/OGP）を定義する。
6. テスト（component + 必要なら E2E）を書き、`just test` を通す。
```

- [ ] **Step 4: `.claude/commands/sync-schema.md` を作成**

```markdown
# /sync-schema — OpenAPI スキーマ → TS 型の同期

## 手順

1. `just sync-schema` を実行する。
   （内部: drf-spectacular で `openapi/schema.yaml` 再生成 → openapi-typescript で
   `frontend/src/types/api/schema.d.ts` 生成）
2. `git diff openapi/ frontend/src/types/api/` で差分を確認し、意図しない契約変更が
   ないかレビューする。
3. 差分がある場合、関連する API 実装と**同一コミット**でコミットする。
4. フロントで型エラーが出た場合は「バックエンドの契約変更にフロントが未追従」を意味する。
   型エラーを握りつぶさず、フロント実装を契約に合わせて修正する。
```

- [ ] **Step 5: `.claude/commands/diagram.md` を作成**

```markdown
# /diagram — 設計図の生成・更新

引数: $ARGUMENTS（例: 「日報提出のシーケンス図」「ER図更新」「日報一覧のワイヤー」）

## 図の種類と置き場所

| 種類 | 形式 | 保存先 |
|---|---|---|
| ER図 | Mermaid `erDiagram` | `docs/diagrams/er.md`（分割時 `er-<domain>.md`） |
| シーケンス図 | Mermaid `sequenceDiagram` | `docs/diagrams/sequences/<機能名>.md` |
| アーキテクチャ図 | Mermaid `graph` | `docs/rules/architecture.md` 内 |
| UIワイヤーフレーム | HTML（Claude Design） | `docs/design/wireframes/<画面名>.html` |

## ルール

- **ER図**: 1図あたり最大10エンティティ程度。超えたらドメイン単位で
  `er-<domain>.md` に分割し、`er.md` を目次にする。DBスキーマ変更時は必ず更新。
- **シーケンス図**: 相関ID（traceparent）の伝播を含む場合は明記する。
- **ワイヤーフレーム**: HTML は git diff が読めないため、
  1) 更新時は `just wireframe <name>` でプレビューして確認する
  2) 同名の `<画面名>.png`（スクリーンショット）を併置してレビュー可能にする
- 図はコードと同じ PR に含め、乖離させない。
```

- [ ] **Step 6: `.claude/settings.json` を作成（行動規範の機械的補強）**

```json
{
  "hooks": {
    "SessionStart": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "echo '📋 CLAUDE.md のルーティング表を確認し、作業領域の docs/rules/*.md を読んでから着手してください。CURRENT_TASK.md が無ければ CURRENT_TASK.md.example からコピーしてください。'"
          }
        ]
      }
    ],
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          {
            "type": "command",
            "command": "python3 -c \"import json,sys,os; d=json.load(sys.stdin); cmd=d.get('tool_input',{}).get('command',''); ('git commit' in cmd and not os.path.exists('CURRENT_TASK.md')) and print('⚠️ CURRENT_TASK.md がありません。CLAUDE.md の行動規範に従い作成・更新してからコミットしてください。')\""
          }
        ]
      }
    ]
  }
}
```

- [ ] **Step 7: 検証**

Run: `cd /Users/y.kawata/Desktop/base-of-new-project && ls .claude/commands/ && python3 -m json.tool .claude/settings.json > /dev/null && echo "settings.json OK"`
Expected: 5コマンドファイルが列挙され、`settings.json OK`

- [ ] **Step 8: コミット**

```bash
cd /Users/y.kawata/Desktop && git add base-of-new-project/.claude && git commit -m "feat: .claude コマンド5種と settings.json（hooks補強）を追加" -- base-of-new-project
```

---

### Task 8: .github/（ci.yml / deploy.yml / dependabot / PR・Issueテンプレ）

**Files:**
- Create: `.github/workflows/ci.yml`
- Create: `.github/workflows/deploy.yml`
- Create: `.github/dependabot.yml`
- Create: `.github/PULL_REQUEST_TEMPLATE.md`
- Create: `.github/ISSUE_TEMPLATE/task.md`

**Interfaces:**
- Consumes: cicd.md のトリガー規則・`ci-ok` 集約（Task 6）、`just sync-schema` のコマンド列（Task 2）。

- [ ] **Step 1: `.github/workflows/ci.yml` を作成**

```yaml
# 単一ワークフロー内で dorny/paths-filter 分岐（docs/rules/cicd.md 参照）
# required check は ci-ok のみに設定すること
name: CI

on:
  pull_request:
  push:
    branches: [main]

jobs:
  changes:
    runs-on: ubuntu-latest
    outputs:
      frontend: ${{ steps.filter.outputs.frontend }}
      backend: ${{ steps.filter.outputs.backend }}
    steps:
      - uses: actions/checkout@v4
      - uses: dorny/paths-filter@v3
        id: filter
        with:
          filters: |
            frontend:
              - 'frontend/**'
            backend:
              - 'backend/**'
              - 'openapi/**'

  backend:
    needs: changes
    if: needs.changes.outputs.backend == 'true'
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: backend
    steps:
      - uses: actions/checkout@v4
      - uses: astral-sh/setup-uv@v5
      - run: uv sync
      - run: uv run ruff check .
      - run: uv run pytest
      - name: security audit
        run: uvx pip-audit
      - name: schema drift check
        run: |
          uv run python manage.py spectacular --file ../openapi/schema.yaml
          git diff --exit-code ../openapi/schema.yaml

  # backend/openapi 変更でも必ず起動（スキーマ駆動: 契約変更がフロントの型を壊すため）
  frontend-types:
    needs: changes
    if: needs.changes.outputs.backend == 'true' || needs.changes.outputs.frontend == 'true'
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: frontend
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
          cache-dependency-path: frontend/package-lock.json
      - run: npm ci
      - name: type drift check
        run: |
          npx openapi-typescript ../openapi/schema.yaml -o src/types/api/schema.d.ts
          git diff --exit-code src/types/api/schema.d.ts
      - run: npx tsc --noEmit

  frontend:
    needs: changes
    if: needs.changes.outputs.frontend == 'true'
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: frontend
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
          cache-dependency-path: frontend/package-lock.json
      - run: npm ci
      - run: npx eslint .
      - run: npm test
      - run: npm audit --audit-level=high
      - run: npm run build

  # 集約ジョブ: これだけを required check にする（skip は成功扱い）
  ci-ok:
    needs: [changes, backend, frontend-types, frontend]
    if: always()
    runs-on: ubuntu-latest
    steps:
      - name: check results
        run: |
          results='${{ join(needs.*.result, ' ') }}'
          echo "results: $results"
          for r in $results; do
            if [ "$r" = "failure" ] || [ "$r" = "cancelled" ]; then
              exit 1
            fi
          done
```

- [ ] **Step 2: `.github/workflows/deploy.yml` を作成**

```yaml
# 環境別デプロイ（docs/rules/cicd.md・infra.md 参照）
# dev: main マージで自動 / staging・prod: 手動承認（environment protection を設定すること）
name: Deploy

on:
  push:
    branches: [main]
  workflow_dispatch:
    inputs:
      environment:
        description: デプロイ先
        required: true
        type: choice
        options: [staging, prod]

jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: ${{ github.event_name == 'push' && 'dev' || inputs.environment }}
    steps:
      - uses: actions/checkout@v4
      # TODO(プロジェクト開始時): ホスティング先決定後にデプロイ手順を実装する
      # 例) Cloud Run: gcloud run deploy / Vercel: vercel deploy --prod
      - name: placeholder
        # 注: 単一行 run だと「未実装: 」のコロン+空白が YAML plain scalar を壊すため block scalar を使う
        run: |
          echo "deploy to ${{ github.event_name == 'push' && 'dev' || inputs.environment }} (未実装: infra.md 参照)"
```

- [ ] **Step 3: `.github/dependabot.yml` を作成**

```yaml
version: 2
updates:
  - package-ecosystem: npm
    directory: /frontend
    schedule:
      interval: weekly
    groups:
      minor-and-patch:
        update-types: [minor, patch]
  - package-ecosystem: uv
    directory: /backend
    schedule:
      interval: weekly
  - package-ecosystem: github-actions
    directory: /
    schedule:
      interval: weekly
```

- [ ] **Step 4: `.github/PULL_REQUEST_TEMPLATE.md` を作成**

```markdown
## 概要

<!-- 何を・なぜ。関連Issue: #番号 -->

## 変更内容

-

## 確認事項

- [ ] 該当する `docs/rules/*.md` に準拠している
- [ ] テストを追加/更新し `just test` が通る
- [ ] API契約を変更した場合、`openapi/schema.yaml` と生成型を同一コミットに含めた
- [ ] DBスキーマを変更した場合、ER図（`docs/diagrams/`）を更新した
- [ ] セルフレビュー済み
```

- [ ] **Step 5: `.github/ISSUE_TEMPLATE/task.md` を作成**

```markdown
---
name: タスク
about: /todo で管理する作業単位
labels: todo
---

## やること

<!-- 1タスク=1Issue。着手時に CURRENT_TASK.md へ転記する -->

## 完了条件 (Definition of Done)

- [ ]
```

- [ ] **Step 6: 検証**

Run: `cd /Users/y.kawata/Desktop/base-of-new-project && uvx yamllint -d relaxed .github/workflows/ci.yml .github/workflows/deploy.yml .github/dependabot.yml && grep -c "ci-ok" .github/workflows/ci.yml`
Expected: yamllint エラーなし、`ci-ok` が2箇所（ジョブ定義とコメント）

- [ ] **Step 7: コミット**

```bash
cd /Users/y.kawata/Desktop && git add base-of-new-project/.github && git commit -m "feat: GitHub Actions（paths-filter分岐CI/deploy）とテンプレ類を追加" -- base-of-new-project
```

---

### Task 9: 図の雛形・.env.example・最終検証

**Files:**
- Create: `docs/diagrams/er.md`
- Create: `docs/diagrams/sequences/_template.md`
- Create: `docs/design/wireframes/README.md`
- Create: `frontend/.env.example`
- Create: `backend/.env.example`

**Interfaces:**
- Consumes: diagram.md の分割基準・スクリーンショット併置ルール（Task 7）、observability.md の traceparent（Task 6）。

- [ ] **Step 1: `docs/diagrams/er.md` を作成**

````markdown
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
````

- [ ] **Step 2: `docs/diagrams/sequences/_template.md` を作成**

````markdown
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
````

- [ ] **Step 3: `docs/design/wireframes/README.md` を作成**

```markdown
# UIワイヤーフレーム（Claude Design / HTML）

## 運用ルール

- 生成: Claude Design で `<画面名>.html` として本ディレクトリに保存する。
- **プレビュー**: HTML は git diff が読めないため、レビュー時は
  `just wireframe <画面名>` でブラウザ表示して確認する。
- **スクリーンショット併置**: 更新時は同名の `<画面名>.png` を必ず併置する
  （PR上でビジュアル差分をレビュー可能にするため）。
- 命名: ケバブケース（例: `daily-report-list.html`）。
- 実装への落とし込みは `docs/rules/frontend.md` の分割基準（150行/3層）に従う。
```

- [ ] **Step 4: `frontend/.env.example` を作成**

```bash
# フロントエンド環境変数カタログ（キー追加時は必ずここも更新: docs/rules/infra.md）
# 実体は .env.local に置く（gitignore 対象）

# バックエンドAPIのベースURL
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
```

- [ ] **Step 5: `backend/.env.example` を作成**

```bash
# バックエンド環境変数カタログ（キー追加時は必ずここも更新: docs/rules/infra.md）
# 実体は .env に置く（gitignore 対象）。本番は Secrets Manager（docs/rules/security.md）

SECRET_KEY=change-me
DEBUG=True
DATABASE_URL=postgres://postgres:postgres@localhost:5432/app
ALLOWED_HOSTS=localhost,127.0.0.1
# CORS 許可オリジン（カンマ区切り・ワイルドカード禁止）
CORS_ALLOWED_ORIGINS=http://localhost:3000
```

- [ ] **Step 6: 最終検証（成果物一覧との突合）**

Run:
```bash
cd /Users/y.kawata/Desktop/base-of-new-project && \
for f in README.md CLAUDE.md ROADMAP.md CURRENT_TASK.md.example justfile lefthook.yml .gitignore \
  openapi/schema.yaml \
  .claude/commands/todo.md .claude/commands/new-api.md .claude/commands/new-page.md \
  .claude/commands/sync-schema.md .claude/commands/diagram.md .claude/settings.json \
  .github/workflows/ci.yml .github/workflows/deploy.yml .github/dependabot.yml \
  .github/PULL_REQUEST_TEMPLATE.md .github/ISSUE_TEMPLATE/task.md \
  docs/project/overview.md docs/project/profile.md docs/project/entities.md \
  docs/project/adr/0001-record-architecture-decisions.md docs/project/adr/0002-template-distribution.md \
  docs/rules/architecture.md docs/rules/frontend.md docs/rules/backend.md docs/rules/database.md \
  docs/rules/security.md docs/rules/security/rbac.md docs/rules/security/abac.md \
  docs/rules/security/tenancy-row.md docs/rules/security/tenancy-schema.md docs/rules/security/tenancy-database.md \
  docs/rules/observability.md docs/rules/cicd.md docs/rules/infra.md docs/rules/testing.md docs/rules/git-workflow.md \
  docs/diagrams/er.md docs/diagrams/sequences/_template.md docs/design/wireframes/README.md \
  frontend/.env.example backend/.env.example; do
  [ -f "$f" ] || { echo "MISSING: $f"; exit 1; }
done && echo "ALL FILES PRESENT" && \
grep -rn "X-Request-ID\|husky" --include="*.md" --include="*.yml" . | grep -v superpowers && echo "STALE REFS FOUND" || echo "NO STALE REFS"
```
Expected: `ALL FILES PRESENT` と `NO STALE REFS`

- [ ] **Step 7: コミット**

```bash
cd /Users/y.kawata/Desktop && git add base-of-new-project/docs/diagrams base-of-new-project/docs/design base-of-new-project/frontend base-of-new-project/backend && git commit -m "feat: 図の雛形・.env.example を追加（テンプレート完成）" -- base-of-new-project
```
