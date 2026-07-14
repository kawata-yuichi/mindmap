# マインドマップ要件定義アプリ — Phase A（エディタ中核）実装計画

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** キーボードのみで操作できる木構造マインドマップエディタを作り、ローカルファイルへ保存/読込でき、初期ノードテンプレートとショートカット参照ページを備えた状態にする。

**Architecture:** リーンな Next.js（App Router / CSR）単一プロセス。マインドマップは木構造の1文書で、純粋なリデューサ関数（tree-ops）が全変更を担い、zustand ストアが選択状態と Undo/Redo 履歴を保持する。描画は React Flow ＋ dagre 自動レイアウト。キーボード操作とショートカット参照ページは単一の keymap 定義から生成する。

**Tech Stack:** Next.js 15（App Router, TypeScript, src ディレクトリ, import alias `@/*`）, React 19, `@xyflow/react`（React Flow v12）, `dagre`, `zustand`, `zod`, Vitest + @testing-library/react + jsdom, Playwright, npm。

## Global Constraints

- 設計書は `docs/superpowers/specs/2026-07-14-mindmap-requirements-app-design.md`。全タスクはこれに従う。
- アプリの実体は `frontend/` 配下（base~ frontend 規約準拠）。Django/PostgreSQL は使わない。
- ディレクトリ3層: `src/app`（薄いルーティング）→ `src/features/<feature>`（機能）→ `src/components/ui`（純粋部品）。
- `any` 禁止。TypeScript strict。1ファイル150行以内（超えたら分割）。
- ツリー変更はすべて `src/features/mindmap/model/tree-ops.ts` の純粋関数経由。副作用（fs・時刻・id生成）は境界で分離し、純粋関数は引数で受け取る（テスト容易性）。
- TDD: 失敗するテスト → 最小実装 → パス確認。テストは振る舞いを検証する。
- コミットはタスク末で頻繁に。コミットメッセージは日本語 Conventional Commits（`feat:` / `test:` / `chore:` / `docs:`）。
- ステータス値は `'todo' | 'decided' | 'na'`。ノード由来は `'user' | 'ai'`。
- 型・関数名は本計画で定義したものを厳守（例: `addSibling`, `resolveBinding`, `layoutDoc`, `loadSeed`）。

---

## ファイル構成（Phase A で作成）

- `frontend/src/features/mindmap/model/types.ts` — `MindNode` / `MindmapDoc` 型。
- `frontend/src/features/mindmap/model/tree-ops.ts` — 純粋リデューサ（追加/編集/削除/移動/付け替え/折りたたみ/status）。
- `frontend/src/features/mindmap/model/selectors.ts` — ナビゲーション用の純粋ヘルパ（親/兄弟/可視ノード）。
- `frontend/src/features/mindmap/model/history.ts` — 汎用 Undo/Redo。
- `frontend/src/features/mindmap/model/store.ts` — zustand ストア（doc + 選択 + 編集 + 履歴）。
- `frontend/src/features/mindmap/keymap.ts` — keymap 定義（単一の正）＋ `matchCombo` / `resolveBinding`。
- `frontend/src/features/mindmap/use-keyboard.ts` — keydown → ストアアクションのフック。
- `frontend/src/features/mindmap/layout.ts` — dagre で doc → React Flow の nodes/edges。
- `frontend/src/features/mindmap/NodeCard.tsx` — ノード描画部品。
- `frontend/src/features/mindmap/MindmapCanvas.tsx` — React Flow キャンバス。
- `frontend/src/features/mindmap/MindmapEditor.tsx` — キャンバス＋キーボード＋読込/保存の組み立て。
- `frontend/src/features/shortcuts/ShortcutsOverlay.tsx` — keymap から生成するチートシート。
- `frontend/src/features/seed/requirements-seed.json` — 初期テンプレート定義。
- `frontend/src/features/seed/load-seed.ts` — テンプレート → `MindmapDoc` 生成。
- `frontend/src/lib/id.ts` — id 生成（`crypto.randomUUID`）。
- `frontend/src/app/api/mindmap/route.ts` — 作業JSONの GET/PUT。
- `frontend/src/app/page.tsx` — エディタ組み立て。
- テスト: 各 `*.test.ts(x)` を同ディレクトリに併置。E2E は `frontend/e2e/`。

---

## Task 1: プロジェクト土台とテスト環境

**Files:**
- Create: `frontend/package.json` ほか Next.js 一式（`create-next-app` 生成）
- Create: `frontend/vitest.config.ts`, `frontend/vitest.setup.ts`, `frontend/playwright.config.ts`
- Modify: `justfile`（frontend 単体構成へ）
- Delete: `backend/`（空スタブ）

**Interfaces:**
- Produces: `npm run dev`（開発サーバ）, `npm test`（Vitest）, `npm run test:e2e`（Playwright）, import alias `@/*` → `frontend/src/*`。

- [ ] **Step 1: Next.js を frontend/ にスキャフォールド**

既存の `frontend/.env.example` を退避してから生成する（非対話フラグ）:

```bash
mv frontend/.env.example /tmp/frontend.env.example
npx --yes create-next-app@latest frontend \
  --typescript --app --src-dir --eslint --use-npm \
  --no-tailwind --no-turbopack --import-alias "@/*"
mv /tmp/frontend.env.example frontend/.env.example
```

- [ ] **Step 2: 依存を追加**

```bash
cd frontend
npm install @xyflow/react dagre zustand zod
npm install -D vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/user-event @testing-library/jest-dom @types/dagre @playwright/test
npx playwright install chromium
```

- [ ] **Step 3: Vitest 設定を作成**

`frontend/vitest.config.ts`:

```ts
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    globals: true,
    include: ['src/**/*.test.{ts,tsx}'],
  },
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
});
```

`frontend/vitest.setup.ts`:

```ts
import '@testing-library/jest-dom/vitest';
```

- [ ] **Step 4: package.json のスクリプトを追加**

`frontend/package.json` の `scripts` に追記:

```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:e2e": "playwright test"
  }
}
```

- [ ] **Step 5: Playwright 設定を作成**

`frontend/playwright.config.ts`:

```ts
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  use: { baseURL: 'http://localhost:3000' },
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
```

- [ ] **Step 6: base~ を frontend 単体構成へ調整**

`backend/` を削除し、`justfile` の該当レシピを frontend 単体に置き換える:

```bash
rm -rf backend
```

`justfile` の `dev` / `test` / `lint` を以下へ差し替え（他レシピはそのまま）:

```makefile
dev:
    cd frontend && npm run dev

test:
    cd frontend && npm test

lint:
    cd frontend && npm run lint
```

- [ ] **Step 7: スモークテストを追加して起動確認**

`frontend/src/smoke.test.ts`:

```ts
import { describe, it, expect } from 'vitest';

describe('toolchain', () => {
  it('runs vitest', () => {
    expect(1 + 1).toBe(2);
  });
});
```

Run: `cd frontend && npm test`
Expected: PASS（1 test）。続けて `npm run dev` で http://localhost:3000 が表示されること（確認後 Ctrl+C）。

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "chore: Phase A の Next.js 土台とテスト環境を用意"
```

---

## Task 2: 型定義とツリー操作（純粋リデューサ）

**Files:**
- Create: `frontend/src/features/mindmap/model/types.ts`
- Create: `frontend/src/features/mindmap/model/tree-ops.ts`
- Test: `frontend/src/features/mindmap/model/tree-ops.test.ts`

**Interfaces:**
- Produces:
  - `MindNode`, `MindmapDoc`, `NodeStatus`, `NodeOrigin`（types.ts）
  - `tree-ops.ts` の純粋関数（すべて `MindmapDoc` を受け取り新しい `MindmapDoc` を返す。入力は不変）:
    - `addSibling(doc, targetId, newId, text?): MindmapDoc` — target の直後に同じ親の弟を追加
    - `addChild(doc, parentId, newId, text?): MindmapDoc` — 末尾の子として追加
    - `editText(doc, id, text): MindmapDoc`
    - `editNote(doc, id, note): MindmapDoc`
    - `setStatus(doc, id, status): MindmapDoc`
    - `deleteNode(doc, id): MindmapDoc` — 子孫ごと削除（root は不可・doc を返す）
    - `moveUp(doc, id): MindmapDoc` / `moveDown(doc, id): MindmapDoc` — 兄弟内で並べ替え（端でクランプ）
    - `indent(doc, id): MindmapDoc` — 直前の兄弟の子になる（直前兄弟が無ければ no-op）
    - `outdent(doc, id): MindmapDoc` — 親の弟になる（親が root なら no-op）
    - `toggleCollapse(doc, id): MindmapDoc`

- [ ] **Step 1: 型を定義**

`frontend/src/features/mindmap/model/types.ts`:

```ts
export type NodeStatus = 'todo' | 'decided' | 'na';
export type NodeOrigin = 'user' | 'ai';

export interface MindNode {
  id: string;
  text: string;
  note?: string;
  childrenIds: string[];
  parentId: string | null;
  status: NodeStatus;
  collapsed?: boolean;
  origin?: NodeOrigin;
}

export interface MindmapDoc {
  version: number;
  projectName: string;
  rootId: string;
  nodes: Record<string, MindNode>;
}
```

- [ ] **Step 2: 失敗するテストを書く**

`frontend/src/features/mindmap/model/tree-ops.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import type { MindmapDoc } from './types';
import {
  addSibling, addChild, editText, setStatus, deleteNode,
  moveUp, moveDown, indent, outdent, toggleCollapse,
} from './tree-ops';

function baseDoc(): MindmapDoc {
  return {
    version: 1,
    projectName: 'test',
    rootId: 'root',
    nodes: {
      root: { id: 'root', text: 'root', parentId: null, childrenIds: ['a', 'b'], status: 'todo' },
      a: { id: 'a', text: 'A', parentId: 'root', childrenIds: [], status: 'todo' },
      b: { id: 'b', text: 'B', parentId: 'root', childrenIds: [], status: 'todo' },
    },
  };
}

