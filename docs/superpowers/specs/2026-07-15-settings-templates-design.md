# 設計: 設定「使用LLM」UI ＋ テンプレート階層表示 ＋ 複数テンプレート管理

- 日付: 2026-07-15
- 対象ブランチ: `hackathon-vercel-ui-polish`（PR #12 の続き。fold/別PR は完了時にユーザー確認）
- 発端: ユーザーフィードバック3件（プロバイダ画面が分かりにくい／テンプレ階層が見えない／テンプレを増やして選びたい）
- ステータス: 設計承認済み（案A・①は「開いた直後はボタンのみ」案）

## 1. プロバイダタブ → 「使用LLM」

### 要件
- 「使用プロバイダ」を **「使用LLM」** に改名。
- パネルを開いた直後は **LLM選択ボタン（Claude / ChatGPT / Gemini）のみ** 表示。
- ボタンをクリックすると `activeProvider` を即時切替・永続化し、**そのLLMの APIキー＋モデル欄だけ** を下に表示（3社ぶん常時表示は廃止）。
- 「保存」押下で **「✓ 保存しました」** を `role="status"` のインラインメッセージ（オレンジアクセント）で約2秒表示。

### 実装方針
- `ProvidersTab.tsx` を改修。ローカル state `selected: Provider | null`（初期 `null`）。
  - `null` の間は3ボタンのみ。クリックで `setActiveProvider(p)` ＋ `selected = p`。
  - `selected` の欄のみ描画（key / model / クリア / 保存）。`Edits` state は3社分保持し、切替でも編集途中の値を失わない。
  - 選択中ボタンは `--accent-strong` 塗り＋白文字でハイライト。
- 保存: 現行どおり全 provider の edits を永続化（見えているのは1社でも挙動は不変）。保存後 `saved` state を立て `setTimeout(2000)` で消す（コンポーネント unmount 時に clearTimeout）。
- テスト（`ProvidersTab.test.tsx` 改修）:
  - 初期表示はボタンのみ（`queryByLabelText(/API キー/)` が null）。
  - ボタンクリックで該当LLMの欄だけが出る＋ `activeProvider` が切り替わる。
  - 保存クリックで「保存しました」が `role=status` に現れる。

## 2. テンプレート編集欄の階層改善

### 要件
- 子を持つ行に **▸/▾ トグル**。**初期状態はトップレベルのみ展開**（＝トップレベル行は見えるが、その子以下は折りたたみ）。
- トップレベルブロック間に **余白＋薄い区切り線**（`--border`）でカテゴリの切れ目を明示。

### 実装方針
- `TemplateTab.tsx` の `NodeList` を改修（行数超過時は `TemplateNodeList.tsx` に分離）。
  - 折りたたみ state はパス基準（例 `"0"`, `"0.2"`) の `Set<string>` を**展開済み集合**として保持（初期は空＝全折りたたみ。トップレベル行自体は常に表示）。
  - トグルは `aria-label="展開"` / `aria-label="折りたたむ"`（子ありのみ表示）。
  - 「＋子」で子を追加した行は自動で展開する（追加した子が見えないと混乱するため）。
- CSS Modules（`SettingsPanel.module.css` or 専用 module）: トップレベル `li` に `margin-bottom` ＋ `border-bottom: 1px solid var(--border)`。
- 既存テスト `TemplateTab.test.tsx` は編集/削除/ネスト操作を検査 → 折りたたみ初期状態により**子要素が非表示になるため要調整**（テスト内で展開操作を挟む）。新規テスト: 初期はトップのみ／トグルで展開・折りたたみ。

## 3. 複数テンプレート管理（案A）

### データモデル・ストレージ
- 新モジュール `src/lib/storage/templates.ts`:
  ```ts
  interface TemplateEntry { id: string; name: string; nodes: SeedNode[]; updatedAt: string }
  const INDEX_KEY = 'mindmap.templates';   // TemplateEntry[]（nodes 込みで1キー保存）
  const DEFAULT_ID = 'default';
  listTemplates(): TemplateEntry[]         // default エントリを必ず先頭に含む
  getTemplateNodes(id): SeedNode[] | null
  createTemplate(name, nodes, now): id     // 複製 or 空([]) から
  renameTemplate(id, name, now)            // default は拒否（no-op）
  removeTemplate(id)                       // default は拒否（no-op）
  updateTemplateNodes(id, nodes, now)
  resetDefaultTemplate()                   // default の nodes を DEFAULT_TEMPLATE に戻す
  ```
