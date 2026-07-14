# /kickoff — 新規プロジェクトの初期化ヒアリング（一問一答）

テンプレートをコピーした直後に1回だけ実行するコマンド。
以下の質問を**必ず1問ずつ**行い（複数questionsを1回にまとめない）、全回答が揃ったら対象ファイルを埋める。

## 事前入力（`requirements.md` があれば最優先で実施）

リポジトリ直下に `requirements.md`（マインドマップアプリの出力）が存在する場合、質問を白紙から始めない:

1. まず `requirements.md` を読み込む。
2. その内容から Q1〜Q14 の回答案を抽出し、**確認モード**で進める
   （各質問で抽出した回答案を提示し「これで良いか」を確認。空欄・曖昧な項目だけ通常どおり質問する）。
3. `requirements.md` にあって /kickoff の対象外の内容（非機能要件・インフラ・使用規模・外部連携・制約・リスク等）は
   `docs/project/requirements.md` に転記し、`docs/project/overview.md` の末尾からリンクする
   （例: `> 詳細要件: docs/project/requirements.md`）。
4. `requirements.md` が無ければ、この節はスキップして通常のヒアリングを行う。

## 進め方のルール

- 選択式の質問（Q7〜Q10）は AskUserQuestion を使い、**各選択肢に下記の「説明」を、質問文に「判断基準」を必ず含める**こと。
- Q7 の回答が決まったら、Q8〜Q10 では下記のドメイン別推奨値に「（推奨）」を付けて先頭に置くこと。
  - internal-tool → multi_tenant: none / authz: rbac / rendering: csr / seo: false
  - saas → multi_tenant: row_level / authz: rbac / rendering: csr / seo: false（LP等は別サイト想定）
  - btoc → multi_tenant: none / authz: simple / rendering: ssr / seo: true
- 回答が曖昧なら聞き直す。勝手に補完しない。

## 質問リスト

1. **プロジェクト名** — 英名（kebab-case、例: daily-reports）と日本語名。
2. **目的** — このプロジェクトが解決する課題は？（2〜3行）
3. **スコープに含むもの** — 箇条書きで。
4. **スコープに含まないもの** — 「やらないこと」を明示（スコープクリープ防止）。
5. **主要ユーザー** — 誰が・何人くらい使う？
6. **成功条件** — 何が達成できたら成功？（測定可能な形で）
7. **ドメイン種別**（選択式）
   - 判断基準: **「使う人は誰か」で決める**。社員・組織内メンバーだけ → internal-tool ／ 顧客企業ごとに契約して使わせる → saas ／ 不特定多数の一般消費者 → btoc
   - `internal-tool`: 利用者が社内に限られる。全員ログイン必須・SEO不要・ユーザー数が読める。例: 日報、勤怠、社内管理画面
   - `saas`: 複数の顧客企業（テナント）が同じシステムを使う。企業ごとのデータ分離・契約・課金が発生。例: BtoB業務サービス
   - `btoc`: 一般消費者向け。未ログイン閲覧・検索流入・アクセス変動が大きい。例: EC、メディア、予約サービス
8. **マルチテナント方式**（選択式）
   - 前提の説明を質問文に含める: 「テナント＝互いにデータを見せてはいけない契約単位（顧客企業など）のこと」
   - 判断基準: 顧客企業ごとのデータ分離が**不要なら none**。必要で迷ったら **row_level（最も一般的）**。schema/database は「テナント単位のバックアップ要件」や「物理分離の契約・法令要件」がある場合のみ
   - `none`: テナント概念なし。全ユーザーが同じデータ空間（社内ツールは通常これ）
   - `row_level`: 全テナントが同じDBを共有し、行の tenant_id で分離。テナント数が多くても運用が軽い標準解
   - `schema`: テナントごとにDBスキーマを分離。テナント単位の移行・バックアップ要件がある中規模向け
   - `database`: テナントごとに物理DBを分離。分離度最大・運用コスト最大。契約で要求される場合のみ
9. **認可モデル**（選択式）
   - 判断基準: 権限の違いが**そもそもない → simple**。「管理者は〇〇できる」という**役割表で書き切れる → rbac（業務システムの大半はこれ）**。「自部署のデータのみ」「作成者本人のみ」のような**条件文が必要 → abac**
   - `simple`: ログインしているかどうかだけ。全ユーザー同権限
   - `rbac`: 役割（管理者/一般など）で権限が決まる
   - `abac`: 役割＋属性・条件の組み合わせで判断（実装・テストのコストは rbac より高い）
