# Vercel完結版 Phase 1: localStorage永続化 + マルチプロジェクト Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** サーバFS永続化を localStorage に置き換え、複数プロジェクト（マップ）をサイドバーで管理できるようにし、左上に常時ショートカットヒントを表示する。

**Architecture:** localStorage をデータ源とする薄い storage 層（`lib/storage/*`）を新設。プロジェクト索引＋プロジェクト別 doc を保存。projects 用 zustand store がサイドバーUIを駆動し、`page.tsx` が「起動時の移行 → アクティブprojectの doc を既存 mindmap store にロード → 変更を localStorage へ自動保存」を配線する。AI・エクスポートは現行のまま（Phase 2/3 で対応）。

**Tech Stack:** Next.js 16 (App Router / CSR), React 19, zustand 5, zod 4, Vitest 4 + Testing Library。

## Global Constraints

- Next.js は破壊的変更版。API ルート等は **既存 `src/app/api/*/route.ts` のパターンに倣う**（`export async function GET/POST` + `NextResponse.json`）。新規APIは作らない（Phase 1では既存GETのみ利用）。
- 永続化は **localStorage のみ**。サーバFSへは書かない。
- 型は既存を再利用: `MindmapDoc`/`MindNode`（`features/mindmap/model/types`）、`MindmapDocSchema`（同 `model/schema`）、`SeedNode`（`features/seed/load-seed`）。
- 非決定値（時刻・ID）は **引数注入**（`now: string` ISO、`id: string`）。storage 層は注入値に対し純粋。
- TDD 厳守（失敗するテスト→最小実装→パス）。1ステップ=1アクション。頻繁にcommit。
- localStorage キーは `mindmap.` 接頭辞で統一。
- 既存96テストは壊さない（`saveDoc` 削除に伴うテスト更新は本plan内で行う）。

---

### Task 1: localStorage JSONヘルパ（SSR安全）

**Files:**
- Create: `frontend/src/lib/storage/local-store.ts`
- Test: `frontend/src/lib/storage/local-store.test.ts`

**Interfaces:**
- Produces:
  - `readJSON<T>(key: string): T | null`
  - `writeJSON(key: string, value: unknown): void`
  - `removeKey(key: string): void`

- [ ] **Step 1: 失敗するテストを書く**

```ts
// frontend/src/lib/storage/local-store.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import { readJSON, writeJSON, removeKey } from './local-store';

describe('local-store', () => {
  beforeEach(() => localStorage.clear());

  it('writeJSON した値を readJSON で取り出せる', () => {
    writeJSON('mindmap.test', { a: 1, b: ['x'] });
    expect(readJSON<{ a: number; b: string[] }>('mindmap.test')).toEqual({ a: 1, b: ['x'] });
  });

  it('未設定キーは null', () => {
    expect(readJSON('mindmap.missing')).toBeNull();
  });

  it('壊れたJSONは null（例外を投げない）', () => {
    localStorage.setItem('mindmap.broken', '{not json');
    expect(readJSON('mindmap.broken')).toBeNull();
  });

  it('removeKey で消える', () => {
    writeJSON('mindmap.test', 1);
    removeKey('mindmap.test');
    expect(readJSON('mindmap.test')).toBeNull();
  });
});
```

- [ ] **Step 2: テスト実行で失敗を確認**

Run: `cd frontend && npx vitest run src/lib/storage/local-store.test.ts`
Expected: FAIL（`Cannot find module './local-store'`）

- [ ] **Step 3: 最小実装**

```ts
// frontend/src/lib/storage/local-store.ts
// localStorage への型付き JSON 読み書き（SSR/未対応環境では安全に no-op / null）。
export function readJSON<T>(key: string): T | null {
  if (typeof localStorage === 'undefined') return null;
  const raw = localStorage.getItem(key);
  if (raw === null) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function writeJSON(key: string, value: unknown): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(key, JSON.stringify(value));
}

export function removeKey(key: string): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.removeItem(key);
}
```

- [ ] **Step 4: テスト実行でパスを確認**

Run: `cd frontend && npx vitest run src/lib/storage/local-store.test.ts`
Expected: PASS（4件）

- [ ] **Step 5: commit**

```bash
git add frontend/src/lib/storage/local-store.ts frontend/src/lib/storage/local-store.test.ts
git commit -m "feat(storage): SSR安全な localStorage JSON ヘルパ"
```

---

### Task 2: 編集可能テンプレート（seed の template 化 + storage）

**Files:**
- Modify: `frontend/src/features/seed/load-seed.ts`
- Create: `frontend/src/lib/storage/template.ts`
- Test: `frontend/src/features/seed/load-seed.test.ts`（既存を更新）
- Test: `frontend/src/lib/storage/template.test.ts`

**Interfaces:**
- Consumes: `readJSON`/`writeJSON`/`removeKey`（Task 1）
- Produces:
  - `load-seed.ts`: `DEFAULT_TEMPLATE: SeedNode[]`、`loadSeed(projectName: string, idGen: () => string, template?: SeedNode[]): MindmapDoc`
  - `template.ts`: `getTemplate(): SeedNode[]`、`setTemplate(t: SeedNode[]): void`、`resetTemplate(): void`

- [ ] **Step 1: load-seed の失敗テストを書く（template 引数）**

既存 `frontend/src/features/seed/load-seed.test.ts` に追記:

```ts
import { loadSeed, DEFAULT_TEMPLATE } from './load-seed';

describe('loadSeed template 引数', () => {
  const ids = () => {
    let n = 0;
    return () => `id${n++}`;
  };

  it('template 未指定なら DEFAULT_TEMPLATE を使う（15カテゴリ）', () => {
    const doc = loadSeed('proj', ids());
    const root = doc.nodes[doc.rootId];
    expect(root.childrenIds.length).toBe(DEFAULT_TEMPLATE.length);
    expect(DEFAULT_TEMPLATE.length).toBe(15);
  });

  it('渡した template のトップレベル件数が root の子になる', () => {
    const doc = loadSeed('proj', ids(), [{ text: 'A' }, { text: 'B', children: [{ text: 'b1' }] }]);
    const root = doc.nodes[doc.rootId];
    expect(root.childrenIds.length).toBe(2);
    const b = doc.nodes[root.childrenIds[1]];
    expect(b.text).toBe('B');
    expect(doc.nodes[b.childrenIds[0]].text).toBe('b1');
  });
});
```

- [ ] **Step 2: テスト実行で失敗を確認**

Run: `cd frontend && npx vitest run src/features/seed/load-seed.test.ts`
Expected: FAIL（`DEFAULT_TEMPLATE` 未エクスポート / 3引数未対応）

- [ ] **Step 3: load-seed.ts を修正**

```ts
// frontend/src/features/seed/load-seed.ts
import type { MindmapDoc, MindNode } from '../mindmap/model/types';
import seed from './requirements-seed.json';

export interface SeedNode {
  text: string;
  children?: SeedNode[];
}

// 同梱の既定テンプレ（15カテゴリ）。編集可能テンプレの初期値。
export const DEFAULT_TEMPLATE: SeedNode[] = (seed as { children: SeedNode[] }).children;

export function loadSeed(
  projectName: string,
  idGen: () => string,
  template: SeedNode[] = DEFAULT_TEMPLATE,
): MindmapDoc {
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
  build(rootId, template);
  return { version: 1, projectName, rootId, nodes };
}
```

- [ ] **Step 4: template.ts の失敗テストを書く**

```ts
// frontend/src/lib/storage/template.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import { getTemplate, setTemplate, resetTemplate } from './template';
import { DEFAULT_TEMPLATE } from '@/features/seed/load-seed';

describe('template storage', () => {
  beforeEach(() => localStorage.clear());

  it('未設定なら DEFAULT_TEMPLATE を返す', () => {
    expect(getTemplate()).toEqual(DEFAULT_TEMPLATE);
  });

  it('setTemplate した内容を返す', () => {
    setTemplate([{ text: 'X' }]);
    expect(getTemplate()).toEqual([{ text: 'X' }]);
  });

  it('resetTemplate で既定へ戻る', () => {
    setTemplate([{ text: 'X' }]);
    resetTemplate();
    expect(getTemplate()).toEqual(DEFAULT_TEMPLATE);
  });
});
```

- [ ] **Step 5: テスト実行で失敗を確認**

Run: `cd frontend && npx vitest run src/lib/storage/template.test.ts`
Expected: FAIL（`Cannot find module './template'`）

- [ ] **Step 6: template.ts を実装**

```ts
// frontend/src/lib/storage/template.ts
import type { SeedNode } from '@/features/seed/load-seed';
import { DEFAULT_TEMPLATE } from '@/features/seed/load-seed';
import { readJSON, writeJSON, removeKey } from './local-store';

const KEY = 'mindmap.template';

export function getTemplate(): SeedNode[] {
  return readJSON<SeedNode[]>(KEY) ?? DEFAULT_TEMPLATE;
}

export function setTemplate(t: SeedNode[]): void {
  writeJSON(KEY, t);
}

export function resetTemplate(): void {
  removeKey(KEY);
}
```

- [ ] **Step 7: 全テスト実行でパスを確認**

Run: `cd frontend && npx vitest run src/features/seed/load-seed.test.ts src/lib/storage/template.test.ts`
Expected: PASS（既存＋新規）

- [ ] **Step 8: commit**

```bash
git add frontend/src/features/seed/load-seed.ts frontend/src/features/seed/load-seed.test.ts frontend/src/lib/storage/template.ts frontend/src/lib/storage/template.test.ts
git commit -m "feat(template): seed を編集可能テンプレ化し localStorage 保存を追加"
```

---

### Task 3: プロジェクト storage 層（索引 + doc CRUD）

**Files:**
- Create: `frontend/src/lib/storage/projects.ts`
- Test: `frontend/src/lib/storage/projects.test.ts`

**Interfaces:**
- Consumes: `readJSON`/`writeJSON`/`removeKey`（Task 1）、`MindmapDoc`（types）、`MindmapDocSchema`（schema）
- Produces:
  - `interface ProjectMeta { id: string; name: string; createdAt: string; updatedAt: string }`
  - `listProjects(): ProjectMeta[]`
  - `getActiveId(): string | null`
  - `setActiveId(id: string): void`
  - `loadProjectDoc(id: string): MindmapDoc | null`
  - `createProject(input: { id: string; name: string; doc: MindmapDoc; now: string }): ProjectMeta`
  - `saveProjectDoc(id: string, doc: MindmapDoc, now: string): void`
  - `renameProject(id: string, name: string, now: string): void`
  - `deleteProject(id: string): void`

- [ ] **Step 1: 失敗するテストを書く**