- **既定テンプレ**: `id='default'`・`name='既定（要件定義）'`。編集可・削除/リネーム不可。
- **移行**: `listTemplates()` 初回アクセス時、`mindmap.templates` が無ければ生成。その際、旧 `mindmap.template`（編集済み単一テンプレ）が存在すれば default の nodes として取り込み、旧キーは削除。無ければ `DEFAULT_TEMPLATE`。
- 旧 `template.ts`（get/set/resetTemplate）は削除し、参照箇所（projects-store / page.tsx / backup / TemplateTab）を新APIへ置換。

### テンプレタブのCRUD UI
- タブ上部: テンプレ選択 `<select>`（default＋自作一覧）＋ボタン群「＋新規（現在を複製）」「＋新規（空）」「リネーム」「削除」。
  - 新規/リネームは `window.prompt`、削除は `window.confirm`（プロジェクト側の既存パターンに合わせる）。
  - default 選択中はリネーム/削除ボタンを無効化。「既定に戻す」は default 選択中のみ表示。
- 編集ツリー・保存は「選択中テンプレ」に対して動作（保存 = `updateTemplateNodes`）。

### 新規プロジェクト作成ダイアログ
- 新規 `src/features/projects/NewProjectDialog.tsx`（150行以内）。
  - 名前 input（既定値 `プロジェクトN`）＋テンプレ選択 radio（既定／自作…／**空（ルートのみ）**）＋「作成」「キャンセル」。
  - `ProjectSidebar` の `＋ 新規`（展開/折りたたみ両方）はダイアログを開くだけに変更。
- `projects-store.create(name, templateId?)`: `templateId` 省略時は default。`'blank'` は空テンプレ `[]`。`makeProject` が `getTemplateNodes` を使用。
- プロジェクト全削除時の自動補充（`remove`）は default テンプレで従来どおり。
- **既存テスト影響**: `ProjectSidebar.test.tsx` の「＋新規で追加できる」はダイアログ経由に書き換え（クリック→ダイアログ内「作成」）。

### バックアップ互換
- `Backup` 型: `templates: TemplateEntry[]` を追加し、旧 `template: SeedNode[]` は **import 時のみ受理**（default へ取り込み）。export は新形式のみ（`version: 1` のまま・additive）。
- `importAll`: `templates` があれば id で upsert（projects と同じ削除→作成方式）。`template`（旧形式）があれば default の nodes として取り込み。

## テスト方針（TDD・ユニット先行）
1. `templates.ts`: CRUD／default 保護（リネーム・削除拒否）／旧キー移行／reset。
2. `backup.ts`: templates 往復／旧形式 import 互換。
3. `projects-store`: `create(name, templateId)` がテンプレ内容で doc を生成／blank。
4. コンポーネント: ProvidersTab（前掲）／TemplateTab（折りたたみ・CRUD）／NewProjectDialog（テンプレ選択して作成）／ProjectSidebar（ダイアログ経由の作成に更新）。

## 制約・非対象
- ダークモード対応・NodeCard 選択リング色は対象外（既存方針のまま）。
- テンプレの並べ替え・インポート/エクスポート単体機能は対象外（バックアップ経由で賄う）。
- `window.prompt/confirm` ベースの簡易UIを踏襲（ハッカソンスコープ。リッチ化は将来）。

## 完了条件
- `cd frontend && npm test` 緑（既存170＋新規）。`npm run lint` / `npm run build` 緑。
- ヘッドレス実機スモーク: ①ボタン選択→欄表示→保存フィードバック、②折りたたみ/区切り、③テンプレ新規→新規プロジェクトダイアログで選択→ノード構成に反映、を確認。
- 完了後、PR #12 に追加するか確認。
