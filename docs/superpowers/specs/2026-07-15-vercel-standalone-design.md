# 設計: Vercel 完結版マインドマップ（localStorage + マルチプロバイダ AI）

- 日付: 2026-07-15
- ブランチ: `hackathon-vercel`（base: `main`）
- ステータス: 設計承認済み（ユーザー確認 2026-07-15）→ 実装計画へ

## 目的 / 背景

ハッカソン向けに、現行アプリを **Vercel 上で完結** して動くよう構造変更する。同時に、既存の **ローカル版（`claude -p` 連携）は残す**。両者を **単一コードベース・単一デプロイ** で成立させ、実行環境を自動判定して振る舞いを切り替える。

## 決定事項（ユーザー確認済み）

1. **共存方式**: 1 コードベース・モード自動判定。永続化は両モードとも localStorage。AI は `/api/ai` プロキシを維持し、プロバイダキーがあればその API、無ければ `claude -p` にフォールバック。
2. **プロバイダ選択**: 設定に「アクティブプロバイダ」ドロップダウン（ChatGPT / Gemini / Claude）。選択中プロバイダにキーがあればアシスタント ON。
3. **プロジェクト**: 複数マップ対応。新規はテンプレ起点。作成 / リネーム / 削除 / 切替。既存の単一マップは初回起動時に「既定プロジェクト」として取り込む。
4. **データ移行/バックアップ**: 設定に全プロジェクト JSON の書出 / 取込。
5. **テンプレート編集**: 設定に「テンプレート編集」画面。15 項目（カテゴリ＋サブ項目のツリー）を自由に追加 / 編集 / 削除 / 並べ替え。既定へリセット可。新規プロジェクトは現行テンプレから生成。
6. **仮置き 3 点（承認済み）**: キーは localStorage 平文（BYO-key 前提）／ AI ops は suggest・gaps・rewrite の 3 つを 3 社共通で維持／モデル ID は各社「モデル」欄で変更可・既定は Claude=`claude-haiku-4-5-20251001`、OpenAI・Gemini は実装時に最新の軽量モデルを既定。

## A. モードとデータフロー（自動判定）

- 明示フラグは持たない。起動時に **能力プローブ** `GET /api/ai/capabilities` → `{ claudeAvailable: boolean }`（サーバに `claude` CLI があるか）。
- **AI ON 条件** = `アクティブプロバイダのキーが設定済み` **または** `claudeAvailable`。
  - Vercel → `claude` 無し → 実質キー必須（決定④準拠）。
  - ローカル → `claude` 有り → キー無しでも `claude -p` で ON（ローカル版を維持）。
- 永続化は両モードとも localStorage。サーバ FS には一切書かない。

## B. データモデルと localStorage

localStorage キー:

```
mindmap.projects        = [{ id, name, createdAt, updatedAt }]   // 索引
mindmap.project.<id>    = MindmapDoc                              // マップ本体
mindmap.activeProjectId = <id>
mindmap.template        = SeedNode[]                             // 編集可能テンプレ（既定=同梱15項目）
mindmap.ai              = { activeProvider: 'claude'|'openai'|'gemini',
                            providers: { claude:{key,model}, openai:{key,model}, gemini:{key,model} } }
```

- `MindmapDoc` / `SeedNode` の型は既存（`features/mindmap/model/types`・`features/seed/load-seed`）を再利用。
- **移行**: 初回起動で `mindmap.projects` が空なら、`GET /api/mindmap`（読み取りのみ一時残置）に既存 doc があれば「既定プロジェクト」として取り込み、無ければ現行テンプレから 1 件生成。移行完了後はこの読み取りルートは不要（削除可）。

## C. AI プロバイダ抽象化とゲーティング