```ts
// frontend/src/lib/storage/projects.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import {
  listProjects, getActiveId, setActiveId, loadProjectDoc,
  createProject, saveProjectDoc, renameProject, deleteProject,
} from './projects';
import type { MindmapDoc } from '@/features/mindmap/model/types';

const docOf = (name: string): MindmapDoc => ({
  version: 1, projectName: name, rootId: 'r',
  nodes: { r: { id: 'r', text: name, parentId: null, childrenIds: [], status: 'todo' } },
});

describe('projects storage', () => {
  beforeEach(() => localStorage.clear());

  it('初期は空リスト・activeなし', () => {
    expect(listProjects()).toEqual([]);
    expect(getActiveId()).toBeNull();
  });

  it('createProject で索引と doc が保存される', () => {
    const meta = createProject({ id: 'p1', name: 'A', doc: docOf('A'), now: '2026-01-01T00:00:00Z' });
    expect(meta).toEqual({ id: 'p1', name: 'A', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' });
    expect(listProjects().map((p) => p.id)).toEqual(['p1']);
    expect(loadProjectDoc('p1')?.projectName).toBe('A');
  });

  it('壊れた doc は loadProjectDoc が null', () => {
    localStorage.setItem('mindmap.project.bad', '{"version":"x"}');
    expect(loadProjectDoc('bad')).toBeNull();
  });

  it('saveProjectDoc で updatedAt 更新', () => {
    createProject({ id: 'p1', name: 'A', doc: docOf('A'), now: '2026-01-01T00:00:00Z' });
    saveProjectDoc('p1', docOf('A2'), '2026-02-02T00:00:00Z');
    expect(loadProjectDoc('p1')?.projectName).toBe('A2');
    expect(listProjects()[0].updatedAt).toBe('2026-02-02T00:00:00Z');
  });

  it('renameProject で名前と updatedAt 更新', () => {
    createProject({ id: 'p1', name: 'A', doc: docOf('A'), now: '2026-01-01T00:00:00Z' });
    renameProject('p1', 'B', '2026-03-03T00:00:00Z');
    expect(listProjects()[0]).toMatchObject({ name: 'B', updatedAt: '2026-03-03T00:00:00Z' });
  });

  it('deleteProject で索引と doc を削除', () => {
    createProject({ id: 'p1', name: 'A', doc: docOf('A'), now: '2026-01-01T00:00:00Z' });
    deleteProject('p1');
    expect(listProjects()).toEqual([]);
    expect(loadProjectDoc('p1')).toBeNull();
  });

  it('setActiveId / getActiveId', () => {
    setActiveId('p1');
    expect(getActiveId()).toBe('p1');
  });
});
```

- [ ] **Step 2: テスト実行で失敗を確認**

Run: `cd frontend && npx vitest run src/lib/storage/projects.test.ts`
Expected: FAIL（`Cannot find module './projects'`）

- [ ] **Step 3: 最小実装**

```ts
// frontend/src/lib/storage/projects.ts
import type { MindmapDoc } from '@/features/mindmap/model/types';
import { MindmapDocSchema } from '@/features/mindmap/model/schema';
import { readJSON, writeJSON, removeKey } from './local-store';

export interface ProjectMeta {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

const INDEX_KEY = 'mindmap.projects';
const ACTIVE_KEY = 'mindmap.activeProjectId';
const docKey = (id: string) => `mindmap.project.${id}`;

export function listProjects(): ProjectMeta[] {
  return readJSON<ProjectMeta[]>(INDEX_KEY) ?? [];
}

function writeIndex(list: ProjectMeta[]): void {
  writeJSON(INDEX_KEY, list);
}

export function getActiveId(): string | null {
  return readJSON<string>(ACTIVE_KEY);
}

export function setActiveId(id: string): void {
  writeJSON(ACTIVE_KEY, id);
}

export function loadProjectDoc(id: string): MindmapDoc | null {
  const raw = readJSON<unknown>(docKey(id));
  if (raw === null) return null;
  const parsed = MindmapDocSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export function createProject(input: {
  id: string;
  name: string;
  doc: MindmapDoc;
  now: string;
}): ProjectMeta {
  const meta: ProjectMeta = {
    id: input.id,
    name: input.name,
    createdAt: input.now,
    updatedAt: input.now,
  };
  writeJSON(docKey(input.id), input.doc);
  writeIndex([...listProjects(), meta]);
  return meta;
}

export function saveProjectDoc(id: string, doc: MindmapDoc, now: string): void {
  writeJSON(docKey(id), doc);
  writeIndex(listProjects().map((p) => (p.id === id ? { ...p, updatedAt: now } : p)));
}

export function renameProject(id: string, name: string, now: string): void {
  writeIndex(listProjects().map((p) => (p.id === id ? { ...p, name, updatedAt: now } : p)));
}

export function deleteProject(id: string): void {
  removeKey(docKey(id));
  writeIndex(listProjects().filter((p) => p.id !== id));
}
```

- [ ] **Step 4: テスト実行でパスを確認**

Run: `cd frontend && npx vitest run src/lib/storage/projects.test.ts`
Expected: PASS（8件）

- [ ] **Step 5: commit**

```bash
git add frontend/src/lib/storage/projects.ts frontend/src/lib/storage/projects.test.ts
git commit -m "feat(storage): プロジェクト索引と doc の localStorage CRUD"
```

---

### Task 4: プロジェクト store（zustand・サイドバー状態）

**Files:**
- Create: `frontend/src/features/projects/projects-store.ts`
- Test: `frontend/src/features/projects/projects-store.test.ts`

