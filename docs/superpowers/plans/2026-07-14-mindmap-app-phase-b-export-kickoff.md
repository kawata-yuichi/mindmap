# マインドマップ要件定義アプリ — Phase B（requirements.md 出力 ＋ /kickoff 連携）実装計画

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** マインドマップを `requirements.md`（構造化 Markdown）としてローカル出力し、base~ の `/kickoff` が「あれば読み込んで事前記入する」よう拡張して、開発着手への橋渡しを通す。

**Architecture:** 純粋関数 `serializeToMarkdown(doc)` がツリーを見出し＋箇条書きの Markdown に変換。Next API Route `/api/export` が doc を受け取りシリアライズしてファイル書き込み。エディタの `Cmd/Ctrl+E` が呼び出し、書き込み先パスを画面に表示。`/kickoff` コマンド（`.claude/commands/kickoff.md`）に「repo 直下に `requirements.md` があれば事前入力モードで進める」ステップを追加する。

**Tech Stack:** Phase A と同一（Next.js 16 / TypeScript strict / zustand / Vitest / Playwright）。新規ライブラリなし。

## Global Constraints

- アプリの実体は `frontend/` 配下。`any` 禁止、TypeScript strict、1ファイル150行以内。
- ディレクトリ3層（`src/app` → `src/features/<feature>` → `src/components/ui`）。副作用（fs）は API Route（境界）に閉じ、シリアライザは純粋関数に保つ。
- 既存の型・関数を再利用する（`MindmapDoc`/`MindNode`：`@/features/mindmap/model/types`、`useMindmapStore`：`@/features/mindmap/model/store`、`saveDoc`/`fetchDoc`：`@/lib/mindmap-client`）。
- コミットメッセージは日本語 Conventional Commits（`feat:`/`test:`/`docs:`）。
- TDD。テストは振る舞いを検証する。
- 出力ファイル名は必ず `requirements.md`。出力先ディレクトリは `process.env.MINDMAP_EXPORT_DIR`、未設定時は**マインドマップ・リポジトリのルート**（`path.join(process.cwd(), '..')`。`npm run dev` の cwd は `frontend/` のため親がルート）。

---

## ファイル構成（Phase B）

- `frontend/src/features/export/serialize.ts` — `serializeToMarkdown(doc)`（純粋）。
- `frontend/src/features/export/serialize.test.ts` — シリアライザの単体テスト。
- `frontend/src/app/api/export/route.ts` — POST: doc を受けて `requirements.md` を書き込み、`{ path }` を返す。
- `frontend/src/lib/mindmap-client.ts` — `exportDoc(doc)` を追記。
- `frontend/src/lib/mindmap-client.test.ts` — `exportDoc` のテストを追記。
- `frontend/src/features/mindmap/MindmapEditor.tsx` — `onExport` を配線し、結果パスを一時表示。
- `.claude/commands/kickoff.md` — 事前入力ステップを追加（本 repo のコピー）。
- `frontend/e2e/export.spec.ts` — Cmd+E で `requirements.md` が生成されることを検証。

---

## Task 1: Markdown シリアライザ（ツリー → requirements.md 本文）

**Files:**
- Create: `frontend/src/features/export/serialize.ts`
- Test: `frontend/src/features/export/serialize.test.ts`

**Interfaces:**
- Consumes: `MindmapDoc`, `MindNode`（`@/features/mindmap/model/types`）
- Produces: `serializeToMarkdown(doc: MindmapDoc): string`
  - 先頭行: `# 要件定義: {projectName}`
  - ルート直下の子＝トップカテゴリを `## {text}` で出力し、以降は深さに応じて見出しレベルを1つずつ増やす（最大 `######`）。子を持つノードは見出し、子を持たないノード（葉）は `- {text}` の箇条書き。
  - `note` があるノードは、見出しの直後（葉なら `- {text}: {note}`）に内容を出力。
  - `status === 'na'` のノードは見出し/箇条書きテキストに ` (対象外)` を付す。
  - 折りたたみ状態（`collapsed`）は無視して全ノードを出力する（出力は完全性が目的）。