describe('tree-ops', () => {
  it('addChild appends a child in order', () => {
    const d = addChild(baseDoc(), 'a', 'c', 'C');
    expect(d.nodes.a.childrenIds).toEqual(['c']);
    expect(d.nodes.c).toMatchObject({ id: 'c', text: 'C', parentId: 'a', status: 'todo' });
  });

  it('addSibling inserts right after target under same parent', () => {
    const d = addSibling(baseDoc(), 'a', 'x', 'X');
    expect(d.nodes.root.childrenIds).toEqual(['a', 'x', 'b']);
    expect(d.nodes.x.parentId).toBe('root');
  });

  it('editText updates text without mutating input', () => {
    const input = baseDoc();
    const d = editText(input, 'a', 'A2');
    expect(d.nodes.a.text).toBe('A2');
    expect(input.nodes.a.text).toBe('A'); // 入力は不変
  });

  it('setStatus updates status', () => {
    const d = setStatus(baseDoc(), 'a', 'decided');
    expect(d.nodes.a.status).toBe('decided');
  });

  it('deleteNode removes node and descendants and unlinks from parent', () => {
    let d = addChild(baseDoc(), 'a', 'a1', 'A1');
    d = deleteNode(d, 'a');
    expect(d.nodes.a).toBeUndefined();
    expect(d.nodes.a1).toBeUndefined();
    expect(d.nodes.root.childrenIds).toEqual(['b']);
  });

  it('deleteNode refuses to delete root', () => {
    const d = deleteNode(baseDoc(), 'root');
    expect(d.nodes.root).toBeDefined();
  });

  it('moveDown/moveUp reorder within siblings and clamp at ends', () => {
    expect(moveDown(baseDoc(), 'a').nodes.root.childrenIds).toEqual(['b', 'a']);
    expect(moveUp(baseDoc(), 'a').nodes.root.childrenIds).toEqual(['a', 'b']); // すでに先頭→変化なし
  });

  it('indent makes node a child of its previous sibling', () => {
    const d = indent(baseDoc(), 'b');
    expect(d.nodes.root.childrenIds).toEqual(['a']);
    expect(d.nodes.a.childrenIds).toEqual(['b']);
    expect(d.nodes.b.parentId).toBe('a');
  });

  it('indent is a no-op without a previous sibling', () => {
    expect(indent(baseDoc(), 'a').nodes.root.childrenIds).toEqual(['a', 'b']);
  });

  it('outdent makes node a sibling of its parent', () => {
    let d = addChild(baseDoc(), 'a', 'a1', 'A1'); // a -> a1
    d = outdent(d, 'a1');
    expect(d.nodes.a.childrenIds).toEqual([]);
    expect(d.nodes.root.childrenIds).toEqual(['a', 'a1', 'b']); // a の直後
    expect(d.nodes.a1.parentId).toBe('root');
  });

  it('outdent is a no-op when parent is root', () => {
    expect(outdent(baseDoc(), 'a').nodes.root.childrenIds).toEqual(['a', 'b']);
  });

  it('toggleCollapse flips collapsed', () => {
    const d = toggleCollapse(baseDoc(), 'a');
    expect(d.nodes.a.collapsed).toBe(true);
    expect(toggleCollapse(d, 'a').nodes.a.collapsed).toBe(false);
  });
});
```

- [ ] **Step 3: テストが失敗することを確認**

Run: `cd frontend && npx vitest run src/features/mindmap/model/tree-ops.test.ts`
Expected: FAIL（`tree-ops` の関数が未定義）。

- [ ] **Step 4: 最小実装を書く**

`frontend/src/features/mindmap/model/tree-ops.ts`:

```ts
import type { MindmapDoc, MindNode, NodeStatus } from './types';

function clone(doc: MindmapDoc): MindmapDoc {
  const nodes: Record<string, MindNode> = {};
  for (const [id, n] of Object.entries(doc.nodes)) {
    nodes[id] = { ...n, childrenIds: [...n.childrenIds] };
  }
  return { ...doc, nodes };
}

function newNode(id: string, text: string, parentId: string): MindNode {
  return { id, text, parentId, childrenIds: [], status: 'todo' };
}

export function addChild(doc: MindmapDoc, parentId: string, newId: string, text = ''): MindmapDoc {
  const d = clone(doc);
  const parent = d.nodes[parentId];
  if (!parent) return doc;
  d.nodes[newId] = newNode(newId, text, parentId);
  parent.childrenIds.push(newId);
  return d;
}

export function addSibling(doc: MindmapDoc, targetId: string, newId: string, text = ''): MindmapDoc {
  const target = doc.nodes[targetId];
  if (!target || target.parentId === null) return doc;
  const d = clone(doc);
  const parent = d.nodes[target.parentId];
  const idx = parent.childrenIds.indexOf(targetId);
  d.nodes[newId] = newNode(newId, text, parent.id);
  parent.childrenIds.splice(idx + 1, 0, newId);
  return d;
}

export function editText(doc: MindmapDoc, id: string, text: string): MindmapDoc {
  if (!doc.nodes[id]) return doc;
  const d = clone(doc);
  d.nodes[id] = { ...d.nodes[id], text };
  return d;
}

export function editNote(doc: MindmapDoc, id: string, note: string): MindmapDoc {
  if (!doc.nodes[id]) return doc;
  const d = clone(doc);
  d.nodes[id] = { ...d.nodes[id], note };
  return d;
}

export function setStatus(doc: MindmapDoc, id: string, status: NodeStatus): MindmapDoc {
  if (!doc.nodes[id]) return doc;
  const d = clone(doc);
  d.nodes[id] = { ...d.nodes[id], status };
  return d;
}

export function deleteNode(doc: MindmapDoc, id: string): MindmapDoc {
  const node = doc.nodes[id];
  if (!node || node.parentId === null) return doc; // root は削除不可
  const d = clone(doc);
  const toRemove: string[] = [];
  const walk = (nid: string) => {
    toRemove.push(nid);
    d.nodes[nid].childrenIds.forEach(walk);
  };
  walk(id);
  const parent = d.nodes[node.parentId];
  parent.childrenIds = parent.childrenIds.filter((c) => c !== id);
  toRemove.forEach((nid) => delete d.nodes[nid]);
  return d;
}

function reorder(doc: MindmapDoc, id: string, delta: number): MindmapDoc {
  const node = doc.nodes[id];
  if (!node || node.parentId === null) return doc;
  const d = clone(doc);
  const siblings = d.nodes[node.parentId].childrenIds;
  const idx = siblings.indexOf(id);
  const next = idx + delta;
  if (next < 0 || next >= siblings.length) return doc; // 端でクランプ
  siblings.splice(idx, 1);
  siblings.splice(next, 0, id);
  return d;
}

export function moveUp(doc: MindmapDoc, id: string): MindmapDoc {
  return reorder(doc, id, -1);
}

export function moveDown(doc: MindmapDoc, id: string): MindmapDoc {
  return reorder(doc, id, 1);
}

export function indent(doc: MindmapDoc, id: string): MindmapDoc {
  const node = doc.nodes[id];
  if (!node || node.parentId === null) return doc;
  const siblings = doc.nodes[node.parentId].childrenIds;
  const idx = siblings.indexOf(id);
  if (idx <= 0) return doc; // 直前の兄弟が無い
  const prevId = siblings[idx - 1];
  const d = clone(doc);
  d.nodes[node.parentId].childrenIds.splice(idx, 1);
  d.nodes[prevId].childrenIds.push(id);
  d.nodes[id].parentId = prevId;
  return d;
}

export function outdent(doc: MindmapDoc, id: string): MindmapDoc {
  const node = doc.nodes[id];
  if (!node || node.parentId === null) return doc;
  const parent = doc.nodes[node.parentId];
  if (parent.parentId === null) return doc; // 親が root
  const d = clone(doc);
  d.nodes[parent.id].childrenIds = d.nodes[parent.id].childrenIds.filter((c) => c !== id);
  const grand = d.nodes[parent.parentId];
  const pIdx = grand.childrenIds.indexOf(parent.id);
  grand.childrenIds.splice(pIdx + 1, 0, id);
  d.nodes[id].parentId = grand.id;
  return d;
}

export function toggleCollapse(doc: MindmapDoc, id: string): MindmapDoc {
  if (!doc.nodes[id]) return doc;
  const d = clone(doc);
  d.nodes[id] = { ...d.nodes[id], collapsed: !d.nodes[id].collapsed };
  return d;
}
```

- [ ] **Step 5: テストが通ることを確認**

Run: `cd frontend && npx vitest run src/features/mindmap/model/tree-ops.test.ts`
Expected: PASS（全 13 ケース）。

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: マインドマップのツリー操作リデューサを実装"
```

---

## Task 3: ナビゲーション用セレクタ

**Files:**
- Create: `frontend/src/features/mindmap/model/selectors.ts`
- Test: `frontend/src/features/mindmap/model/selectors.test.ts`

**Interfaces:**
- Consumes: `MindmapDoc`（types.ts）
- Produces:
  - `getParent(doc, id): MindNode | null`
  - `getPrevSibling(doc, id): string | null`
  - `getNextSibling(doc, id): string | null`
  - `getFirstChild(doc, id): string | null` — 折りたたみ中は null
  - `visibleNodeIds(doc): string[]` — 折りたたみ配下を除いた前順（先行順）DFS 並び

- [ ] **Step 1: 失敗するテストを書く**