**Interfaces:**
- Consumes: Task 3 の storage 関数、`loadSeed`（Task 2）、`getTemplate`（Task 2）、`newId`（`@/lib/id`）
- Produces（zustand store）:
  - state: `projects: ProjectMeta[]`, `activeId: string | null`
  - `refresh(): void`（localStorage から再読込）
  - `create(name: string): string`（新規作成しactive化、生成id を返す）
  - `select(id: string): void`
  - `rename(id: string, name: string): void`
  - `remove(id: string): void`（activeを消したら先頭へ、空なら新規作成）
  - `useProjectsStore`（`create<...>()` の戻り）

- [ ] **Step 1: 失敗するテストを書く**

```ts
// frontend/src/features/projects/projects-store.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import { useProjectsStore } from './projects-store';

const reset = () => {
  localStorage.clear();
  useProjectsStore.getState().refresh();
};

describe('projects-store', () => {
  beforeEach(reset);

  it('create で1件追加され active になる', () => {
    const id = useProjectsStore.getState().create('A');
    const s = useProjectsStore.getState();
    expect(s.projects.map((p) => p.name)).toEqual(['A']);
    expect(s.activeId).toBe(id);
  });

  it('select で active 切替', () => {
    const a = useProjectsStore.getState().create('A');
    const b = useProjectsStore.getState().create('B');
    useProjectsStore.getState().select(a);
    expect(useProjectsStore.getState().activeId).toBe(a);
    expect(b).not.toBe(a);
  });

  it('rename で名前更新', () => {
    const a = useProjectsStore.getState().create('A');
    useProjectsStore.getState().rename(a, 'A2');
    expect(useProjectsStore.getState().projects[0].name).toBe('A2');
  });

  it('active を remove すると別projectが active、最後の1件を消すと新規が作られる', () => {
    const a = useProjectsStore.getState().create('A');
    const b = useProjectsStore.getState().create('B'); // active=b
    useProjectsStore.getState().remove(b);
    expect(useProjectsStore.getState().activeId).toBe(a);
    useProjectsStore.getState().remove(a);
    const s = useProjectsStore.getState();
    expect(s.projects.length).toBe(1); // 空にならず自動生成
    expect(s.activeId).toBe(s.projects[0].id);
  });
});
```

- [ ] **Step 2: テスト実行で失敗を確認**

Run: `cd frontend && npx vitest run src/features/projects/projects-store.test.ts`
Expected: FAIL（`Cannot find module './projects-store'`）

- [ ] **Step 3: 最小実装**

```ts
// frontend/src/features/projects/projects-store.ts
import { create } from 'zustand';
import type { ProjectMeta } from '@/lib/storage/projects';
import {
  listProjects, getActiveId, setActiveId,
  createProject, renameProject, deleteProject,
} from '@/lib/storage/projects';
import { loadSeed } from '@/features/seed/load-seed';
import { getTemplate } from '@/lib/storage/template';
import { newId } from '@/lib/id';

interface ProjectsState {
  projects: ProjectMeta[];
  activeId: string | null;
  refresh: () => void;
  create: (name: string) => string;
  select: (id: string) => void;
  rename: (id: string, name: string) => void;
  remove: (id: string) => void;
}

// 新規プロジェクトの doc は「現行テンプレ」から生成する。
function makeProject(name: string): string {
  const id = newId();
  const now = new Date().toISOString();
  const doc = loadSeed(name, newId, getTemplate());
  createProject({ id, name, doc, now });
  setActiveId(id);
  return id;
}

export const useProjectsStore = create<ProjectsState>((set) => ({
  projects: [],
  activeId: null,

  refresh: () => set({ projects: listProjects(), activeId: getActiveId() }),

  create: (name) => {
    const id = makeProject(name);
    set({ projects: listProjects(), activeId: id });
    return id;
  },

  select: (id) => {
    setActiveId(id);
    set({ activeId: id });
  },

  rename: (id, name) => {
    renameProject(id, name, new Date().toISOString());
    set({ projects: listProjects() });
  },

  remove: (id) => {
    deleteProject(id);
    let list = listProjects();
    let activeId = getActiveId();
    if (list.length === 0) {
      // 空にしない：新規を1件作る
      makeProject('新規プロジェクト');
      list = listProjects();
      activeId = getActiveId();
    } else if (activeId === id || activeId === null) {
      activeId = list[0].id;
      setActiveId(activeId);
    }
    set({ projects: list, activeId });
  },
}));
```

- [ ] **Step 4: テスト実行でパスを確認**

Run: `cd frontend && npx vitest run src/features/projects/projects-store.test.ts`
Expected: PASS（4件）

- [ ] **Step 5: commit**

```bash
git add frontend/src/features/projects/projects-store.ts frontend/src/features/projects/projects-store.test.ts
git commit -m "feat(projects): サイドバー用 projects zustand store"
```

---

### Task 5: 常時ショートカットヒント（左上）

**Files:**
- Create: `frontend/src/features/shortcuts/ShortcutHint.tsx`
- Create: `frontend/src/features/shortcuts/ShortcutHint.module.css`
- Test: `frontend/src/features/shortcuts/ShortcutHint.test.tsx`

**Interfaces:**
- Produces: `export function ShortcutHint(): JSX.Element`

- [ ] **Step 1: 失敗するテストを書く**

```tsx
// frontend/src/features/shortcuts/ShortcutHint.test.tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ShortcutHint } from './ShortcutHint';

describe('ShortcutHint', () => {
  it('左上ヒント文言を表示する', () => {
    render(<ShortcutHint />);
    expect(screen.getByText('ショートカット一覧は shift + /')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: テスト実行で失敗を確認**

Run: `cd frontend && npx vitest run src/features/shortcuts/ShortcutHint.test.tsx`
Expected: FAIL（`Cannot find module './ShortcutHint'`）

- [ ] **Step 3: 実装**

```tsx
// frontend/src/features/shortcuts/ShortcutHint.tsx
import styles from './ShortcutHint.module.css';