- [ ] **Step 1: 失敗するテストを書く**

`frontend/src/features/export/serialize.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import type { MindmapDoc } from '@/features/mindmap/model/types';
import { serializeToMarkdown } from './serialize';

function doc(): MindmapDoc {
  return {
    version: 1,
    projectName: 'daily-reports',
    rootId: 'root',
    nodes: {
      root: { id: 'root', text: 'daily-reports', parentId: null, childrenIds: ['scope', 'nfr', 'x'], status: 'todo' },
      scope: { id: 'scope', text: 'スコープ', parentId: 'root', childrenIds: ['inc', 'exc'], status: 'todo' },
      inc: { id: 'inc', text: '含む', parentId: 'scope', childrenIds: [], status: 'decided', note: '日報の作成・閲覧' },
      exc: { id: 'exc', text: '含まない', parentId: 'scope', childrenIds: [], status: 'todo' },
      nfr: { id: 'nfr', text: '非機能要件', parentId: 'root', childrenIds: ['perf'], status: 'todo' },
      perf: { id: 'perf', text: '性能', parentId: 'nfr', childrenIds: [], status: 'todo' },
      x: { id: 'x', text: 'マルチテナント', parentId: 'root', childrenIds: [], status: 'na' },
    },
  };
}

describe('serializeToMarkdown', () => {
  it('starts with a title line built from projectName', () => {
    expect(serializeToMarkdown(doc()).split('\n')[0]).toBe('# 要件定義: daily-reports');
  });

  it('renders top categories as h2 and their branch children as h3', () => {
    const md = serializeToMarkdown(doc());
    expect(md).toContain('## スコープ');
    expect(md).toContain('## 非機能要件');
  });

  it('renders leaf nodes as bullets, with note after a colon when present', () => {
    const md = serializeToMarkdown(doc());
    expect(md).toContain('- 含む: 日報の作成・閲覧'); // decided leaf with note
    expect(md).toContain('- 含まない'); // todo leaf, no note
    expect(md).toContain('- 性能'); // leaf under 非機能要件
  });

  it('marks na nodes with (対象外)', () => {
    expect(serializeToMarkdown(doc())).toContain('- マルチテナント (対象外)');
  });

  it('emits nodes in tree (preorder) order', () => {
    const md = serializeToMarkdown(doc());
    expect(md.indexOf('## スコープ')).toBeLessThan(md.indexOf('## 非機能要件'));
    expect(md.indexOf('- 含む')).toBeLessThan(md.indexOf('- 含まない'));
  });
});
```

- [ ] **Step 2: テストが失敗することを確認**

Run: `cd frontend && npx vitest run src/features/export/serialize.test.ts`
Expected: FAIL（`serializeToMarkdown` 未定義）。

- [ ] **Step 3: 実装を書く**

`frontend/src/features/export/serialize.ts`:

```ts
import type { MindmapDoc, MindNode } from '@/features/mindmap/model/types';

function label(node: MindNode): string {
  return node.status === 'na' ? `${node.text} (対象外)` : node.text;
}

export function serializeToMarkdown(doc: MindmapDoc): string {
  const lines: string[] = [`# 要件定義: ${doc.projectName}`, ''];

  const render = (id: string, depth: number): void => {
    const node = doc.nodes[id];
    if (!node) return;
    const isBranch = node.childrenIds.length > 0;
    if (isBranch) {
      const hashes = '#'.repeat(Math.min(depth, 6));
      lines.push(`${hashes} ${label(node)}`, '');
      if (node.note) lines.push(node.note, '');
      for (const childId of node.childrenIds) render(childId, depth + 1);
    } else {
      lines.push(node.note ? `- ${label(node)}: ${node.note}` : `- ${label(node)}`);
    }
  };

  const root = doc.nodes[doc.rootId];
  for (const childId of root.childrenIds) render(childId, 2);
  return lines.join('\n') + '\n';
}
```

- [ ] **Step 4: テストが通ることを確認**

Run: `cd frontend && npx vitest run src/features/export/serialize.test.ts`
Expected: PASS（5 ケース）。

- [ ] **Step 5: Commit**

```bash
git add frontend/src/features/export/serialize.ts frontend/src/features/export/serialize.test.ts
git commit -m "feat: マインドマップを requirements.md へ変換するシリアライザを実装"
```

---

## Task 2: 出力 API と クライアント `exportDoc`

**Files:**
- Create: `frontend/src/app/api/export/route.ts`
- Modify: `frontend/src/lib/mindmap-client.ts`（`exportDoc` を追記）
- Modify: `frontend/src/lib/mindmap-client.test.ts`（`exportDoc` のテストを追記）

**Interfaces:**
- Consumes: `serializeToMarkdown`（Task 1）, `MindmapDoc`
- Produces:
  - API `POST /api/export`（body: `MindmapDoc`）→ `requirements.md` を書き込み `{ path: string }`（絶対パス）を返す。失敗時は `{ error: string }` と status 500。
  - `exportDoc(doc: MindmapDoc): Promise<{ path: string }>`（`@/lib/mindmap-client`）

- [ ] **Step 1: API ルートを実装**

`frontend/src/app/api/export/route.ts`:

```ts
import { NextResponse } from 'next/server';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { serializeToMarkdown } from '@/features/export/serialize';
import type { MindmapDoc } from '@/features/mindmap/model/types';

function exportDir(): string {
  return process.env.MINDMAP_EXPORT_DIR ?? path.join(process.cwd(), '..');
}