`frontend/src/features/mindmap/model/selectors.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import type { MindmapDoc } from './types';
import { getParent, getPrevSibling, getNextSibling, getFirstChild, visibleNodeIds } from './selectors';

function doc(): MindmapDoc {
  return {
    version: 1, projectName: 't', rootId: 'root',
    nodes: {
      root: { id: 'root', text: 'r', parentId: null, childrenIds: ['a', 'b'], status: 'todo' },
      a: { id: 'a', text: 'A', parentId: 'root', childrenIds: ['a1'], status: 'todo' },
      a1: { id: 'a1', text: 'A1', parentId: 'a', childrenIds: [], status: 'todo' },
      b: { id: 'b', text: 'B', parentId: 'root', childrenIds: [], status: 'todo' },
    },
  };
}

describe('selectors', () => {
  it('getParent returns parent node or null for root', () => {
    expect(getParent(doc(), 'a')?.id).toBe('root');
    expect(getParent(doc(), 'root')).toBeNull();
  });
  it('prev/next sibling', () => {
    expect(getPrevSibling(doc(), 'b')).toBe('a');
    expect(getNextSibling(doc(), 'a')).toBe('b');
    expect(getPrevSibling(doc(), 'a')).toBeNull();
    expect(getNextSibling(doc(), 'b')).toBeNull();
  });
  it('getFirstChild returns first child, or null when collapsed/none', () => {
    expect(getFirstChild(doc(), 'a')).toBe('a1');
    expect(getFirstChild(doc(), 'b')).toBeNull();
    const d = doc(); d.nodes.a.collapsed = true;
    expect(getFirstChild(d, 'a')).toBeNull();
  });
  it('visibleNodeIds skips collapsed subtrees', () => {
    expect(visibleNodeIds(doc())).toEqual(['root', 'a', 'a1', 'b']);
    const d = doc(); d.nodes.a.collapsed = true;
    expect(visibleNodeIds(d)).toEqual(['root', 'a', 'b']);
  });
});
```

- [ ] **Step 2: テストが失敗することを確認**

Run: `cd frontend && npx vitest run src/features/mindmap/model/selectors.test.ts`
Expected: FAIL（関数未定義）。

- [ ] **Step 3: 実装を書く**

`frontend/src/features/mindmap/model/selectors.ts`:

```ts
import type { MindmapDoc, MindNode } from './types';

export function getParent(doc: MindmapDoc, id: string): MindNode | null {
  const p = doc.nodes[id]?.parentId;
  return p ? doc.nodes[p] ?? null : null;
}

function siblingAt(doc: MindmapDoc, id: string, delta: number): string | null {
  const parentId = doc.nodes[id]?.parentId;
  if (!parentId) return null;
  const sibs = doc.nodes[parentId].childrenIds;
  const idx = sibs.indexOf(id);
  const t = idx + delta;
  return t >= 0 && t < sibs.length ? sibs[t] : null;
}

export function getPrevSibling(doc: MindmapDoc, id: string): string | null {
  return siblingAt(doc, id, -1);
}

export function getNextSibling(doc: MindmapDoc, id: string): string | null {
  return siblingAt(doc, id, 1);
}

export function getFirstChild(doc: MindmapDoc, id: string): string | null {
  const n = doc.nodes[id];
  if (!n || n.collapsed || n.childrenIds.length === 0) return null;
  return n.childrenIds[0];
}

export function visibleNodeIds(doc: MindmapDoc): string[] {
  const out: string[] = [];
  const walk = (id: string) => {
    const n = doc.nodes[id];
    if (!n) return;
    out.push(id);
    if (!n.collapsed) n.childrenIds.forEach(walk);
  };
  walk(doc.rootId);
  return out;
}
```

- [ ] **Step 4: テストが通ることを確認**

Run: `cd frontend && npx vitest run src/features/mindmap/model/selectors.test.ts`
Expected: PASS（4 ケース）。

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: ナビゲーション用セレクタを実装"
```

---

## Task 4: Undo/Redo 履歴

**Files:**
- Create: `frontend/src/features/mindmap/model/history.ts`
- Test: `frontend/src/features/mindmap/model/history.test.ts`

**Interfaces:**
- Produces:
  - `interface History<T> { past: T[]; present: T; future: T[]; }`
  - `initHistory<T>(present): History<T>`
  - `pushHistory<T>(h, next): History<T>` — future を捨てて present を past へ
  - `undo<T>(h): History<T>` / `redo<T>(h): History<T>`（端では変化なし）
  - `canUndo(h): boolean` / `canRedo(h): boolean`

- [ ] **Step 1: 失敗するテストを書く**

`frontend/src/features/mindmap/model/history.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { initHistory, pushHistory, undo, redo, canUndo, canRedo } from './history';

describe('history', () => {
  it('push/undo/redo cycle', () => {
    let h = initHistory(0);
    h = pushHistory(h, 1);
    h = pushHistory(h, 2);
    expect(h.present).toBe(2);
    expect(canUndo(h)).toBe(true);
    h = undo(h);
    expect(h.present).toBe(1);
    h = undo(h);
    expect(h.present).toBe(0);
    expect(canUndo(h)).toBe(false);
    h = redo(h);
    expect(h.present).toBe(1);
  });
  it('push clears future', () => {
    let h = pushHistory(pushHistory(initHistory(0), 1), 2);
    h = undo(h); // present=1, future=[2]
    h = pushHistory(h, 9);
    expect(h.present).toBe(9);
    expect(canRedo(h)).toBe(false);
  });
  it('undo/redo at ends are no-ops', () => {
    const h = initHistory(0);
    expect(undo(h).present).toBe(0);
    expect(redo(h).present).toBe(0);
  });
});
```

- [ ] **Step 2: テストが失敗することを確認**

Run: `cd frontend && npx vitest run src/features/mindmap/model/history.test.ts`
Expected: FAIL。

- [ ] **Step 3: 実装を書く**

`frontend/src/features/mindmap/model/history.ts`:

```ts
export interface History<T> {
  past: T[];
  present: T;
  future: T[];
}

export function initHistory<T>(present: T): History<T> {
  return { past: [], present, future: [] };
}

export function pushHistory<T>(h: History<T>, next: T): History<T> {
  return { past: [...h.past, h.present], present: next, future: [] };
}

export function undo<T>(h: History<T>): History<T> {
  if (h.past.length === 0) return h;
  const present = h.past[h.past.length - 1];
  return { past: h.past.slice(0, -1), present, future: [h.present, ...h.future] };
}

export function redo<T>(h: History<T>): History<T> {
  if (h.future.length === 0) return h;
  const [present, ...rest] = h.future;
  return { past: [...h.past, h.present], present, future: rest };
}

export const canUndo = <T>(h: History<T>) => h.past.length > 0;
export const canRedo = <T>(h: History<T>) => h.future.length > 0;
```

- [ ] **Step 4: テストが通ることを確認**

Run: `cd frontend && npx vitest run src/features/mindmap/model/history.test.ts`
Expected: PASS（3 ケース）。

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: Undo/Redo 履歴モジュールを実装"
```

---

## Task 5: keymap 定義とキー解決

**Files:**
- Create: `frontend/src/features/mindmap/keymap.ts`
- Test: `frontend/src/features/mindmap/keymap.test.ts`

**Interfaces:**
- Produces:
  - `type EditorMode = 'nav' | 'edit'`
  - `type ActionId`（下記のユニオン）
  - `interface KeyBinding { action: ActionId; combo: string; group: string; description: string; mode: EditorMode | 'both'; }`
  - `const keymap: KeyBinding[]`
  - `matchCombo(e: KeyLike, combo: string): boolean`（`KeyLike = Pick<KeyboardEvent,'key'|'altKey'|'shiftKey'|'ctrlKey'|'metaKey'>`）
  - `resolveBinding(e: KeyLike, mode: EditorMode): KeyBinding | undefined`

`ActionId` は次で固定（Task 6 のストアがこの名前でハンドラを持つ）:
`'nav-up' | 'nav-down' | 'nav-parent' | 'nav-child' | 'add-sibling' | 'add-child' | 'edit' | 'commit-edit' | 'delete' | 'move-up' | 'move-down' | 'outdent' | 'indent' | 'toggle-collapse' | 'extend-up' | 'extend-down' | 'undo' | 'redo' | 'palette' | 'save' | 'export' | 'help'`

- [ ] **Step 1: 失敗するテストを書く**

`frontend/src/features/mindmap/keymap.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { keymap, matchCombo, resolveBinding } from './keymap';

const ev = (o: Partial<KeyboardEvent>) =>
  ({ key: '', altKey: false, shiftKey: false, ctrlKey: false, metaKey: false, ...o }) as KeyboardEvent;

describe('matchCombo', () => {
  it('matches a plain key only without modifiers', () => {
    expect(matchCombo(ev({ key: 'Enter' }), 'Enter')).toBe(true);
    expect(matchCombo(ev({ key: 'Enter', altKey: true }), 'Enter')).toBe(false);
  });
  it('matches Alt combos', () => {
    expect(matchCombo(ev({ key: 'ArrowUp', altKey: true }), 'Alt+ArrowUp')).toBe(true);
    expect(matchCombo(ev({ key: 'ArrowUp' }), 'Alt+ArrowUp')).toBe(false);
  });
  it('matches Mod as meta OR ctrl', () => {
    expect(matchCombo(ev({ key: 'k', metaKey: true }), 'Mod+k')).toBe(true);
    expect(matchCombo(ev({ key: 'k', ctrlKey: true }), 'Mod+k')).toBe(true);
    expect(matchCombo(ev({ key: 'k' }), 'Mod+k')).toBe(false);
  });
  it('distinguishes Shift+Arrow from Arrow', () => {
    expect(matchCombo(ev({ key: 'ArrowUp', shiftKey: true }), 'Shift+ArrowUp')).toBe(true);
    expect(matchCombo(ev({ key: 'ArrowUp', shiftKey: true }), 'ArrowUp')).toBe(false);
  });
  it('symbol keys ignore shift enforcement (?)', () => {
    expect(matchCombo(ev({ key: '?', shiftKey: true }), '?')).toBe(true);
  });
});

describe('resolveBinding', () => {
  it('resolves Enter in nav mode to add-sibling', () => {
    expect(resolveBinding(ev({ key: 'Enter' }), 'nav')?.action).toBe('add-sibling');
  });
  it('Escape in edit mode commits', () => {
    expect(resolveBinding(ev({ key: 'Escape' }), 'edit')?.action).toBe('commit-edit');
  });
  it('nav-only bindings do not fire in edit mode', () => {
    expect(resolveBinding(ev({ key: 'ArrowUp' }), 'edit')).toBeUndefined();
  });
  it('every binding has a description and group', () => {
    for (const b of keymap) {
      expect(b.description.length).toBeGreaterThan(0);
      expect(b.group.length).toBeGreaterThan(0);
    }
  });
});
```