// 画面左上に常時表示するショートカット案内。操作を妨げない固定ラベル。
export function ShortcutHint() {
  return (
    <div className={styles.hint} role="note" aria-label="ショートカット案内">
      ショートカット一覧は shift + /
    </div>
  );
}
```

```css
/* frontend/src/features/shortcuts/ShortcutHint.module.css */
.hint {
  position: fixed;
  top: 8px;
  left: 8px;
  z-index: 50;
  padding: 4px 8px;
  font-size: 12px;
  color: #444;
  background: rgba(255, 255, 255, 0.85);
  border: 1px solid #ddd;
  border-radius: 6px;
  pointer-events: none;
  user-select: none;
}
```

- [ ] **Step 4: テスト実行でパスを確認**

Run: `cd frontend && npx vitest run src/features/shortcuts/ShortcutHint.test.tsx`
Expected: PASS（1件）

- [ ] **Step 5: commit**

```bash
git add frontend/src/features/shortcuts/ShortcutHint.tsx frontend/src/features/shortcuts/ShortcutHint.module.css frontend/src/features/shortcuts/ShortcutHint.test.tsx
git commit -m "feat(ui): 左上に常時ショートカットヒントを表示"
```

---

### Task 6: プロジェクトサイドバー

**Files:**
- Create: `frontend/src/features/projects/ProjectSidebar.tsx`
- Create: `frontend/src/features/projects/ProjectSidebar.module.css`
- Test: `frontend/src/features/projects/ProjectSidebar.test.tsx`

**Interfaces:**
- Consumes: `useProjectsStore`（Task 4）
- Produces: `export function ProjectSidebar(): JSX.Element`

- [ ] **Step 1: 失敗するテストを書く**

```tsx
// frontend/src/features/projects/ProjectSidebar.test.tsx
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ProjectSidebar } from './ProjectSidebar';
import { useProjectsStore } from './projects-store';

const reset = () => {
  localStorage.clear();
  useProjectsStore.getState().refresh();
};

describe('ProjectSidebar', () => {
  beforeEach(reset);

  it('プロジェクト一覧を表示し、＋新規で追加できる', async () => {
    useProjectsStore.getState().create('A');
    render(<ProjectSidebar />);
    expect(screen.getByText('A')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '＋ 新規' }));
    expect(useProjectsStore.getState().projects.length).toBe(2);
  });

  it('項目クリックで active 切替', async () => {
    const a = useProjectsStore.getState().create('A');
    useProjectsStore.getState().create('B'); // active=B
    render(<ProjectSidebar />);
    await userEvent.click(screen.getByText('A'));
    expect(useProjectsStore.getState().activeId).toBe(a);
  });
});
```

- [ ] **Step 2: テスト実行で失敗を確認**

Run: `cd frontend && npx vitest run src/features/projects/ProjectSidebar.test.tsx`
Expected: FAIL（`Cannot find module './ProjectSidebar'`）

- [ ] **Step 3: 実装**

```tsx
// frontend/src/features/projects/ProjectSidebar.tsx
'use client';
import { useProjectsStore } from './projects-store';
import styles from './ProjectSidebar.module.css';