10. **レンダリング戦略と SEO**（選択式）
    - 判断基準: **ログインして使う業務アプリ → csr（SEO不要）**。**Google検索から人が来るサービス → ssr（ページごとに最新データ）または ssg_isr（コンテンツ中心・更新頻度低）、SEO必要**
    - `csr`: クライアント取得中心。認証後アプリ向け
    - `ssr`: サーバーで都度描画。検索流入＋最新データが必要な場合
    - `ssg_isr`: 静的生成＋定期再検証。ブログ・LP等コンテンツ中心
11. **主要エンティティ** — 中心となるデータ（3〜7個）。それぞれ「日本語名・英名・意味」。
12. **重要な不変条件** — 常に守られるべきデータのルール（例: 日報は1ユーザー1日1件）。
13. **Phase 1 で最初に作るもの** — 最初のマイルストーンに入れる機能を2〜5個。
14. **GitHub リポジトリとプロジェクトボード** — `owner/repo` と、使う GitHub Projects の
    URL または番号（例: `https://github.com/orgs/<org>/projects/<番号>`）。
    **このプロジェクト専用のボードを指定すること。他プロジェクトのボードを絶対に登録しない**
    （Issue が混入する）。まだ無ければ「後で登録」でも可。

## 回答が揃ったら埋めるファイル

| ファイル | 埋める内容 |
|---|---|
| `README.md` | 見出し（Q1）・説明（Q2要約） |
| `CLAUDE.md` | プロジェクト概要（Q2を1〜2行に） |
| `docs/project/overview.md` | Q2〜Q6（30行以内厳守） |
| `docs/project/profile.md` | Q7〜Q10 を YAML frontmatter に反映 |
| `docs/project/entities.md` | Q11・Q12 の表（30行以内厳守） |
| `ROADMAP.md` | Phase 1 に Q13 のタスク／「プロジェクトボード」節に Q14（repo・owner・番号・URL） |
| `openapi/schema.yaml` | info.title を「(Q1英名) API」に |
| `docs/project/adr/0001-*.md` | 日付を今日に |

## 完了時の動作

1. 30行バジェット検査: `wc -l docs/project/overview.md docs/project/profile.md docs/project/entities.md`（各30行以内）。
2. profile の宣言に応じて**読むべき選択式ルール**（`docs/rules/security/` 配下等）を一覧表示する。
3. **プロジェクトボード連携**（Q14 でボードを指定した場合）:
   - `gh` に Projects スコープがあるか確認（無ければ `gh auth refresh -s project` を促す）。
   - **GitHub リポジトリの存在を確認**。未作成なら
     `gh repo create <owner/repo> --private --source=. --push` を提案してから進める
     （Issue・ボード連携・CI の前提）。
   - ユーザー確認の上、**Issue の3階層を初期作成**する（階層定義は `.claude/commands/todo.md`）:
     1. **Phase 0・Phase 1 の親 Issue**（label: `phase`）を作成し、ボードへ追加。
     2. 各 Phase の項目を**タスク sub-issue**（label: `task`）として作成し、
        親にリンクしてボードへ追加（Phase 0 は `/bootstrap`・`/login-slice` の2件、
        Phase 1 は Q13 の各機能）。
     3. **実行 sub-issue はここでは作らない**（各タスクの着手時に `/todo` が実装ステップへ分解して作成する）。
     4. 作成した親 Issue 番号を ROADMAP.md の各 Phase 見出しに記録する（例: `## Phase 1: …（#12）`）。
   - Projects の組み込みワークフロー「Auto-add」「Item closed → Done」の有効化を案内する。
   - ボード未指定なら、この手順はスキップし「後で `/kickoff` の Q14 だけ埋めて ROADMAP に追記」と案内。
4. 埋めた内容のサマリを提示し、ユーザー確認後にコミットする:
   `git add README.md CLAUDE.md ROADMAP.md openapi docs/project && git commit -m "chore: /kickoff によるプロジェクト初期化"`
5. 次のアクションを案内: 「次は `/bootstrap`（土台生成）→ `/login-slice`（ログイン一本串）を
   この順で実行してください（ROADMAP の Phase 0）。その後 Phase 1 の機能開発に入ります」