- [ ] **Step 2: テストが失敗することを確認**

Run: `cd frontend && npx vitest run src/features/mindmap/keymap.test.ts`
Expected: FAIL。

- [ ] **Step 3: 実装を書く**

`frontend/src/features/mindmap/keymap.ts`:

```ts
export type EditorMode = 'nav' | 'edit';

export type ActionId =
  | 'nav-up' | 'nav-down' | 'nav-parent' | 'nav-child'
  | 'add-sibling' | 'add-child' | 'edit' | 'commit-edit' | 'delete'
  | 'move-up' | 'move-down' | 'outdent' | 'indent' | 'toggle-collapse'
  | 'extend-up' | 'extend-down' | 'undo' | 'redo'
  | 'palette' | 'save' | 'export' | 'help';

export interface KeyBinding {
  action: ActionId;
  combo: string;
  group: string;
  description: string;
  mode: EditorMode | 'both';
}

export interface KeyLike {
  key: string;
  altKey: boolean;
  shiftKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
}

export const keymap: KeyBinding[] = [
  { action: 'nav-up', combo: 'ArrowUp', group: 'ナビゲーション', description: '前の兄弟へ移動', mode: 'nav' },
  { action: 'nav-down', combo: 'ArrowDown', group: 'ナビゲーション', description: '次の兄弟へ移動', mode: 'nav' },
  { action: 'nav-parent', combo: 'ArrowLeft', group: 'ナビゲーション', description: '親へ移動', mode: 'nav' },
  { action: 'nav-child', combo: 'ArrowRight', group: 'ナビゲーション', description: '最初の子へ（折りたたみ時は展開）', mode: 'nav' },
  { action: 'add-sibling', combo: 'Enter', group: '編集', description: '弟ノードを追加', mode: 'nav' },
  { action: 'add-child', combo: 'Tab', group: '編集', description: '子ノードを追加', mode: 'nav' },
  { action: 'edit', combo: 'F2', group: '編集', description: 'ノードを編集', mode: 'nav' },
  { action: 'edit', combo: 'e', group: '編集', description: 'ノードを編集', mode: 'nav' },
  { action: 'commit-edit', combo: 'Enter', group: '編集', description: '編集を確定', mode: 'edit' },
  { action: 'commit-edit', combo: 'Escape', group: '編集', description: '編集を確定して戻る', mode: 'edit' },
  { action: 'delete', combo: 'Delete', group: '編集', description: 'ノードを削除', mode: 'nav' },
  { action: 'delete', combo: 'Backspace', group: '編集', description: 'ノードを削除', mode: 'nav' },
  { action: 'move-up', combo: 'Alt+ArrowUp', group: '構造', description: '兄弟内で上へ', mode: 'nav' },
  { action: 'move-down', combo: 'Alt+ArrowDown', group: '構造', description: '兄弟内で下へ', mode: 'nav' },
  { action: 'outdent', combo: 'Alt+ArrowLeft', group: '構造', description: 'アウトデント（親の弟へ）', mode: 'nav' },
  { action: 'indent', combo: 'Alt+ArrowRight', group: '構造', description: 'インデント（前兄弟の子へ）', mode: 'nav' },
  { action: 'toggle-collapse', combo: ' ', group: '構造', description: '折りたたみ/展開', mode: 'nav' },
  { action: 'extend-up', combo: 'Shift+ArrowUp', group: '選択', description: '選択を上へ拡張', mode: 'nav' },
  { action: 'extend-down', combo: 'Shift+ArrowDown', group: '選択', description: '選択を下へ拡張', mode: 'nav' },
  { action: 'undo', combo: 'Mod+z', group: '履歴', description: '元に戻す', mode: 'nav' },
  { action: 'redo', combo: 'Mod+Shift+z', group: '履歴', description: 'やり直す', mode: 'nav' },
  { action: 'palette', combo: 'Mod+k', group: 'AI', description: 'AIコマンドパレット', mode: 'nav' },
  { action: 'save', combo: 'Mod+s', group: 'ファイル', description: '保存', mode: 'both' },
  { action: 'export', combo: 'Mod+e', group: 'ファイル', description: 'requirements.md を出力', mode: 'nav' },
  { action: 'help', combo: '?', group: 'ヘルプ', description: 'ショートカット一覧', mode: 'nav' },
];

export function matchCombo(e: KeyLike, combo: string): boolean {
  const parts = combo.split('+');
  const key = parts[parts.length - 1];
  const mods = parts.slice(0, -1).map((p) => p.toLowerCase());
  const wantAlt = mods.includes('alt');
  const wantShift = mods.includes('shift');
  const wantMod = mods.includes('mod');
  const isMod = e.metaKey || e.ctrlKey;
  if (wantMod !== isMod) return false;
  if (wantAlt !== e.altKey) return false;
  const isSymbol = key.length === 1 && !/[a-z0-9]/i.test(key);
  if (!isSymbol && wantShift !== e.shiftKey) return false;
  return e.key === key || e.key.toLowerCase() === key.toLowerCase();
}

export function resolveBinding(e: KeyLike, mode: EditorMode): KeyBinding | undefined {
  return keymap.find((b) => (b.mode === mode || b.mode === 'both') && matchCombo(e, b.combo));
}
```

- [ ] **Step 4: テストが通ることを確認**

Run: `cd frontend && npx vitest run src/features/mindmap/keymap.test.ts`
Expected: PASS（9 ケース）。

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: keymap 定義とキー解決ロジックを実装"
```

---

## Task 6: zustand ストア

**Files:**
- Create: `frontend/src/lib/id.ts`
- Create: `frontend/src/features/mindmap/model/store.ts`
- Test: `frontend/src/features/mindmap/model/store.test.ts`

**Interfaces:**
- Consumes: tree-ops, selectors, history（Tasks 2-4）, `ActionId`（Task 5）
- Produces: `useMindmapStore`（zustand）。state と actions:
  - state: `doc: MindmapDoc`, `selectedId: string`, `editingId: string | null`, `selection: string[]`, `history: History<MindmapDoc>`
  - actions（Task 5 の ActionId に対応）: `navUp/navDown/navParent/navChild()`, `addSibling()`, `addChild()`, `beginEdit()`, `commitEdit(text)`, `deleteSelected()`, `moveUp/moveDown/indent/outdent()`, `toggleCollapse()`, `extendUp/extendDown()`, `undo()/redo()`, `loadDoc(doc)`, `dispatch(action: ActionId)`
  - `dispatch` は `ActionId` を対応アクションへ委譲（`commit-edit`/`edit`/`palette`/`save`/`export`/`help` はフック側で扱うため no-op か最小処理）
- `frontend/src/lib/id.ts`: `newId(): string`（`crypto.randomUUID()`）

- [ ] **Step 1: id ヘルパを作る**

`frontend/src/lib/id.ts`:

```ts
export function newId(): string {
  return crypto.randomUUID();
}
```

- [ ] **Step 2: 失敗するテストを書く**

`frontend/src/features/mindmap/model/store.test.ts`:

```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { useMindmapStore } from './store';
import type { MindmapDoc } from './types';

function doc(): MindmapDoc {
  return {
    version: 1, projectName: 't', rootId: 'root',
    nodes: {
      root: { id: 'root', text: 'r', parentId: null, childrenIds: ['a', 'b'], status: 'todo' },
      a: { id: 'a', text: 'A', parentId: 'root', childrenIds: [], status: 'todo' },
      b: { id: 'b', text: 'B', parentId: 'root', childrenIds: [], status: 'todo' },
    },
  };
}

describe('useMindmapStore', () => {
  beforeEach(() => useMindmapStore.getState().loadDoc(doc()));

  it('navigation moves selection among visible nodes', () => {
    const s = useMindmapStore.getState();
    s.loadDoc(doc());
    useMindmapStore.setState({ selectedId: 'a' });
    useMindmapStore.getState().navDown();
    expect(useMindmapStore.getState().selectedId).toBe('b');
    useMindmapStore.getState().navParent();
    expect(useMindmapStore.getState().selectedId).toBe('root');
  });

  it('addChild adds and selects+edits new node', () => {
    useMindmapStore.setState({ selectedId: 'a' });
    useMindmapStore.getState().addChild();
    const st = useMindmapStore.getState();
    expect(st.doc.nodes.a.childrenIds).toHaveLength(1);
    expect(st.editingId).toBe(st.selectedId);
  });

  it('undo reverts a structural change', () => {
    useMindmapStore.setState({ selectedId: 'a' });
    useMindmapStore.getState().addChild();
    expect(useMindmapStore.getState().doc.nodes.a.childrenIds).toHaveLength(1);
    useMindmapStore.getState().undo();
    expect(useMindmapStore.getState().doc.nodes.a.childrenIds).toHaveLength(0);
  });

  it('dispatch routes ActionId to the matching action', () => {
    useMindmapStore.setState({ selectedId: 'a' });
    useMindmapStore.getState().dispatch('add-sibling');
    expect(useMindmapStore.getState().doc.nodes.root.childrenIds).toHaveLength(3);
  });
});
```

- [ ] **Step 3: テストが失敗することを確認**

Run: `cd frontend && npx vitest run src/features/mindmap/model/store.test.ts`
Expected: FAIL。

- [ ] **Step 4: 実装を書く**

`frontend/src/features/mindmap/model/store.ts`:

```ts
import { create } from 'zustand';
import type { MindmapDoc } from './types';
import type { ActionId } from '../keymap';
import * as ops from './tree-ops';
import * as sel from './selectors';
import { type History, initHistory, pushHistory, undo as histUndo, redo as histRedo } from './history';
import { newId } from '@/lib/id';