export async function POST(req: Request) {
  try {
    const doc = (await req.json()) as MindmapDoc;
    const md = serializeToMarkdown(doc);
    const dir = exportDir();
    await fs.mkdir(dir, { recursive: true });
    const filePath = path.join(dir, 'requirements.md');
    await fs.writeFile(filePath, md, 'utf-8');
    return NextResponse.json({ path: filePath });
  } catch (e) {
    const message = e instanceof Error ? e.message : 'unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
```

- [ ] **Step 2: クライアントの失敗するテストを追記**

`frontend/src/lib/mindmap-client.test.ts` の末尾（既存 import と同じスタイル）に、`exportDoc` を import に加えたうえで:

```ts
describe('exportDoc', () => {
  it('POSTs the doc to /api/export and returns the written path', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ path: '/tmp/requirements.md' }), { status: 200 }));
    vi.stubGlobal('fetch', f);
    const res = await exportDoc(doc);
    expect(f).toHaveBeenCalledWith('/api/export', expect.objectContaining({ method: 'POST' }));
    expect(res.path).toBe('/tmp/requirements.md');
  });

  it('throws when the server returns an error', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: 'boom' }), { status: 500 })));
    await expect(exportDoc(doc)).rejects.toThrow();
  });
});
```

> 注: 既存テストファイル冒頭の import 行に `exportDoc` を追加する（`import { fetchDoc, saveDoc, exportDoc } from './mindmap-client';`）。`doc` は既存テストで定義済みの fixture を再利用する。

- [ ] **Step 3: テストが失敗することを確認**

Run: `cd frontend && npx vitest run src/lib/mindmap-client.test.ts`
Expected: FAIL（`exportDoc` 未定義）。

- [ ] **Step 4: `exportDoc` を実装**

`frontend/src/lib/mindmap-client.ts` に追記:

```ts
export async function exportDoc(doc: MindmapDoc): Promise<{ path: string }> {
  const res = await fetch('/api/export', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(doc),
  });
  if (!res.ok) throw new Error(`exportDoc failed: ${res.status}`);
  return (await res.json()) as { path: string };
}
```

- [ ] **Step 5: テストが通ることを確認**

Run: `cd frontend && npx vitest run src/lib/mindmap-client.test.ts`
Expected: PASS（既存 + 追加2ケース）。

- [ ] **Step 6: Commit**

```bash
git add frontend/src/app/api/export/route.ts frontend/src/lib/mindmap-client.ts frontend/src/lib/mindmap-client.test.ts
git commit -m "feat: requirements.md 出力 API とクライアント exportDoc を実装"
```

---

## Task 3: Cmd/Ctrl+E の配線と出力結果表示

**Files:**
- Modify: `frontend/src/features/mindmap/MindmapEditor.tsx`
- Test: `frontend/src/features/mindmap/MindmapEditor.test.tsx`（出力配線のテストを追記）

**Interfaces:**
- Consumes: `exportDoc`（Task 2）, `useMindmapStore`（`getState().doc`）
- 既存: `useKeyboard` の `onExport` コールバック（現在は Phase B 用プレースホルダ）
- Produces: `Cmd/Ctrl+E` 押下で `exportDoc(getState().doc)` を呼び、成功時に書き込みパスを一時バナー表示。失敗時はエラーメッセージ表示。

- [ ] **Step 1: 失敗するテストを追記**

`frontend/src/features/mindmap/MindmapEditor.test.tsx` に追記（既存の `vi.mock('./MindmapCanvas', ...)` と `doc()` fixture を再利用）:

```ts
it('Cmd+E exports and shows the written path', async () => {
  useMindmapStore.getState().loadDoc(doc());
  const spy = vi
    .spyOn(await import('@/lib/mindmap-client'), 'exportDoc')
    .mockResolvedValue({ path: '/repo/requirements.md' });
  render(<MindmapEditor />);
  await userEvent.keyboard('{Meta>}e{/Meta}');
  expect(spy).toHaveBeenCalled();
  expect(await screen.findByText(/requirements\.md/)).toBeInTheDocument();
});
```

> 注: 既存ファイルに `screen` の import が無ければ `@testing-library/react` から追加する。`{Meta>}e{/Meta}` が macOS の Cmd（`metaKey`）に対応。`keymap` は `Mod+e` を meta/ctrl 両対応で解決する。

- [ ] **Step 2: テストが失敗することを確認**

Run: `cd frontend && npx vitest run src/features/mindmap/MindmapEditor.test.tsx`
Expected: FAIL（現状 `onExport` は no-op でバナー未表示）。

- [ ] **Step 3: `MindmapEditor` を更新**

`frontend/src/features/mindmap/MindmapEditor.tsx` を次の内容に更新（Phase A の構造を維持しつつ `onExport` を実装＋バナー追加。150行以内）:

```tsx
'use client';
import { useCallback, useState } from 'react';
import { MindmapCanvas } from './MindmapCanvas';
import { useKeyboard } from './use-keyboard';
import { useMindmapStore } from './model/store';
import { ShortcutsOverlay } from '@/features/shortcuts/ShortcutsOverlay';
import { saveDoc, exportDoc } from '@/lib/mindmap-client';