- `/api/ai` プロキシを 3 プロバイダ対応に拡張。ヘッダ `x-ai-provider` + `x-ai-key` + `x-ai-model` で分岐し、各社 API を **サーバ側**で呼ぶ（CORS 回避）。キー無しリクエストは従来どおり `claude -p`。
- 3 ops（suggest / gaps / rewrite）は現状維持。**プロンプトで JSON 生成 → 既存 zod スキーマで検証**する方式に統一（`runStructured` を各社共通の `RawRunner` で駆動）。
- プロバイダ別エンドポイント: Claude=`/v1/messages`、OpenAI=`/v1/chat/completions`、Gemini=`:generateContent`。各 `RawRunner` は `(prompt, model) => Promise<string>` を返す純粋な薄いラッパ。

## D. UI（サイドバー + 設定）

```
┌────────────┬──────────────────────────────┐
│ ProjectA ● │                              │
│ ProjectB   │        Mindmap Canvas        │
│ ProjectC   │        (既存エディタ)         │
│ ＋ 新規     │                              │
│ ──────────  │                              │
│ ⚙ 設定      │                              │
└────────────┴──────────────────────────────┘
```

- **サイドバー**: プロジェクト一覧（アクティブ強調・リネーム / 削除）＋新規＋設定入口。
- **設定（タブ）**:
  1. プロバイダ: アクティブ選択＋各社キー / モデル。
  2. テンプレート編集: 15 項目ツリーの追加 / 編集 / 削除 / 並べ替え・既定へリセット。
  3. データ: 全プロジェクト JSON の書出 / 取込。
- コマンドパレット（Mod+K）は AI OFF 時は非活性＋理由表示（「設定でキーを登録」）。
- **常時ヒント**: 画面左上に「ショートカット一覧は shift + /」の固定ラベルを常時表示（キャンバス最前面・操作を妨げない小さな表示）。`?`（Shift+/）で一覧オーバーレイが開くことを常に案内する。
- **自動整列**: ショートカット `Shift+L` で全体を再レイアウトし画面にフィット（React Flow の `fitView`）。ツリーは元々 dagre で毎回自動配置されるため、これは「散らかった表示を一発で整えて画面に収める」操作。手動ドラッグ配置は導入しない。`keymap` に `arrange` アクションを追加し `ShortcutsOverlay` に自動表示。

## E. エクスポートと移行

- `requirements.md` は **ブラウザ DL**（Blob → `<a download>`）。`/api/export`（FS 書込）は削除。
- 全プロジェクト: 設定タブ③で JSON 書出 / 取込。

## F. 残す / 削除 / テスト

- **削除**: `/api/mindmap` PUT・`/api/export`（FS 書込系）。関連クライアント（`mindmap-client` の save/export）も整理。
- **残す**: `/api/ai`（拡張）・`claude-runner`（ローカル用）。
- **TDD**: 新規の純ロジック（storage・project store・template store・provider runner・md-download）はユニット先行。既存 96 テストは原則維持（永続化まわりのテストは localStorage 版へ移行）。

## G. Vercel デプロイ

- `frontend/` を Vercel プロジェクトのルートに設定。
- サーバ関数は `/api/ai` と `/api/ai/capabilities` のみ。
- 環境変数不要（キーはユーザーが UI で登録）。

## 分割単位（責務が 1 つずつの小さなユニット）

- `lib/storage/*`: localStorage 読み書き（projects 索引・doc・active・template・ai 設定）。純粋関数＋薄い I/O。
- `features/projects/*`: プロジェクト一覧の状態と操作（作成 / リネーム / 削除 / 切替）。
- `features/settings/*`: 設定パネル（プロバイダ / テンプレート編集 / データ）。
- `features/ai/providers/*`: 各社 `RawRunner`（claude / openai / gemini）。
- `features/export/download.ts`: Blob ダウンロード。
- 既存の `features/mindmap/*`（エディタ中核）は変更最小。

## 非対象（YAGNI）

- サーバ側でのキー保管 / 暗号化、アカウント / 認証、クラウド同期、プロバイダごとのネイティブ structured-output モード、テンプレの共有機能。