interface State {
  doc: MindmapDoc;
  selectedId: string;
  editingId: string | null;
  selection: string[];
  history: History<MindmapDoc>;
  loadDoc: (doc: MindmapDoc) => void;
  navUp: () => void; navDown: () => void; navParent: () => void; navChild: () => void;
  addSibling: () => void; addChild: () => void;
  beginEdit: () => void; commitEdit: (text: string) => void;
  deleteSelected: () => void;
  moveUp: () => void; moveDown: () => void; indent: () => void; outdent: () => void;
  toggleCollapse: () => void;
  extendUp: () => void; extendDown: () => void;
  undo: () => void; redo: () => void;
  dispatch: (action: ActionId) => void;
}

const emptyDoc: MindmapDoc = {
  version: 1, projectName: '', rootId: 'root',
  nodes: { root: { id: 'root', text: 'root', parentId: null, childrenIds: [], status: 'todo' } },
};

export const useMindmapStore = create<State>((set, get) => {
  // doc を更新し履歴に積む共通処理
  const commit = (next: MindmapDoc) =>
    set((s) => ({ doc: next, history: pushHistory(s.history, next) }));

  const navVisible = (delta: number) => {
    const { doc, selectedId } = get();
    const vis = sel.visibleNodeIds(doc);
    const i = vis.indexOf(selectedId);
    const t = i + delta;
    if (t >= 0 && t < vis.length) set({ selectedId: vis[t] });
  };

  return {
    doc: emptyDoc,
    selectedId: 'root',
    editingId: null,
    selection: [],
    history: initHistory(emptyDoc),

    loadDoc: (doc) =>
      set({ doc, selectedId: doc.rootId, editingId: null, selection: [], history: initHistory(doc) }),

    navUp: () => navVisible(-1),
    navDown: () => navVisible(1),
    navParent: () => {
      const p = sel.getParent(get().doc, get().selectedId);
      if (p) set({ selectedId: p.id });
    },
    navChild: () => {
      const { doc, selectedId } = get();
      const node = doc.nodes[selectedId];
      if (node?.collapsed) return commit(ops.toggleCollapse(doc, selectedId));
      const c = sel.getFirstChild(doc, selectedId);
      if (c) set({ selectedId: c });
    },

    addSibling: () => {
      const id = newId();
      commit(ops.addSibling(get().doc, get().selectedId, id));
      set({ selectedId: id, editingId: id, selection: [] });
    },
    addChild: () => {
      const id = newId();
      commit(ops.addChild(get().doc, get().selectedId, id));
      set({ selectedId: id, editingId: id, selection: [] });
    },

    beginEdit: () => set({ editingId: get().selectedId }),
    commitEdit: (text) => {
      const { editingId, doc } = get();
      if (editingId) commit(ops.editText(doc, editingId, text));
      set({ editingId: null });
    },

    deleteSelected: () => {
      const { doc, selectedId } = get();
      const prev = sel.getPrevSibling(doc, selectedId) ?? doc.nodes[selectedId]?.parentId ?? doc.rootId;
      commit(ops.deleteNode(doc, selectedId));
      set({ selectedId: prev, selection: [] });
    },

    moveUp: () => commit(ops.moveUp(get().doc, get().selectedId)),
    moveDown: () => commit(ops.moveDown(get().doc, get().selectedId)),
    indent: () => commit(ops.indent(get().doc, get().selectedId)),
    outdent: () => commit(ops.outdent(get().doc, get().selectedId)),
    toggleCollapse: () => commit(ops.toggleCollapse(get().doc, get().selectedId)),

    extendUp: () => {
      const { doc, selectedId, selection } = get();
      const p = sel.getPrevSibling(doc, selectedId);
      if (p) set({ selection: Array.from(new Set([...selection, selectedId, p])), selectedId: p });
    },
    extendDown: () => {
      const { doc, selectedId, selection } = get();
      const n = sel.getNextSibling(doc, selectedId);
      if (n) set({ selection: Array.from(new Set([...selection, selectedId, n])), selectedId: n });
    },

    undo: () => set((s) => { const h = histUndo(s.history); return { history: h, doc: h.present }; }),
    redo: () => set((s) => { const h = histRedo(s.history); return { history: h, doc: h.present }; }),

    dispatch: (action) => {
      const a = get();
      const map: Partial<Record<ActionId, () => void>> = {
        'nav-up': a.navUp, 'nav-down': a.navDown, 'nav-parent': a.navParent, 'nav-child': a.navChild,
        'add-sibling': a.addSibling, 'add-child': a.addChild, 'edit': a.beginEdit,
        'delete': a.deleteSelected, 'move-up': a.moveUp, 'move-down': a.moveDown,
        'indent': a.indent, 'outdent': a.outdent, 'toggle-collapse': a.toggleCollapse,
        'extend-up': a.extendUp, 'extend-down': a.extendDown, 'undo': a.undo, 'redo': a.redo,
      };
      map[action]?.();
    },
  };
});
```

- [ ] **Step 5: テストが通ることを確認**

Run: `cd frontend && npx vitest run src/features/mindmap/model/store.test.ts`
Expected: PASS（4 ケース）。

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: マインドマップ状態ストア（選択・編集・履歴）を実装"
```

---

## Task 7: 初期ノードテンプレート

**Files:**
- Create: `frontend/src/features/seed/requirements-seed.json`
- Create: `frontend/src/features/seed/load-seed.ts`
- Test: `frontend/src/features/seed/load-seed.test.ts`

**Interfaces:**
- Consumes: `MindmapDoc`（types.ts）
- Produces:
  - `interface SeedNode { text: string; children?: SeedNode[]; }`
  - `loadSeed(projectName: string, idGen: () => string): MindmapDoc` — seed（ネスト構造）を `MindmapDoc`（フラット）へ変換。root の text は projectName。

- [ ] **Step 1: seed 定義を作る**

`frontend/src/features/seed/requirements-seed.json`（設計書セクション9の15カテゴリ。各カテゴリに確認観点を子として配置）:

```json
{
  "children": [
    { "text": "基本情報", "children": [{ "text": "目的" }, { "text": "背景" }] },
    { "text": "スコープ", "children": [{ "text": "含む" }, { "text": "含まない" }] },
    { "text": "主要ユーザー・関係者", "children": [{ "text": "誰が使うか" }, { "text": "想定人数" }, { "text": "役割" }] },
    { "text": "成功条件・KPI" },
    { "text": "ドメイン種別（internal-tool / saas / btoc）" },
    { "text": "機能要件", "children": [{ "text": "主要機能" }, { "text": "Phase 1 候補" }] },
    { "text": "非機能要件", "children": [{ "text": "性能" }, { "text": "可用性" }, { "text": "セキュリティ" }, { "text": "拡張性" }, { "text": "保守性" }] },
    { "text": "インフラ・環境", "children": [{ "text": "クラウド/オンプレ" }, { "text": "環境構成（local/dev/stg/prod）" }] },
    { "text": "使用規模", "children": [{ "text": "想定ユーザー数" }, { "text": "データ量" }, { "text": "トラフィック/ピーク" }] },
    { "text": "データ・エンティティ", "children": [{ "text": "主要エンティティ" }, { "text": "不変条件" }] },
    { "text": "認可・権限モデル（simple / rbac / abac）" },
    { "text": "マルチテナント要件（none / row_level / schema / database）" },
    { "text": "外部連携", "children": [{ "text": "外部API" }, { "text": "既存システム連携" }] },
    { "text": "制約・前提", "children": [{ "text": "予算" }, { "text": "期限" }, { "text": "技術制約" }, { "text": "法令・コンプラ" }] },
    { "text": "リスク・懸念" }
  ]
}
```

- [ ] **Step 2: 失敗するテストを書く**

`frontend/src/features/seed/load-seed.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { loadSeed } from './load-seed';

describe('loadSeed', () => {
  it('builds a flat MindmapDoc from the nested seed', () => {
    let i = 0;
    const idGen = () => `n${i++}`;
    const doc = loadSeed('my-project', idGen);
    expect(doc.nodes[doc.rootId].text).toBe('my-project');
    expect(doc.nodes[doc.rootId].parentId).toBeNull();
    // 15 個のトップカテゴリ
    expect(doc.nodes[doc.rootId].childrenIds).toHaveLength(15);
    // 親子リンクの整合
    for (const id of doc.nodes[doc.rootId].childrenIds) {
      expect(doc.nodes[id].parentId).toBe(doc.rootId);
    }
    // 「基本情報」に子が2つ
    const first = doc.nodes[doc.nodes[doc.rootId].childrenIds[0]];
    expect(first.text).toBe('基本情報');
    expect(first.childrenIds).toHaveLength(2);
    // 全ノードが status:'todo'
    expect(Object.values(doc.nodes).every((n) => n.status === 'todo')).toBe(true);
  });
});
```

- [ ] **Step 3: テストが失敗することを確認**

Run: `cd frontend && npx vitest run src/features/seed/load-seed.test.ts`
Expected: FAIL。

- [ ] **Step 4: 実装を書く**

`frontend/src/features/seed/load-seed.ts`:

```ts
import type { MindmapDoc, MindNode } from '../mindmap/model/types';
import seed from './requirements-seed.json';

export interface SeedNode {
  text: string;
  children?: SeedNode[];
}

export function loadSeed(projectName: string, idGen: () => string): MindmapDoc {
  const rootId = idGen();
  const nodes: Record<string, MindNode> = {
    [rootId]: { id: rootId, text: projectName, parentId: null, childrenIds: [], status: 'todo' },
  };
  const build = (parentId: string, children: SeedNode[]) => {
    for (const s of children) {
      const id = idGen();
      nodes[id] = { id, text: s.text, parentId, childrenIds: [], status: 'todo' };
      nodes[parentId].childrenIds.push(id);
      if (s.children) build(id, s.children);
    }
  };
  build(rootId, (seed as { children: SeedNode[] }).children);
  return { version: 1, projectName, rootId, nodes };
}
```