export function MindmapEditor() {
  const [showHelp, setShowHelp] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  useKeyboard({
    onHelp: useCallback(() => setShowHelp(true), []),
    onPalette: useCallback(() => {
      /* Phase C で実装 */
    }, []),
    onSave: useCallback(() => {
      void saveDoc(useMindmapStore.getState().doc);
    }, []),
    onExport: useCallback(() => {
      exportDoc(useMindmapStore.getState().doc)
        .then((r) => setBanner(`出力しました: ${r.path}`))
        .catch((e) => setBanner(`出力に失敗しました: ${e instanceof Error ? e.message : e}`));
    }, []),
  });

  return (
    <div style={{ width: '100vw', height: '100vh' }}>
      <MindmapCanvas />
      {banner && (
        <div
          role="status"
          style={{
            position: 'fixed',
            bottom: 16,
            left: '50%',
            transform: 'translateX(-50%)',
            background: '#111827',
            color: '#fff',
            padding: '8px 16px',
            borderRadius: 8,
            fontSize: 13,
            maxWidth: '80vw',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
          onClick={() => setBanner(null)}
        >
          {banner}
        </div>
      )}
      {showHelp && <ShortcutsOverlay onClose={() => setShowHelp(false)} />}
    </div>
  );
}
```

- [ ] **Step 4: テストが通ることを確認**

Run: `cd frontend && npx vitest run src/features/mindmap/MindmapEditor.test.tsx`
Expected: PASS（既存キーボードテスト + 追加の出力テスト）。

- [ ] **Step 5: Commit**

```bash
git add frontend/src/features/mindmap/MindmapEditor.tsx frontend/src/features/mindmap/MindmapEditor.test.tsx
git commit -m "feat: Cmd/Ctrl+E で requirements.md を出力し結果を表示"
```

---

## Task 4: /kickoff 拡張（requirements.md 事前入力ステップ）

**Files:**
- Modify: `.claude/commands/kickoff.md`

**Interfaces:**
- 変更なし（Markdown コマンド定義の追記のみ）。自動テストは無いためレビューで検証する。

- [ ] **Step 1: `.claude/commands/kickoff.md` に事前入力ステップを追加**

`# /kickoff — 新規プロジェクトの初期化ヒアリング（一問一答）` の直後、`## 進め方のルール` の前に、次の節を挿入する:

```markdown
## 事前入力（`requirements.md` があれば最優先で実施）

リポジトリ直下に `requirements.md`（マインドマップアプリの出力）が存在する場合、質問を白紙から始めない:

1. まず `requirements.md` を読み込む。
2. その内容から Q1〜Q14 の回答案を抽出し、**確認モード**で進める
   （各質問で抽出した回答案を提示し「これで良いか」を確認。空欄・曖昧な項目だけ通常どおり質問する）。
3. `requirements.md` にあって /kickoff の対象外の内容（非機能要件・インフラ・使用規模・外部連携・制約・リスク等）は
   `docs/project/requirements.md` に転記し、`docs/project/overview.md` の末尾からリンクする
   （例: `> 詳細要件: docs/project/requirements.md`）。
4. `requirements.md` が無ければ、この節はスキップして通常のヒアリングを行う。
```

- [ ] **Step 2: 挿入結果を確認**

Run: `sed -n '1,20p' .claude/commands/kickoff.md`
Expected: タイトル行の直後に「## 事前入力（`requirements.md` があれば最優先で実施）」節が表示される。

- [ ] **Step 3: base~ 原本にも同じ拡張を反映（ユーザー承認済み）**

実プロジェクトがコピーする base~ 原本にも同じ節を反映する。`~/Desktop/base-of-new-project/.claude/commands/kickoff.md` に、Step 1 と同一の「## 事前入力（`requirements.md` があれば最優先で実施）」節を、タイトル行の直後に挿入する（内容は本 repo のものと完全一致させる）。

Run（反映確認）: `sed -n '1,20p' ~/Desktop/base-of-new-project/.claude/commands/kickoff.md`
Expected: タイトル直後に同じ「## 事前入力…」節が表示される。

> リポジトリ外のため git 管理対象外。コミットは本 repo の `.claude/commands/kickoff.md` のみ。

- [ ] **Step 4: Commit（本 repo 分）**

```bash
git add .claude/commands/kickoff.md
git commit -m "docs: /kickoff に requirements.md 事前入力ステップを追加"
```

---

## Task 5: E2E（Cmd+E で requirements.md が生成される）

**Files:**
- Create: `frontend/e2e/export.spec.ts`

**Interfaces:**
- Consumes: 実行中アプリ（webServer）と、テストランナー（Node fs）による出力ファイル検証。
- 出力先を固定するため、webServer に `MINDMAP_EXPORT_DIR` を渡す。

- [ ] **Step 1: playwright の webServer に出力先 env を設定**

`frontend/playwright.config.ts` の `webServer` に `env` を追加する:

```ts
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: { MINDMAP_EXPORT_DIR: process.env.PLAYWRIGHT_EXPORT_DIR ?? './e2e/.artifacts' },
  },
```

- [ ] **Step 2: E2E を書く**

`frontend/e2e/export.spec.ts`:

```ts
import { test, expect } from '@playwright/test';
import { rm, readFile } from 'node:fs/promises';
import path from 'node:path';

const EXPORT_DIR = path.join(process.cwd(), 'e2e', '.artifacts');
const OUT = path.join(EXPORT_DIR, 'requirements.md');

test.beforeEach(async () => {
  await rm(path.join(process.cwd(), 'data', 'mindmap.json'), { force: true });
  await rm(OUT, { force: true });
});

test('Cmd+E で requirements.md を出力できる', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('new-project')).toBeVisible();

  await page.getByText('new-project').click();
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+e' : 'Control+e');

  // 出力バナーが表示される
  await expect(page.getByRole('status')).toContainText('requirements.md');

  // ファイルが書き出され、シードのカテゴリを含む
  const md = await readFile(OUT, 'utf-8');
  expect(md).toContain('# 要件定義: new-project');
  expect(md).toContain('## 非機能要件');
});
```

- [ ] **Step 3: E2E を実行**

Run: `cd frontend && rm -f data/mindmap.json && npm run test:e2e -- export.spec.ts`
Expected: PASS（1 test）。

> 注（既知の落とし穴）: ローカルで `:3000` に古い dev サーバが残っていると `reuseExistingServer` が古いコードを再利用して落ちる。実行前に `lsof -ti tcp:3000 | xargs kill -9` で掃除する。

- [ ] **Step 4: .artifacts を gitignore に追加**

`frontend/.gitignore`（または `.prettierignore` 同様の箇所）に追記:

```
e2e/.artifacts/
```

- [ ] **Step 5: 全テスト・Lint を緑にする**

Run: `cd frontend && npm test && npm run lint`
Expected: 全 PASS、Lint クリーン。

- [ ] **Step 6: Commit**

```bash
git add frontend/e2e/export.spec.ts frontend/playwright.config.ts frontend/.gitignore
git commit -m "test: requirements.md 出力の E2E を追加"
```

---

## Phase B 完了時の状態

- エディタで `Cmd/Ctrl+E` を押すと、現在のマインドマップが `requirements.md`（構造化 Markdown）として出力され、書き込み先パスが画面に表示される。
- 出力先は既定でマインドマップ・リポジトリのルート、`MINDMAP_EXPORT_DIR` で変更可能。
- base~ の `/kickoff` は、repo 直下に `requirements.md` があれば事前入力（確認モード）で進む。
- 出力→base~ 配置→`/kickoff` の橋渡しが通る。

## 次フェーズ

- **Phase C:** AI操作（次に決める内容の提案 / 漏れ確認 / 統合 / 分割 / 修正）を `claude -p` 連携で実装し、`Mod+K` コマンドパレットに接続する。

## Self-Review メモ

- 設計書との対応: 出力仕様(§10)=Task1-3、/kickoff 連携(§11)=Task4、橋渡しの検証=Task5。
- プレースホルダ無し。`onPalette` は Phase C 対象と明記（本計画のスコープ外）。
- 型整合: `serializeToMarkdown(doc): string` / `exportDoc(doc): Promise<{path:string}>` を全タスクで一貫使用。`MindmapDoc`/`MindNode` は既存型を再利用。
- 出力先の既定値（repo ルート）と `MINDMAP_EXPORT_DIR`、base~ 原本への反映可否はユーザー確認事項として明記。