export function ProjectSidebar() {
  const projects = useProjectsStore((s) => s.projects);
  const activeId = useProjectsStore((s) => s.activeId);
  const create = useProjectsStore((s) => s.create);
  const select = useProjectsStore((s) => s.select);
  const rename = useProjectsStore((s) => s.rename);
  const remove = useProjectsStore((s) => s.remove);

  return (
    <aside className={styles.sidebar}>
      <div className={styles.list}>
        {projects.map((p) => (
          <div
            key={p.id}
            className={`${styles.item} ${p.id === activeId ? styles.active : ''}`}
            onClick={() => select(p.id)}
          >
            <span className={styles.name}>{p.name}</span>
            <span className={styles.actions}>
              <button
                aria-label={`${p.name} をリネーム`}
                onClick={(e) => {
                  e.stopPropagation();
                  const name = window.prompt('新しい名前', p.name);
                  if (name && name.trim()) rename(p.id, name.trim());
                }}
              >
                ✎
              </button>
              <button
                aria-label={`${p.name} を削除`}
                onClick={(e) => {
                  e.stopPropagation();
                  if (window.confirm(`「${p.name}」を削除しますか？`)) remove(p.id);
                }}
              >
                🗑
              </button>
            </span>
          </div>
        ))}
      </div>
      <button
        className={styles.new}
        onClick={() => create(`プロジェクト${projects.length + 1}`)}
      >
        ＋ 新規
      </button>
    </aside>
  );
}
```

```css
/* frontend/src/features/projects/ProjectSidebar.module.css */
.sidebar {
  width: 220px;
  height: 100%;
  border-right: 1px solid #e2e2e2;
  display: flex;
  flex-direction: column;
  background: #fafafa;
  box-sizing: border-box;
}
.list { flex: 1; overflow-y: auto; padding: 8px; }
.item {
  display: flex; align-items: center; justify-content: space-between;
  padding: 6px 8px; border-radius: 6px; cursor: pointer; font-size: 14px;
}
.item:hover { background: #f0f0f0; }
.active { background: #e6f0ff; font-weight: 600; }
.name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.actions { display: flex; gap: 2px; opacity: 0; }
.item:hover .actions { opacity: 1; }
.actions button { border: none; background: transparent; cursor: pointer; font-size: 12px; }
.new {
  margin: 8px; padding: 8px; border: 1px dashed #bbb; border-radius: 6px;
  background: #fff; cursor: pointer; font-size: 14px;
}
```

- [ ] **Step 4: テスト実行でパスを確認**

Run: `cd frontend && npx vitest run src/features/projects/ProjectSidebar.test.tsx`
Expected: PASS（2件）

- [ ] **Step 5: commit**

```bash
git add frontend/src/features/projects/ProjectSidebar.tsx frontend/src/features/projects/ProjectSidebar.module.css frontend/src/features/projects/ProjectSidebar.test.tsx
git commit -m "feat(projects): プロジェクトサイドバー（一覧/新規/リネーム/削除）"
```

---

### Task 7: page.tsx 配線（移行 + ロード/保存 + レイアウト）

**Files:**
- Modify: `frontend/src/app/page.tsx`
- Modify: `frontend/src/features/mindmap/MindmapEditor.tsx`（import から `saveDoc` 除去・`onSave` を localStorage 即時保存へ・外側 div を `100vw`→`100%`）
- Modify: `frontend/src/lib/mindmap-client.ts`（`saveDoc` 削除）
- Modify: `frontend/src/lib/mindmap-client.test.ts`（`saveDoc` テスト削除）

**注意（波及）:** `MindmapEditor` は現在 `saveDoc`（サーバ保存）を `onSave`（Mod+S）で使用中。`saveDoc` 削除に伴い `onSave` を「アクティブprojectへ localStorage 即時保存」に置き換える。`exportDoc`（Mod+E）は Phase 1 では現状維持（Phase 3 でブラウザDL化）。

**Interfaces:**
- Consumes: `useProjectsStore`（Task 4）、`loadProjectDoc`/`saveProjectDoc`/`createProject`/`setActiveId`（Task 3）、`getTemplate`/`loadSeed`（Task 2）、`useMindmapStore`（既存）、`fetchDoc`（既存 `mindmap-client`）、`ShortcutHint`（Task 5）、`ProjectSidebar`（Task 6）、`newId`（`@/lib/id`）

- [ ] **Step 1: mindmap-client の saveDoc を削除（＋テスト更新）**

`frontend/src/lib/mindmap-client.ts` から `saveDoc` 関数を削除（`fetchDoc`・`exportDoc` は残す）。
`frontend/src/lib/mindmap-client.test.ts` の `saveDoc` に関する test ブロックを削除。

Run: `cd frontend && npx vitest run src/lib/mindmap-client.test.ts`
Expected: PASS（`saveDoc` 参照が消えて緑）

- [ ] **Step 2: page.tsx を書き換える**

```tsx
// frontend/src/app/page.tsx
'use client';
import { useEffect, useRef, useState } from 'react';
import { MindmapEditor } from '@/features/mindmap/MindmapEditor';
import { ProjectSidebar } from '@/features/projects/ProjectSidebar';
import { ShortcutHint } from '@/features/shortcuts/ShortcutHint';
import { useMindmapStore } from '@/features/mindmap/model/store';
import { useProjectsStore } from '@/features/projects/projects-store';
import {
  loadProjectDoc, saveProjectDoc, createProject, setActiveId,
} from '@/lib/storage/projects';
import { loadSeed } from '@/features/seed/load-seed';
import { getTemplate } from '@/lib/storage/template';
import { fetchDoc } from '@/lib/mindmap-client';
import { newId } from '@/lib/id';

export default function Page() {
  const [ready, setReady] = useState(false);
  const loadDoc = useMindmapStore((s) => s.loadDoc);
  const activeId = useProjectsStore((s) => s.activeId);
  const refresh = useProjectsStore((s) => s.refresh);
  const bootstrapped = useRef(false);

  // 起動: 索引を読み、空なら旧 /api/mindmap から移行 or テンプレで1件作成
  useEffect(() => {
    if (bootstrapped.current) return;
    bootstrapped.current = true;
    (async () => {
      refresh();
      if (useProjectsStore.getState().projects.length === 0) {
        const id = newId();
        const now = new Date().toISOString();
        let doc = null;
        try {
          doc = await fetchDoc(); // 旧サーバ保存があれば取り込む（無ければ null/404）
        } catch {
          doc = null;
        }
        const initial = doc ?? loadSeed('新規プロジェクト', newId, getTemplate());
        createProject({ id, name: initial.projectName || '既定プロジェクト', doc: initial, now });
        setActiveId(id);
        refresh();
      }
      setReady(true);
    })();
  }, [refresh]);

  // activeId が決まったら、その doc を mindmap store にロード
  useEffect(() => {
    if (!ready || !activeId) return;
    const doc = loadProjectDoc(activeId);
    if (doc) loadDoc(doc);
  }, [ready, activeId, loadDoc]);

  // mindmap doc の変更を active プロジェクトへ自動保存（デバウンス）
  useEffect(() => {
    if (!ready || !activeId) return;
    let t: ReturnType<typeof setTimeout> | null = null;
    let lastDoc = useMindmapStore.getState().doc;
    const unsub = useMindmapStore.subscribe((s) => {
      if (s.doc === lastDoc) return;
      lastDoc = s.doc;
      if (t) clearTimeout(t);
      t = setTimeout(() => saveProjectDoc(activeId, s.doc, new Date().toISOString()), 500);
    });
    return () => {
      if (t) clearTimeout(t);
      unsub();
    };
  }, [ready, activeId]);

  if (!ready) return <div style={{ padding: 24 }}>読み込み中…</div>;

  return (
    <div style={{ display: 'flex', width: '100vw', height: '100vh' }}>
      <ProjectSidebar />
      <main style={{ flex: 1, position: 'relative', minWidth: 0 }}>
        <MindmapEditor />
      </main>
      <ShortcutHint />
    </div>
  );
}
```

- [ ] **Step 3: MindmapEditor の onSave を localStorage 即時保存へ・div をコンテナ幅へ**

`frontend/src/features/mindmap/MindmapEditor.tsx` を編集:

import 行（現 9 行目）を変更:
```tsx
// 変更前: import { saveDoc, exportDoc } from '@/lib/mindmap-client';
import { exportDoc } from '@/lib/mindmap-client';
import { useProjectsStore } from '@/features/projects/projects-store';
import { saveProjectDoc } from '@/lib/storage/projects';
```

`onSave` コールバック（現 22 行目）を「アクティブprojectへ即時保存」に変更:
```tsx
onSave: useCallback(() => {
  const id = useProjectsStore.getState().activeId;
  if (id) saveProjectDoc(id, useMindmapStore.getState().doc, new Date().toISOString());
}, []),
```

外側 div（現 50 行目付近）を変更:
```tsx
// 変更前: <div style={{ width: '100vw', height: '100vh' }}>
<div style={{ width: '100%', height: '100vh' }}>
```

Run: `cd frontend && npx tsc --noEmit`
Expected: 型エラーなし（`saveDoc` 参照が消え、新 import が解決）

- [ ] **Step 4: 全ユニットテスト実行**

Run: `cd frontend && npm test`
Expected: PASS（既存＋新規すべて緑）

- [ ] **Step 5: 手動確認（dev サーバ）**

Run: `cd frontend && npm run dev`（別ターミナル）→ http://localhost:3000
確認:
1. 左に「既定プロジェクト」1件のサイドバー、左上にヒント文言。
2. ＋新規 → 2件目が増えテンプレ15項目が表示。
3. ノードを編集 → 別プロジェクトへ切替 → 戻ると編集が保持（localStorage 保存）。
4. リロード後も一覧・内容が残る。
5. DevTools > Application > Local Storage に `mindmap.projects` / `mindmap.project.<id>` / `mindmap.activeProjectId` が存在。

- [ ] **Step 6: commit**

```bash
git add frontend/src/app/page.tsx frontend/src/features/mindmap/MindmapEditor.tsx frontend/src/lib/mindmap-client.ts frontend/src/lib/mindmap-client.test.ts
git commit -m "feat(app): localStorage 永続化とサイドバーを配線（旧FS保存から移行）"
```

---

### Task 8: 自動整列ショートカット（Shift+L で fitView）

**Files:**
- Modify: `frontend/src/features/mindmap/keymap.ts`（`ActionId` に `'arrange'` 追加）
- Modify: `frontend/src/features/mindmap/keymap-data.ts`（`arrange` バインディング追加）
- Modify: `frontend/src/features/mindmap/keymap.test.ts`（Shift+L→arrange のテスト追加）
- Modify: `frontend/src/features/mindmap/use-keyboard.ts`（`onArrange` コールバック追加）
- Modify: `frontend/src/features/mindmap/MindmapEditor.tsx`（`fitSignal` state + `onArrange` 配線・`MindmapCanvas` へ渡す）
- Modify: `frontend/src/features/mindmap/MindmapCanvas.tsx`（`fitSignal` prop・RFインスタンス捕捉・fitView 実行）

**Interfaces:**
- Consumes: `resolveBinding`（既存 keymap）、React Flow の `ReactFlowInstance.fitView`
- Produces: `ActionId` に `'arrange'`、`Callbacks.onArrange: () => void`、`MindmapCanvas` の props `{ fitSignal: number }`

**背景:** レイアウトは `MindmapCanvas` が doc から毎回 dagre 再計算しており常に整列済み。よって「自動整列」は React Flow の `fitView()`（全体を画面に再フィット）で実現する。

- [ ] **Step 1: keymap の失敗テストを書く**

`frontend/src/features/mindmap/keymap.test.ts` に追記:
```ts
import { resolveBinding } from './keymap';

describe('arrange ショートカット', () => {
  it('Shift+L で arrange を解決する', () => {
    const e = { key: 'L', altKey: false, shiftKey: true, ctrlKey: false, metaKey: false };
    expect(resolveBinding(e, 'nav')?.action).toBe('arrange');
  });
});
```

- [ ] **Step 2: テスト実行で失敗を確認**

Run: `cd frontend && npx vitest run src/features/mindmap/keymap.test.ts`
Expected: FAIL（`arrange` バインディング未定義）

- [ ] **Step 3: ActionId とバインディングを追加**

`keymap.ts` の `ActionId` union に `| 'arrange'` を追加（`| 'help'` の隣）。

`keymap-data.ts` の配列末尾（`help` の後）に追加:
```ts
{
  action: 'arrange',
  combo: 'Shift+l',
  group: 'レイアウト',
  description: '自動整列（全体を画面にフィット）',
  mode: 'nav',
},
```

- [ ] **Step 4: テスト実行でパスを確認**

Run: `cd frontend && npx vitest run src/features/mindmap/keymap.test.ts`
Expected: PASS

- [ ] **Step 5: fitView を配線する**

`use-keyboard.ts`: `Callbacks` に `onArrange: () => void;` を追加し、switch に分岐を追加:
```ts
        case 'arrange':
          cb.onArrange();
          return;
```

`MindmapEditor.tsx`: `fitSignal` state と `onArrange` を追加し `MindmapCanvas` へ渡す:
```tsx
// import 群に追加済みの useState を利用
const [fitSignal, setFitSignal] = useState(0);
// useKeyboard の callbacks に追加
onArrange: useCallback(() => setFitSignal((n) => n + 1), []),
// JSX: <MindmapCanvas /> を差し替え
<MindmapCanvas fitSignal={fitSignal} />
```

`MindmapCanvas.tsx`: prop を受け、RFインスタンスを捕捉して fitView:
```tsx
'use client';
import { useMemo, useRef, useEffect } from 'react';
import {
  ReactFlow, Background, MiniMap, Controls,
  type NodeProps, type ReactFlowInstance,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useMindmapStore } from './model/store';
import { layoutDoc, type FlowNodeData } from './layout';
import { NodeCard } from './NodeCard';

const nodeTypes = {
  mind: (p: NodeProps) => (
    <NodeCard id={p.id} data={p.data as unknown as FlowNodeData} selected={!!p.selected} />
  ),
};

export function MindmapCanvas({ fitSignal = 0 }: { fitSignal?: number }) {
  const doc = useMindmapStore((s) => s.doc);
  const selectedId = useMindmapStore((s) => s.selectedId);
  const setSelected = (id: string) => useMindmapStore.setState({ selectedId: id });
  const rf = useRef<ReactFlowInstance | null>(null);

  // 自動整列: fitSignal が増えたら全体を画面にフィット
  useEffect(() => {
    if (fitSignal > 0) rf.current?.fitView({ duration: 300 });
  }, [fitSignal]);

  const { nodes, edges } = useMemo(() => {
    const laid = layoutDoc(doc);
    return {
      nodes: laid.nodes.map((n) => ({
        id: n.id,
        type: 'mind',
        position: n.position,
        data: n.data as unknown as Record<string, unknown>,
        selected: n.id === selectedId,
      })),
      edges: laid.edges.map((e) => ({ ...e })),
    };
  }, [doc, selectedId]);

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      onInit={(inst) => {
        rf.current = inst;
      }}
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

- [ ] **Step 6: 型チェックと全テスト**

Run: `cd frontend && npx tsc --noEmit && npm test`
Expected: 型エラーなし・全テスト PASS

- [ ] **Step 7: 手動確認**

dev サーバで http://localhost:3000 を開き、ノードを選択→ズーム/パンで表示を崩す→`Shift+L`。全体が画面にフィットして整列表示に戻ること。ヘルプ(`?`)一覧に「自動整列（全体を画面にフィット）」が表示されること。

- [ ] **Step 8: commit**

```bash
git add frontend/src/features/mindmap/keymap.ts frontend/src/features/mindmap/keymap-data.ts frontend/src/features/mindmap/keymap.test.ts frontend/src/features/mindmap/use-keyboard.ts frontend/src/features/mindmap/MindmapEditor.tsx frontend/src/features/mindmap/MindmapCanvas.tsx
git commit -m "feat(editor): Shift+L で自動整列（fitView）を追加"
```

---

## Self-Review 結果（このplan）

- **Spec coverage（Phase 1 相当）**: localStorage 永続化(A/①)=Task1,3,7 / マルチプロジェクト(②)=Task3,4,6,7 / テンプレ土台(⑤の保存基盤)=Task2 / 移行=Task7 / 常時ヒント=Task5 / 自動整列=Task8。**設定パネル・マルチプロバイダAI・テンプレ編集UI・ブラウザDL・Vercel設定は Phase 2/3**（下記ロードマップ）。
- **Placeholder scan**: 各ステップに実コードあり。TBD/TODO なし。
- **Type consistency**: `ProjectMeta` は Task3 定義を Task4/7 で一貫使用。`createProject`/`saveProjectDoc`/`loadProjectDoc` のシグネチャは Task3 と Task4/7 で一致。`loadSeed` の3引数は Task2 定義と Task4/7 で一致。`arrange` アクション・`onArrange` コールバック・`fitSignal` prop は Task8 内で定義から利用まで一貫。
- **波及（重要）**: `saveDoc`（サーバ保存）削除に伴い `MindmapEditor.onSave`(Mod+S) を localStorage 即時保存へ差し替え（Task7 Step3）。`exportDoc`(Mod+E) は Phase 1 では維持し Phase 3 でブラウザDL化。

---

## ロードマップ（後続plan・Phase 1 実行後に詳細化）

- **Phase 2: 設定パネル + マルチプロバイダAI**
  `features/settings/*`（タブ: プロバイダ / テンプレート編集 / データ）。`ai` 設定 storage（activeProvider＋各社key/model）。`/api/ai` を `x-ai-provider`/`x-ai-key`/`x-ai-model` で3社分岐に拡張＋`features/ai/providers/{claude,openai,gemini}.ts`。`GET /api/ai/capabilities`。AIゲーティング（アクティブprovider key or claudeAvailable）。サイドバーに「⚙ 設定」入口。テンプレート編集UIで `setTemplate`/`resetTemplate`。全プロジェクトJSONの書出/取込。既存 `ApiKeySettings` は設定パネルへ統合。
- **Phase 3: エクスポートDL + Vercel整備**
  `requirements.md` をブラウザDL（Blob）に変更し `/api/export`・`/api/mindmap` を削除。Vercel プロジェクト設定（root=`frontend`、関数は `/api/ai*` のみ、env不要）。デプロイ確認。