- [ ] **Step 5: JSON import を有効化**

`frontend/tsconfig.json` の `compilerOptions` に `"resolveJsonModule": true` があることを確認（create-next-app は既定で有効）。無ければ追加。

- [ ] **Step 6: テストが通ることを確認**

Run: `cd frontend && npx vitest run src/features/seed/load-seed.test.ts`
Expected: PASS（1 ケース）。

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: 要件確認の初期ノードテンプレートとローダを実装"
```

---

## Task 8: dagre 自動レイアウト

**Files:**
- Create: `frontend/src/features/mindmap/layout.ts`
- Test: `frontend/src/features/mindmap/layout.test.ts`

**Interfaces:**
- Consumes: `MindmapDoc`, `visibleNodeIds`（Task 3）
- Produces:
  - `interface FlowNodeData { label: string; status: NodeStatus; origin?: NodeOrigin; collapsed?: boolean; hasChildren: boolean; }`
  - `interface LaidOutNode { id: string; position: { x: number; y: number }; data: FlowNodeData; }`
  - `interface LaidOutEdge { id: string; source: string; target: string; }`
  - `layoutDoc(doc: MindmapDoc): { nodes: LaidOutNode[]; edges: LaidOutEdge[] }` — 折りたたみ配下は除外。左→右（`rankdir: 'LR'`）。

- [ ] **Step 1: 失敗するテストを書く**

`frontend/src/features/mindmap/layout.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import type { MindmapDoc } from './model/types';
import { layoutDoc } from './layout';

function doc(): MindmapDoc {
  return {
    version: 1, projectName: 't', rootId: 'root',
    nodes: {
      root: { id: 'root', text: 'r', parentId: null, childrenIds: ['a'], status: 'todo' },
      a: { id: 'a', text: 'A', parentId: 'root', childrenIds: ['a1'], status: 'decided' },
      a1: { id: 'a1', text: 'A1', parentId: 'a', childrenIds: [], status: 'todo' },
    },
  };
}

describe('layoutDoc', () => {
  it('produces one node per visible node and edges for parent links', () => {
    const { nodes, edges } = layoutDoc(doc());
    expect(nodes.map((n) => n.id).sort()).toEqual(['a', 'a1', 'root']);
    expect(edges).toEqual([
      { id: 'root-a', source: 'root', target: 'a' },
      { id: 'a-a1', source: 'a', target: 'a1' },
    ]);
    expect(nodes.every((n) => typeof n.position.x === 'number')).toBe(true);
    expect(nodes.find((n) => n.id === 'a')?.data.status).toBe('decided');
    expect(nodes.find((n) => n.id === 'a')?.data.hasChildren).toBe(true);
  });

  it('excludes collapsed descendants', () => {
    const d = doc(); d.nodes.a.collapsed = true;
    const { nodes } = layoutDoc(d);
    expect(nodes.map((n) => n.id).sort()).toEqual(['a', 'root']);
  });
});
```

- [ ] **Step 2: テストが失敗することを確認**

Run: `cd frontend && npx vitest run src/features/mindmap/layout.test.ts`
Expected: FAIL。

- [ ] **Step 3: 実装を書く**

`frontend/src/features/mindmap/layout.ts`:

```ts
import dagre from 'dagre';
import type { MindmapDoc, NodeStatus, NodeOrigin } from './model/types';
import { visibleNodeIds } from './model/selectors';

export interface FlowNodeData {
  label: string;
  status: NodeStatus;
  origin?: NodeOrigin;
  collapsed?: boolean;
  hasChildren: boolean;
}
export interface LaidOutNode {
  id: string;
  position: { x: number; y: number };
  data: FlowNodeData;
}
export interface LaidOutEdge { id: string; source: string; target: string; }

const NODE_W = 220;
const NODE_H = 48;

export function layoutDoc(doc: MindmapDoc): { nodes: LaidOutNode[]; edges: LaidOutEdge[] } {
  const visible = new Set(visibleNodeIds(doc));
  const g = new dagre.graphlib.Graph();
  g.setGraph({ rankdir: 'LR', nodesep: 24, ranksep: 80 });
  g.setDefaultEdgeLabel(() => ({}));

  const edges: LaidOutEdge[] = [];
  for (const id of visible) {
    g.setNode(id, { width: NODE_W, height: NODE_H });
  }
  for (const id of visible) {
    const node = doc.nodes[id];
    if (node.parentId && visible.has(node.parentId)) {
      g.setEdge(node.parentId, id);
      edges.push({ id: `${node.parentId}-${id}`, source: node.parentId, target: id });
    }
  }
  dagre.layout(g);

  const nodes: LaidOutNode[] = [];
  for (const id of visible) {
    const node = doc.nodes[id];
    const p = g.node(id);
    nodes.push({
      id,
      position: { x: p.x - NODE_W / 2, y: p.y - NODE_H / 2 },
      data: {
        label: node.text,
        status: node.status,
        origin: node.origin,
        collapsed: node.collapsed,
        hasChildren: node.childrenIds.length > 0,
      },
    });
  }
  return { nodes, edges };
}
```

- [ ] **Step 4: テストが通ることを確認**

Run: `cd frontend && npx vitest run src/features/mindmap/layout.test.ts`
Expected: PASS（2 ケース）。

> 注: エッジ順序は `visibleNodeIds` の前順DFSに従うため決定的（root→a→a1）。

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: dagre による自動レイアウトを実装"
```

---

## Task 9: ノード部品と React Flow キャンバス

**Files:**
- Create: `frontend/src/features/mindmap/NodeCard.tsx`
- Create: `frontend/src/features/mindmap/NodeCard.module.css`
- Create: `frontend/src/features/mindmap/MindmapCanvas.tsx`
- Test: `frontend/src/features/mindmap/NodeCard.test.tsx`

**Interfaces:**
- Consumes: `FlowNodeData`（Task 8）, `useMindmapStore`（Task 6）
- Produces:
  - `NodeCard`（React Flow のカスタムノード。props: `{ id: string; data: FlowNodeData; selected: boolean }`）— 編集中は `<input>` を表示し、確定時に `commitEdit` を呼ぶ。
  - `MindmapCanvas`（`useMindmapStore` を購読し `layoutDoc` の結果を `<ReactFlow>` に渡す。ノードクリックで `selectedId` 更新）。

- [ ] **Step 1: 失敗するテストを書く**

`frontend/src/features/mindmap/NodeCard.test.tsx`:

```tsx
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NodeCard } from './NodeCard';
import { useMindmapStore } from './model/store';
import type { MindmapDoc } from './model/types';

function doc(): MindmapDoc {
  return {
    version: 1, projectName: 't', rootId: 'root',
    nodes: { root: { id: 'root', text: 'Hello', parentId: null, childrenIds: [], status: 'todo' } },
  };
}

describe('NodeCard', () => {
  beforeEach(() => useMindmapStore.getState().loadDoc(doc()));

  it('renders the label in nav mode', () => {
    render(<NodeCard id="root" data={{ label: 'Hello', status: 'todo', hasChildren: false }} selected />);
    expect(screen.getByText('Hello')).toBeInTheDocument();
  });

  it('shows an input while editing and commits on Enter', async () => {
    useMindmapStore.setState({ selectedId: 'root', editingId: 'root' });
    render(<NodeCard id="root" data={{ label: 'Hello', status: 'todo', hasChildren: false }} selected />);
    const input = screen.getByRole('textbox');
    await userEvent.clear(input);
    await userEvent.type(input, 'World{Enter}');
    expect(useMindmapStore.getState().doc.nodes.root.text).toBe('World');
    expect(useMindmapStore.getState().editingId).toBeNull();
  });
});
```

- [ ] **Step 2: テストが失敗することを確認**

Run: `cd frontend && npx vitest run src/features/mindmap/NodeCard.test.tsx`
Expected: FAIL。

- [ ] **Step 3: NodeCard を実装**

`frontend/src/features/mindmap/NodeCard.module.css`:

```css
.card { min-width: 200px; padding: 8px 12px; border-radius: 8px; border: 2px solid #cbd5e1; background: #fff; font-size: 14px; }
.selected { border-color: #2563eb; box-shadow: 0 0 0 2px rgba(37,99,235,.3); }
.todo { border-left: 6px solid #f59e0b; }
.decided { border-left: 6px solid #16a34a; }
.na { border-left: 6px solid #94a3b8; opacity: .7; }
.ai { background: #eef2ff; }
.input { width: 100%; font-size: 14px; border: none; outline: none; }
```

`frontend/src/features/mindmap/NodeCard.tsx`:

```tsx
'use client';
import { useEffect, useRef, useState } from 'react';
import { Handle, Position } from '@xyflow/react';
import type { FlowNodeData } from './layout';
import { useMindmapStore } from './model/store';
import styles from './NodeCard.module.css';

export function NodeCard({ id, data, selected }: { id: string; data: FlowNodeData; selected: boolean }) {
  const editingId = useMindmapStore((s) => s.editingId);
  const commitEdit = useMindmapStore((s) => s.commitEdit);
  const editing = editingId === id;
  const [text, setText] = useState(data.label);
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => { if (editing) { setText(data.label); ref.current?.focus(); ref.current?.select(); } }, [editing, data.label]);

  const cls = [styles.card, styles[data.status], selected ? styles.selected : '', data.origin === 'ai' ? styles.ai : ''].join(' ');

  return (
    <div className={cls}>
      <Handle type="target" position={Position.Left} />
      {editing ? (
        <input
          ref={ref}
          className={styles.input}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === 'Escape') { e.stopPropagation(); commitEdit(text); }
          }}
          onBlur={() => commitEdit(text)}
        />
      ) : (
        <span>{data.collapsed && data.hasChildren ? '▸ ' : ''}{data.label}</span>
      )}
      <Handle type="source" position={Position.Right} />
    </div>
  );
}
```

- [ ] **Step 4: テストが通ることを確認**

Run: `cd frontend && npx vitest run src/features/mindmap/NodeCard.test.tsx`
Expected: PASS（2 ケース）。

- [ ] **Step 5: MindmapCanvas を実装**

`frontend/src/features/mindmap/MindmapCanvas.tsx`:

```tsx
'use client';
import { useMemo } from 'react';
import { ReactFlow, Background, MiniMap, Controls, type NodeProps } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useMindmapStore } from './model/store';
import { layoutDoc, type FlowNodeData } from './layout';
import { NodeCard } from './NodeCard';

const nodeTypes = {
  mind: (p: NodeProps) => (
    <NodeCard id={p.id} data={p.data as unknown as FlowNodeData} selected={!!p.selected} />
  ),
};

export function MindmapCanvas() {
  const doc = useMindmapStore((s) => s.doc);
  const selectedId = useMindmapStore((s) => s.selectedId);
  const setSelected = (id: string) => useMindmapStore.setState({ selectedId: id });

  const { nodes, edges } = useMemo(() => {
    const laid = layoutDoc(doc);
    return {
      nodes: laid.nodes.map((n) => ({
        id: n.id, type: 'mind', position: n.position, data: n.data, selected: n.id === selectedId,
      })),
      edges: laid.edges.map((e) => ({ ...e })),
    };
  }, [doc, selectedId]);

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      onNodeClick={(_, n) => setSelected(n.id)}
      fitView
      proOptions={{ hideAttribution: true }}
    >
      <Background />
      <MiniMap />
      <Controls />
    </ReactFlow>
  );
}
```

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: ノード部品と React Flow キャンバスを実装"
```

---

## Task 10: キーボードフックとエディタ組み立て

**Files:**
- Create: `frontend/src/features/mindmap/use-keyboard.ts`
- Create: `frontend/src/features/mindmap/MindmapEditor.tsx`
- Test: `frontend/src/features/mindmap/MindmapEditor.test.tsx`

**Interfaces:**
- Consumes: `resolveBinding`（Task 5）, `useMindmapStore`（Task 6）, `MindmapCanvas`（Task 9）
- Produces:
  - `useKeyboard(opts: { onHelp: () => void; onPalette: () => void; onSave: () => void; onExport: () => void }): void` — window keydown を購読し、`editingId` の有無で mode を決め `resolveBinding` の結果を dispatch。`edit`/`help`/`palette`/`save`/`export` はコールバックへ。
  - `MindmapEditor`（キャンバス＋フック＋ショートカットオーバーレイ制御を組み立てる client component）。

- [ ] **Step 1: 失敗するテストを書く**

`frontend/src/features/mindmap/MindmapEditor.test.tsx`:

```tsx
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MindmapEditor } from './MindmapEditor';
import { useMindmapStore } from './model/store';
import type { MindmapDoc } from './model/types';

// React Flow は jsdom で計測できないため、キャンバスをスタブ化
vi.mock('./MindmapCanvas', () => ({ MindmapCanvas: () => <div data-testid="canvas" /> }));

function doc(): MindmapDoc {
  return {
    version: 1, projectName: 't', rootId: 'root',
    nodes: {
      root: { id: 'root', text: 'r', parentId: null, childrenIds: ['a'], status: 'todo' },
      a: { id: 'a', text: 'A', parentId: 'root', childrenIds: [], status: 'todo' },
    },
  };
}

describe('MindmapEditor keyboard', () => {
  beforeEach(() => useMindmapStore.getState().loadDoc(doc()));

  it('Tab adds a child to the selected node', async () => {
    useMindmapStore.setState({ selectedId: 'a', editingId: null });
    render(<MindmapEditor />);
    await userEvent.keyboard('{Tab}');
    expect(useMindmapStore.getState().doc.nodes.a.childrenIds).toHaveLength(1);
  });

  it('Enter adds a sibling', async () => {
    useMindmapStore.setState({ selectedId: 'a', editingId: null });
    render(<MindmapEditor />);
    await userEvent.keyboard('{Enter}');
    expect(useMindmapStore.getState().doc.nodes.root.childrenIds).toHaveLength(2);
  });

  it('? opens the shortcuts overlay', async () => {
    useMindmapStore.setState({ selectedId: 'root', editingId: null });
    const { findByRole } = render(<MindmapEditor />);
    await userEvent.keyboard('?');
    expect(await findByRole('dialog')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: テストが失敗することを確認**

Run: `cd frontend && npx vitest run src/features/mindmap/MindmapEditor.test.tsx`
Expected: FAIL。

- [ ] **Step 3: use-keyboard を実装**

`frontend/src/features/mindmap/use-keyboard.ts`:

```ts
'use client';
import { useEffect } from 'react';
import { resolveBinding } from './keymap';
import { useMindmapStore } from './model/store';

interface Callbacks {
  onHelp: () => void;
  onPalette: () => void;
  onSave: () => void;
  onExport: () => void;
}

export function useKeyboard(cb: Callbacks): void {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const editingId = useMindmapStore.getState().editingId;
      const mode = editingId ? 'edit' : 'nav';
      // 編集中の入力欄は NodeCard 内で処理するため、ここでは nav のみ扱う
      if (mode === 'edit') return;
      const binding = resolveBinding(e, mode);
      if (!binding) return;
      e.preventDefault();
      switch (binding.action) {
        case 'help': cb.onHelp(); return;
        case 'palette': cb.onPalette(); return;
        case 'save': cb.onSave(); return;
        case 'export': cb.onExport(); return;
        case 'edit': useMindmapStore.getState().beginEdit(); return;
        default: useMindmapStore.getState().dispatch(binding.action);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [cb]);
}
```

- [ ] **Step 4: MindmapEditor を実装**

`frontend/src/features/mindmap/MindmapEditor.tsx`:

```tsx
'use client';
import { useCallback, useState } from 'react';
import { MindmapCanvas } from './MindmapCanvas';
import { useKeyboard } from './use-keyboard';
import { ShortcutsOverlay } from '@/features/shortcuts/ShortcutsOverlay';

export function MindmapEditor() {
  const [showHelp, setShowHelp] = useState(false);

  useKeyboard({
    onHelp: useCallback(() => setShowHelp(true), []),
    onPalette: useCallback(() => { /* Phase C で実装 */ }, []),
    onSave: useCallback(() => { /* Task 12 で配線 */ }, []),
    onExport: useCallback(() => { /* Phase B で実装 */ }, []),
  });

  return (
    <div style={{ width: '100vw', height: '100vh' }}>
      <MindmapCanvas />
      {showHelp && <ShortcutsOverlay onClose={() => setShowHelp(false)} />}
    </div>
  );
}
```

> 注: Task 11 で `ShortcutsOverlay` を作成する。Task 11 完了までこのファイルは型エラーになるため、Task 11 と続けて実施し、まとめてテストする。

- [ ] **Step 5: Task 11 完了後にテストが通ることを確認**

Run: `cd frontend && npx vitest run src/features/mindmap/MindmapEditor.test.tsx`
Expected: PASS（3 ケース）。

- [ ] **Step 6: Commit（Task 11 とまとめて可）**

```bash
git add -A
git commit -m "feat: キーボードフックとエディタ組み立てを実装"
```

---

## Task 11: ショートカット参照オーバーレイ

**Files:**
- Create: `frontend/src/features/shortcuts/ShortcutsOverlay.tsx`
- Create: `frontend/src/features/shortcuts/ShortcutsOverlay.module.css`
- Test: `frontend/src/features/shortcuts/ShortcutsOverlay.test.tsx`

**Interfaces:**
- Consumes: `keymap`（Task 5・単一の正）
- Produces: `ShortcutsOverlay({ onClose }: { onClose: () => void })` — keymap をグループ別に一覧表示するモーダル（`role="dialog"`）。Esc で閉じる。

- [ ] **Step 1: 失敗するテストを書く**

`frontend/src/features/shortcuts/ShortcutsOverlay.test.tsx`:

```tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ShortcutsOverlay } from './ShortcutsOverlay';
import { keymap } from '@/features/mindmap/keymap';

describe('ShortcutsOverlay', () => {
  it('lists every keymap description (single source of truth)', () => {
    render(<ShortcutsOverlay onClose={() => {}} />);
    for (const b of keymap) {
      expect(screen.getAllByText(b.description).length).toBeGreaterThan(0);
    }
  });
  it('closes on Escape', async () => {
    const onClose = vi.fn();
    render(<ShortcutsOverlay onClose={onClose} />);
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: テストが失敗することを確認**

Run: `cd frontend && npx vitest run src/features/shortcuts/ShortcutsOverlay.test.tsx`
Expected: FAIL。

- [ ] **Step 3: 実装を書く**

`frontend/src/features/shortcuts/ShortcutsOverlay.module.css`:

```css
.backdrop { position: fixed; inset: 0; background: rgba(0,0,0,.4); display: flex; align-items: center; justify-content: center; z-index: 50; }
.panel { background: #fff; border-radius: 12px; padding: 24px; max-height: 80vh; overflow: auto; width: min(720px, 90vw); }
.group { margin-bottom: 16px; }
.groupTitle { font-weight: 700; margin-bottom: 8px; }
.row { display: flex; justify-content: space-between; padding: 4px 0; border-bottom: 1px solid #f1f5f9; }
.combo { font-family: monospace; background: #f1f5f9; border-radius: 4px; padding: 0 6px; }
```

`frontend/src/features/shortcuts/ShortcutsOverlay.tsx`:

```tsx
'use client';
import { useEffect, useMemo } from 'react';
import { keymap } from '@/features/mindmap/keymap';
import styles from './ShortcutsOverlay.module.css';

export function ShortcutsOverlay({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); onClose(); } };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  const groups = useMemo(() => {
    const m = new Map<string, typeof keymap>();
    for (const b of keymap) {
      const arr = m.get(b.group) ?? [];
      arr.push(b);
      m.set(b.group, arr);
    }
    return [...m.entries()];
  }, []);

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div className={styles.panel} role="dialog" aria-label="ショートカット一覧" onClick={(e) => e.stopPropagation()}>
        <h2>キーボードショートカット</h2>
        {groups.map(([group, items]) => (
          <div key={group} className={styles.group}>
            <div className={styles.groupTitle}>{group}</div>
            {items.map((b) => (
              <div key={`${b.action}-${b.combo}`} className={styles.row}>
                <span>{b.description}</span>
                <span className={styles.combo}>{b.combo === ' ' ? 'Space' : b.combo}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Task 10 + 11 のテストが通ることを確認**

Run: `cd frontend && npx vitest run src/features/shortcuts src/features/mindmap/MindmapEditor.test.tsx`
Expected: PASS（Overlay 2 + Editor 3）。

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: keymap から生成するショートカット参照ページを実装"
```

---

## Task 12: 永続化 API と読込/保存の配線

**Files:**
- Create: `frontend/src/app/api/mindmap/route.ts`
- Create: `frontend/src/lib/mindmap-client.ts`
- Create: `frontend/src/app/page.tsx`
- Test: `frontend/src/lib/mindmap-client.test.ts`

**Interfaces:**
- Consumes: `MindmapDoc`, `loadSeed`, `useMindmapStore`
- Produces:
  - API `GET /api/mindmap` → 保存済み doc、無ければ 404。`PUT /api/mindmap`（body: `MindmapDoc`）→ `data/mindmap.json` へ保存。
  - `mindmap-client.ts`: `fetchDoc(): Promise<MindmapDoc | null>`, `saveDoc(doc): Promise<void>`
  - `page.tsx`: 起動時に `fetchDoc()`、無ければ `loadSeed`。`onSave` を `saveDoc` に配線。

- [ ] **Step 1: API ルートを実装**

`frontend/src/app/api/mindmap/route.ts`:

```ts
import { NextResponse } from 'next/server';
import { promises as fs } from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.join(process.cwd(), 'data');
const FILE = path.join(DATA_DIR, 'mindmap.json');

export async function GET() {
  try {
    const raw = await fs.readFile(FILE, 'utf-8');
    return NextResponse.json(JSON.parse(raw));
  } catch {
    return NextResponse.json({ error: 'not found' }, { status: 404 });
  }
}

export async function PUT(req: Request) {
  const body = await req.json();
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(FILE, JSON.stringify(body, null, 2), 'utf-8');
  return NextResponse.json({ ok: true });
}
```

- [ ] **Step 2: クライアントの失敗するテストを書く**

`frontend/src/lib/mindmap-client.test.ts`:

```ts
import { describe, it, expect, vi, afterEach } from 'vitest';
import { fetchDoc, saveDoc } from './mindmap-client';
import type { MindmapDoc } from '@/features/mindmap/model/types';

const doc: MindmapDoc = {
  version: 1, projectName: 't', rootId: 'root',
  nodes: { root: { id: 'root', text: 'r', parentId: null, childrenIds: [], status: 'todo' } },
};

afterEach(() => vi.restoreAllMocks());

describe('mindmap-client', () => {
  it('fetchDoc returns null on 404', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 404 })));
    expect(await fetchDoc()).toBeNull();
  });
  it('fetchDoc returns doc on 200', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(doc), { status: 200 })));
    expect((await fetchDoc())?.rootId).toBe('root');
  });
  it('saveDoc PUTs the document', async () => {
    const f = vi.fn(async () => new Response('{"ok":true}', { status: 200 }));
    vi.stubGlobal('fetch', f);
    await saveDoc(doc);
    expect(f).toHaveBeenCalledWith('/api/mindmap', expect.objectContaining({ method: 'PUT' }));
  });
});
```

- [ ] **Step 3: テストが失敗することを確認**

Run: `cd frontend && npx vitest run src/lib/mindmap-client.test.ts`
Expected: FAIL。

- [ ] **Step 4: クライアントを実装**

`frontend/src/lib/mindmap-client.ts`:

```ts
import type { MindmapDoc } from '@/features/mindmap/model/types';

export async function fetchDoc(): Promise<MindmapDoc | null> {
  const res = await fetch('/api/mindmap');
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`fetchDoc failed: ${res.status}`);
  return (await res.json()) as MindmapDoc;
}

export async function saveDoc(doc: MindmapDoc): Promise<void> {
  const res = await fetch('/api/mindmap', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(doc),
  });
  if (!res.ok) throw new Error(`saveDoc failed: ${res.status}`);
}
```

- [ ] **Step 5: テストが通ることを確認**

Run: `cd frontend && npx vitest run src/lib/mindmap-client.test.ts`
Expected: PASS（3 ケース）。

- [ ] **Step 6: page.tsx を実装（起動時ロード＋保存配線）**

`frontend/src/app/page.tsx`:

```tsx
'use client';
import { useEffect, useState } from 'react';
import { MindmapEditor } from '@/features/mindmap/MindmapEditor';
import { useMindmapStore } from '@/features/mindmap/model/store';
import { fetchDoc, saveDoc } from '@/lib/mindmap-client';
import { loadSeed } from '@/features/seed/load-seed';
import { newId } from '@/lib/id';

export default function Page() {
  const [ready, setReady] = useState(false);
  const loadDoc = useMindmapStore((s) => s.loadDoc);

  useEffect(() => {
    (async () => {
      const existing = await fetchDoc();
      loadDoc(existing ?? loadSeed('new-project', newId));
      setReady(true);
    })();
  }, [loadDoc]);

  // 変更を自動保存（デバウンス）
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | null = null;
    const unsub = useMindmapStore.subscribe((s) => {
      if (t) clearTimeout(t);
      const doc = s.doc;
      t = setTimeout(() => { void saveDoc(doc); }, 500);
    });
    return () => { if (t) clearTimeout(t); unsub(); };
  }, []);

  if (!ready) return <div style={{ padding: 24 }}>読み込み中…</div>;
  return <MindmapEditor />;
}
```

> `onSave` の手動保存も配線する場合は `MindmapEditor` の `onSave` を `() => void saveDoc(useMindmapStore.getState().doc)` に更新する。自動保存があるため任意。

- [ ] **Step 7: 手動確認（開発サーバ）**

Run: `cd frontend && npm run dev`
Expected: http://localhost:3000 で初期テンプレート（15カテゴリ）が表示される。Enter/Tab でノード追加、F2 で編集、`?` でショートカット表示。リロードしても内容が保持される（`frontend/data/mindmap.json` が生成される）。

- [ ] **Step 8: data/ を gitignore に追加**

ルート `.gitignore` に追記:

```
# マインドマップ作業ファイル
frontend/data/
```

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "feat: 作業ファイルの保存/読込と初期ロードを配線"
```

---

## Task 13: E2E（Playwright）

**Files:**
- Create: `frontend/e2e/editor.spec.ts`

**Interfaces:**
- Consumes: 実行中のアプリ（`playwright.config.ts` の webServer が `npm run dev` を起動）

- [ ] **Step 1: E2E テストを書く**

`frontend/e2e/editor.spec.ts`:

```ts
import { test, expect } from '@playwright/test';

test('キーボードでノードを追加し編集できる', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('new-project')).toBeVisible();

  // ルートを選択して子を追加 → 即編集
  await page.getByText('new-project').click();
  await page.keyboard.press('Tab');
  await page.keyboard.type('新しい観点');
  await page.keyboard.press('Enter');
  await expect(page.getByText('新しい観点')).toBeVisible();

  // ショートカット参照が開く
  await page.keyboard.press('?');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
});
```

- [ ] **Step 2: E2E を実行**

Run: `cd frontend && npm run test:e2e`
Expected: PASS（1 test）。

> 注: 既存の `frontend/data/mindmap.json` があるとルート名が `new-project` にならない場合がある。E2E 実行前に `rm -f frontend/data/mindmap.json` で初期状態にする。

- [ ] **Step 3: 全テスト・Lint を緑にする**

Run: `cd frontend && npm test && npm run lint`
Expected: 全 PASS、Lint エラーなし。

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "test: エディタの E2E を追加"
```

---

## Phase A 完了時の状態

- キーボードのみで木構造マインドマップを作成・編集・移動できる。
- 起動時に要件確認の初期テンプレート（15カテゴリ）が展開される。
- `?` でショートカット参照ページが開く（keymap と常に一致）。
- 作業内容は `frontend/data/mindmap.json` に自動保存され、リロードで復元される。
- Undo/Redo が全操作で効く。

## 次フェーズ（別計画で作成）

- **Phase B:** requirements.md 出力（ツリー→Markdown）＋ base~ の `/kickoff` 拡張（本コピー＆デスクトップ原本）。
- **Phase C:** AI操作（次に決める内容の提案 / 漏れ確認 / 統合 / 分割 / 修正）を `claude -p` 連携で実装。`Mod+K` のコマンドパレットに接続。

## Self-Review メモ

- 設計書の各要素との対応: データモデル(Task2) / 操作モデル・キーボード(Task2,3,5,6,10) / 自動レイアウト(Task8) / 描画(Task9) / ショートカット参照(Task11) / 初期テンプレ(Task7) / 永続化(Task12) / テスト戦略(全タスク TDD + Task13 E2E)。requirements.md 出力・/kickoff 連携・AI操作は Phase B/C（本計画のスコープ外）と明記済み。
- プレースホルダ無し。UI 側の未配線箇所（onPalette/onExport）は「Phase C/B で実装」と役割を明記し、Phase A のテスト対象からは外している。
- 型整合: `MindmapDoc`/`MindNode`/`ActionId`/`FlowNodeData`/`layoutDoc`/`loadSeed`/`resolveBinding`/`useMindmapStore` は全タスクで同一シグネチャを使用。
