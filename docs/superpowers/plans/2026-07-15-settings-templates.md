# 設定「使用LLM」UI＋テンプレ階層表示＋複数テンプレート管理 実装計画

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 設定タブを「使用LLM」ボタン選択式＋保存フィードバック付きにし、テンプレート編集に折りたたみ/区切りを入れ、テンプレートを複数管理して新規プロジェクト作成時に選べるようにする。

**Architecture:** localStorage ベースの新ストレージ `mindmap.templates`（projects と同型の index パターン・default エントリ保護・旧単一テンプレの遅延移行）を土台に、backup / projects-store / 設定タブ / 新規作成ダイアログを載せ替える。UI は既存の CSS Modules＋`--accent` トークンに従う。

**Tech Stack:** Next.js (App Router, CSR) / TypeScript / zustand / Vitest + Testing Library / CSS Modules

**Spec:** `docs/superpowers/specs/2026-07-15-settings-templates-design.md`

## Global Constraints

- ブランチ: `hackathon-vercel-ui-polish`（PR #12 の続き）。コミットは Conventional Commits。
- テストは `cd frontend && npx vitest run <file>` で個別実行、タスク末尾で `npm test`（全 170+ 緑維持）。
- `any` 禁止。1コンポーネントファイル150行以内。コミット前に `npm run format`。
- 色は `--accent` 系トークン（`globals.css` 定義済み）を参照。オレンジ基準 `#f59e0b`／塗り＋白文字は `--accent-strong`。
- localStorage アクセスは `src/lib/storage/local-store.ts` の `readJSON/writeJSON/removeKey` 経由。
- テストの localStorage スタブは既存パターン（Map ベース `vi.stubGlobal`）をコピーする。

---

### Task 1: 複数テンプレートのストレージ `templates.ts`

**Files:**
- Create: `frontend/src/lib/storage/templates.ts`
- Test: `frontend/src/lib/storage/templates.test.ts`

**Interfaces:**
- Consumes: `readJSON/writeJSON/removeKey`（local-store）、`SeedNode` / `DEFAULT_TEMPLATE`（load-seed）
- Produces（後続タスクが依存）:
  - `interface TemplateEntry { id: string; name: string; nodes: SeedNode[]; updatedAt: string }`
  - `DEFAULT_TEMPLATE_ID = 'default'` / `BLANK_TEMPLATE_ID = 'blank'`（blank はストレージに存在しない擬似ID）
  - `listTemplates(): TemplateEntry[]`（default を必ず先頭に含む・初回は旧 `mindmap.template` から移行）
  - `getTemplateNodes(id: string): SeedNode[] | null`
  - `createTemplate(input: { id: string; name: string; nodes: SeedNode[]; now: string }): TemplateEntry`
  - `renameTemplate(id: string, name: string, now: string): void`（default は no-op）
  - `removeTemplate(id: string): void`（default は no-op）
  - `updateTemplateNodes(id: string, nodes: SeedNode[], now: string): void`
  - `resetDefaultTemplate(now: string): void`

- [ ] **Step 1: 失敗するテストを書く**

`frontend/src/lib/storage/templates.test.ts`:

```ts
import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  listTemplates,
  getTemplateNodes,
  createTemplate,
  renameTemplate,
  removeTemplate,
  updateTemplateNodes,
  resetDefaultTemplate,
  DEFAULT_TEMPLATE_ID,
} from './templates';
import { DEFAULT_TEMPLATE } from '@/features/seed/load-seed';

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
  });
});

const NOW = '2026-07-15T00:00:00.000Z';

describe('templates storage', () => {
  it('初回は既定テンプレ1件（DEFAULT_TEMPLATE の内容）を返す', () => {
    const list = listTemplates();
    expect(list).toHaveLength(1);
    expect(list[0].id).toBe(DEFAULT_TEMPLATE_ID);
    expect(list[0].nodes).toEqual(DEFAULT_TEMPLATE);
  });

  it('旧 mindmap.template があれば既定の内容として移行し、旧キーを削除する', () => {
    localStorage.setItem('mindmap.template', JSON.stringify([{ text: '旧テンプレ' }]));
    const list = listTemplates();
    expect(list[0].nodes).toEqual([{ text: '旧テンプレ' }]);
    expect(localStorage.getItem('mindmap.template')).toBeNull();
  });

  it('createTemplate で追加され getTemplateNodes で取得できる', () => {
    createTemplate({ id: 't1', name: 'マイテンプレ', nodes: [{ text: 'X' }], now: NOW });
    expect(listTemplates().map((t) => t.id)).toEqual([DEFAULT_TEMPLATE_ID, 't1']);
    expect(getTemplateNodes('t1')).toEqual([{ text: 'X' }]);
    expect(getTemplateNodes('missing')).toBeNull();
  });

  it('rename/remove は自作テンプレに効き、既定テンプレには no-op', () => {
    createTemplate({ id: 't1', name: 'A', nodes: [], now: NOW });
    renameTemplate('t1', 'B', NOW);
    expect(listTemplates().find((t) => t.id === 't1')?.name).toBe('B');
    const defName = listTemplates()[0].name;
    renameTemplate(DEFAULT_TEMPLATE_ID, '変えたい', NOW);
    expect(listTemplates()[0].name).toBe(defName);
    removeTemplate(DEFAULT_TEMPLATE_ID);
    expect(listTemplates()[0].id).toBe(DEFAULT_TEMPLATE_ID);
    removeTemplate('t1');
    expect(listTemplates().some((t) => t.id === 't1')).toBe(false);
  });

  it('updateTemplateNodes は対象のみ更新し、入力配列を clone して保存する', () => {
    createTemplate({ id: 't1', name: 'A', nodes: [], now: NOW });
    const input = [{ text: 'Y' }];
    updateTemplateNodes('t1', input, NOW);
    input[0].text = 'MUTATED';
    expect(getTemplateNodes('t1')).toEqual([{ text: 'Y' }]);
    expect(getTemplateNodes(DEFAULT_TEMPLATE_ID)).toEqual(DEFAULT_TEMPLATE);
  });

  it('resetDefaultTemplate で既定の内容が DEFAULT_TEMPLATE に戻る', () => {
    updateTemplateNodes(DEFAULT_TEMPLATE_ID, [{ text: 'EDITED' }], NOW);
    resetDefaultTemplate(NOW);
    expect(getTemplateNodes(DEFAULT_TEMPLATE_ID)).toEqual(DEFAULT_TEMPLATE);
  });
});
```

- [ ] **Step 2: 失敗を確認**

Run: `cd frontend && npx vitest run src/lib/storage/templates.test.ts`
Expected: FAIL（`./templates` が存在しない）

- [ ] **Step 3: 実装**

`frontend/src/lib/storage/templates.ts`:

```ts
import type { SeedNode } from '@/features/seed/load-seed';
import { DEFAULT_TEMPLATE } from '@/features/seed/load-seed';
import { readJSON, writeJSON, removeKey } from './local-store';

export interface TemplateEntry {
  id: string;
  name: string;
  nodes: SeedNode[];
  updatedAt: string;
}

const KEY = 'mindmap.templates';
const LEGACY_KEY = 'mindmap.template';
export const DEFAULT_TEMPLATE_ID = 'default';
export const DEFAULT_TEMPLATE_NAME = '既定（要件定義）';
// 「空（ルートのみ）」の擬似テンプレID。ストレージには存在せず、新規作成UIだけが使う。
export const BLANK_TEMPLATE_ID = 'blank';

function save(list: TemplateEntry[]): void {
  writeJSON(KEY, list);
}

function defaultEntry(nodes: SeedNode[], now: string): TemplateEntry {
  return { id: DEFAULT_TEMPLATE_ID, name: DEFAULT_TEMPLATE_NAME, nodes, updatedAt: now };
}

// 初回アクセス時、旧単一テンプレ（mindmap.template）があれば既定テンプレの内容として移行する。
function migrate(now: string): TemplateEntry[] {
  const legacy = readJSON<SeedNode[]>(LEGACY_KEY);
  const nodes = Array.isArray(legacy) ? legacy : structuredClone(DEFAULT_TEMPLATE);
  const list = [defaultEntry(nodes, now)];
  save(list);
  removeKey(LEGACY_KEY);
  return list;
}

export function listTemplates(now: string = new Date().toISOString()): TemplateEntry[] {
  const stored = readJSON<TemplateEntry[]>(KEY);
  if (!Array.isArray(stored)) return migrate(now);
  const def = stored.find((t) => t?.id === DEFAULT_TEMPLATE_ID);
  const rest = stored.filter((t) => t?.id !== DEFAULT_TEMPLATE_ID);
  if (!def) {
    const list = [defaultEntry(structuredClone(DEFAULT_TEMPLATE), now), ...rest];
    save(list);
    return list;
  }
  return [def, ...rest];
}

export function getTemplateNodes(id: string): SeedNode[] | null {
  return listTemplates().find((t) => t.id === id)?.nodes ?? null;
}

export function createTemplate(input: {
  id: string;
  name: string;
  nodes: SeedNode[];
  now: string;
}): TemplateEntry {
  const entry: TemplateEntry = {
    id: input.id,
    name: input.name,
    nodes: structuredClone(input.nodes),
    updatedAt: input.now,
  };
  save([...listTemplates(input.now), entry]);
  return entry;
}

export function renameTemplate(id: string, name: string, now: string): void {
  if (id === DEFAULT_TEMPLATE_ID) return; // 既定はリネーム不可
  save(listTemplates(now).map((t) => (t.id === id ? { ...t, name, updatedAt: now } : t)));
}

export function removeTemplate(id: string): void {
  if (id === DEFAULT_TEMPLATE_ID) return; // 既定は削除不可
  save(listTemplates().filter((t) => t.id !== id));
}

export function updateTemplateNodes(id: string, nodes: SeedNode[], now: string): void {
  save(
    listTemplates(now).map((t) =>
      t.id === id ? { ...t, nodes: structuredClone(nodes), updatedAt: now } : t,
    ),
  );
}

export function resetDefaultTemplate(now: string): void {
  updateTemplateNodes(DEFAULT_TEMPLATE_ID, structuredClone(DEFAULT_TEMPLATE), now);
}
```

- [ ] **Step 4: テストが通ることを確認**

Run: `npx vitest run src/lib/storage/templates.test.ts`
Expected: PASS（7件）

- [ ] **Step 5: コミット**

```bash
cd /Users/y.kawata/development/mindmap && npm --prefix frontend run format
git add frontend/src/lib/storage/templates.ts frontend/src/lib/storage/templates.test.ts
git commit -m "feat(templates): 複数テンプレートのストレージ（default保護・旧単一テンプレ移行）"
```

---

### Task 2: バックアップの複数テンプレ対応

**Files:**
- Modify: `frontend/src/lib/storage/backup.ts`
- Modify: `frontend/src/lib/storage/backup.test.ts`

**Interfaces:**
- Consumes: Task 1 の `listTemplates/createTemplate/removeTemplate/updateTemplateNodes/DEFAULT_TEMPLATE_ID/TemplateEntry`
- Produces: `Backup { version: 1; projects: {...}[]; templates?: TemplateEntry[]; template?: SeedNode[] }`（`template` は旧形式 import 互換のみ・export は `templates` のみ）

- [ ] **Step 1: 失敗するテストを書く（既存テストの置換＋追加）**

`backup.test.ts` — import を差し替え、テンプレ関連 3 テストを更新・追加（他テストは不変）:

```ts
// import 差し替え: setTemplate/getTemplate を削除し以下に
import {
  createTemplate,
  getTemplateNodes,
  listTemplates,
  updateTemplateNodes,
  DEFAULT_TEMPLATE_ID,
} from './templates';
```

`exportAll が全プロジェクト＋テンプレを含む` の最終行を差し替え:

```ts
    expect(Array.isArray(b.templates)).toBe(true);
    expect(b.templates![0].id).toBe(DEFAULT_TEMPLATE_ID);
```

`全件が不正な import は throw し、テンプレートも変更されない` を差し替え:

```ts
  it('全件が不正な import は throw し、テンプレートも変更されない', () => {
    updateTemplateNodes(DEFAULT_TEMPLATE_ID, [{ text: 'CUSTOM' }], '2026-04-04T00:00:00Z');
    expect(() =>
      importAll(
        {
          version: 1,
          projects: [{ meta: { id: 'x', name: 'X' }, doc: { bogus: true } }],
          templates: [
            { id: DEFAULT_TEMPLATE_ID, name: '既定', nodes: [{ text: 'SHOULD_NOT_APPLY' }] },
          ],
        },
        '2026-04-04T00:00:00Z',
      ),
    ).toThrow();
    expect(getTemplateNodes(DEFAULT_TEMPLATE_ID)).toEqual([{ text: 'CUSTOM' }]);
  });
```

新規2テストを追加:

```ts
  it('templates が round-trip し、自作テンプレは upsert される', () => {
    createProject({ id: 'p1', name: 'A', doc: docOf('A'), now: '2026-01-01T00:00:00Z' });
    createTemplate({ id: 't1', name: 'マイ', nodes: [{ text: 'X' }], now: '2026-01-01T00:00:00Z' });
    const b = exportAll();
    localStorage.clear();
    importAll(b, '2026-02-02T00:00:00Z');
    importAll(b, '2026-02-03T00:00:00Z'); // 再取込でも重複しない
    expect(listTemplates().filter((t) => t.id === 't1')).toHaveLength(1);
    expect(getTemplateNodes('t1')).toEqual([{ text: 'X' }]);
  });

  it('旧形式（template 単一）の import は既定テンプレへ取り込む', () => {
    createProject({ id: 'p1', name: 'A', doc: docOf('A'), now: '2026-01-01T00:00:00Z' });
    const legacy = {
      version: 1,
      projects: exportAll().projects,
      template: [{ text: '旧形式' }],
    };
    importAll(legacy, '2026-02-02T00:00:00Z');
    expect(getTemplateNodes(DEFAULT_TEMPLATE_ID)).toEqual([{ text: '旧形式' }]);
  });
```

- [ ] **Step 2: 失敗を確認**

Run: `npx vitest run src/lib/storage/backup.test.ts`
Expected: FAIL（`b.templates` が undefined 等）

- [ ] **Step 3: backup.ts を実装**

import 差し替えと型・export/import の変更:

```ts
import type { SeedNode } from '@/features/seed/load-seed';
import type { TemplateEntry } from './templates';
import {
  listTemplates,
  createTemplate,
  removeTemplate,
  updateTemplateNodes,
  DEFAULT_TEMPLATE_ID,
} from './templates';

export interface Backup {
  version: 1;
  projects: { meta: ProjectMeta; doc: MindmapDoc }[];
  templates?: TemplateEntry[];
  /** 旧形式（単一テンプレ）。import 互換のためだけに残す。export では出力しない。 */
  template?: SeedNode[];
}

export function exportAll(): Backup {
  const projects: { meta: ProjectMeta; doc: MindmapDoc }[] = [];
  for (const meta of listProjects()) {
    const doc = loadProjectDoc(meta.id);
    if (doc) projects.push({ meta, doc });
  }
  return { version: 1, projects, templates: listTemplates() };
}
```

`importAll` の `if (imported === 0) throw ...` の**後**（プロジェクト検証を通ってから）に:

```ts
  if (Array.isArray(d.templates)) {
    for (const t of d.templates) {
      if (!t || typeof t.id !== 'string' || typeof t.name !== 'string' || !Array.isArray(t.nodes))
        continue;
      if (t.id === DEFAULT_TEMPLATE_ID) {
        updateTemplateNodes(DEFAULT_TEMPLATE_ID, t.nodes, now);
      } else {
        removeTemplate(t.id); // upsert: 同idの既存を消してから作る
        createTemplate({ id: t.id, name: t.name, nodes: t.nodes, now });
      }
    }
  } else if (Array.isArray(d.template)) {
    updateTemplateNodes(DEFAULT_TEMPLATE_ID, d.template, now); // 旧形式互換
  }
```

（既存の `if (Array.isArray(d.template)) setTemplate(d.template);` 行と `./template` import は削除）

- [ ] **Step 4: テストが通ることを確認**

Run: `npx vitest run src/lib/storage/backup.test.ts`
Expected: PASS（7件）

- [ ] **Step 5: コミット**

```bash
npm --prefix frontend run format
git add frontend/src/lib/storage/backup.ts frontend/src/lib/storage/backup.test.ts
git commit -m "feat(backup): 複数テンプレの入出力（旧 template 形式は import 互換）"
```

---

### Task 3: projects-store の create(name, templateId) と page.tsx の載せ替え

**Files:**
- Modify: `frontend/src/features/projects/projects-store.ts`
- Modify: `frontend/src/app/page.tsx`（`getTemplate` → `getTemplateNodes(DEFAULT_TEMPLATE_ID)`）
- Test: `frontend/src/features/projects/projects-store.test.ts`（追記）

**Interfaces:**
- Consumes: Task 1 の `getTemplateNodes/DEFAULT_TEMPLATE_ID/BLANK_TEMPLATE_ID`
- Produces: `create: (name: string, templateId?: string) => string`（省略時 default、`BLANK_TEMPLATE_ID` で空。Task 6 のダイアログが使用）

- [ ] **Step 1: 失敗するテストを追記**

`projects-store.test.ts` の describe 内に追加（import に `loadProjectDoc`・`createTemplate`・`BLANK_TEMPLATE_ID` を追加）:

```ts
import { loadProjectDoc } from '@/lib/storage/projects';
import { createTemplate, BLANK_TEMPLATE_ID } from '@/lib/storage/templates';

  it('create にテンプレIDを渡すとその内容で doc が生成される', () => {
    createTemplate({
      id: 'tpl1',
      name: 'マイ',
      nodes: [{ text: 'X', children: [{ text: 'Y' }] }],
      now: '2026-07-15T00:00:00Z',
    });
    const id = useProjectsStore.getState().create('P', 'tpl1');
    const doc = loadProjectDoc(id)!;
    const rootChildren = doc.nodes[doc.rootId].childrenIds;
    expect(rootChildren).toHaveLength(1);
    expect(doc.nodes[rootChildren[0]].text).toBe('X');
    expect(doc.nodes[rootChildren[0]].childrenIds).toHaveLength(1);
  });

  it('BLANK_TEMPLATE_ID ではルートのみの doc になる', () => {
    const id = useProjectsStore.getState().create('P', BLANK_TEMPLATE_ID);
    const doc = loadProjectDoc(id)!;
    expect(doc.nodes[doc.rootId].childrenIds).toHaveLength(0);
  });
```

- [ ] **Step 2: 失敗を確認**

Run: `npx vitest run src/features/projects/projects-store.test.ts`
Expected: 新規2件 FAIL（create が第2引数を無視）

- [ ] **Step 3: 実装**

`projects-store.ts`: import の `getTemplate`（`./…/template`）を削除し、

```ts
import {
  getTemplateNodes,
  DEFAULT_TEMPLATE_ID,
  BLANK_TEMPLATE_ID,
} from '@/lib/storage/templates';
```

`makeProject` と `create` を差し替え（interface も更新）:

```ts
// 新規プロジェクトの doc は指定テンプレ（省略時は既定・BLANK は空）から生成する。
function makeProject(name: string, templateId: string = DEFAULT_TEMPLATE_ID): string {
  const id = newId();
  const now = new Date().toISOString();
  const nodes =
    templateId === BLANK_TEMPLATE_ID
      ? []
      : (getTemplateNodes(templateId) ?? getTemplateNodes(DEFAULT_TEMPLATE_ID) ?? []);
  const doc = loadSeed(name, newId, nodes);
  createProject({ id, name, doc, now });
  setActiveId(id);
  return id;
}
```

```ts
  create: (name: string, templateId?: string) => string;   // interface
  create: (name, templateId) => {
    const id = makeProject(name, templateId);
    set({ projects: listProjects(), activeId: id });
    return id;
  },
```

`page.tsx`: `import { getTemplate } from '@/lib/storage/template';` を

```ts
import { getTemplateNodes, DEFAULT_TEMPLATE_ID } from '@/lib/storage/templates';
```

に差し替え、bootstrap 内の `loadSeed('新規プロジェクト', newId, getTemplate())` を

```ts
loadSeed('新規プロジェクト', newId, getTemplateNodes(DEFAULT_TEMPLATE_ID) ?? [])
```

に変更。

- [ ] **Step 4: テストが通ることを確認**

Run: `npx vitest run src/features/projects/projects-store.test.ts`
Expected: PASS（既存＋新規2件）

- [ ] **Step 5: コミット**

```bash
npm --prefix frontend run format
git add frontend/src/features/projects/projects-store.ts frontend/src/features/projects/projects-store.test.ts frontend/src/app/page.tsx
git commit -m "feat(projects): create にテンプレID指定を追加（既定/空/自作テンプレ）"
```

---

### Task 4: ProvidersTab を「使用LLM」ボタン選択式に

**Files:**
- Modify: `frontend/src/features/settings/ProvidersTab.tsx`（全面書き換え）
- Modify: `frontend/src/features/settings/SettingsPanel.module.css`（LLMボタン・保存メッセージのスタイル追加）
- Modify: `frontend/src/features/settings/ProvidersTab.test.tsx`（全面書き換え）

**Interfaces:**
- Consumes: `ai-settings` の既存API（変更なし）
- Produces: UI のみ（外部IFなし）。aria: LLMボタン=`Claude/ChatGPT/Gemini`、欄=`{LABEL} API キー`/`モデル`、保存後 `role="status"` に「✓ 保存しました」

- [ ] **Step 1: テストを全面書き換え（失敗する状態）**

`ProvidersTab.test.tsx` の describe を差し替え（beforeEach のスタブは既存のまま）:

```tsx
describe('ProvidersTab', () => {
  it('初期表示はLLM選択ボタンのみ（キー入力欄なし）', () => {
    render(<ProvidersTab />);
    expect(screen.getByRole('button', { name: 'Claude' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'ChatGPT' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Gemini' })).toBeInTheDocument();
    expect(screen.queryByLabelText(/API キー/)).toBeNull();
  });

  it('LLMボタンで使用LLMが切り替わり、そのLLMの欄だけが表示される', async () => {
    render(<ProvidersTab />);
    await userEvent.click(screen.getByRole('button', { name: 'ChatGPT' }));
    expect(getAiSettings().activeProvider).toBe('openai');
    expect(screen.getByLabelText('ChatGPT API キー')).toBeInTheDocument();
    expect(screen.queryByLabelText('Claude API キー')).toBeNull();
  });

  it('キー入力→保存で永続化され「保存しました」が表示される', async () => {
    render(<ProvidersTab />);
    await userEvent.click(screen.getByRole('button', { name: 'ChatGPT' }));
    await userEvent.type(screen.getByLabelText('ChatGPT API キー'), 'sk-openai');
    await userEvent.click(screen.getByRole('button', { name: '保存' }));
    expect(getAiSettings().providers.openai.key).toBe('sk-openai');
    expect(screen.getByRole('status')).toHaveTextContent('保存しました');
  });

  it('LLMを切り替えても編集途中のキーは保持される', async () => {
    render(<ProvidersTab />);
    await userEvent.click(screen.getByRole('button', { name: 'ChatGPT' }));
    await userEvent.type(screen.getByLabelText('ChatGPT API キー'), 'sk-openai');
    await userEvent.click(screen.getByRole('button', { name: 'Claude' }));
    await userEvent.click(screen.getByRole('button', { name: 'ChatGPT' }));
    expect(screen.getByLabelText('ChatGPT API キー')).toHaveValue('sk-openai');
  });
});
```

- [ ] **Step 2: 失敗を確認**

Run: `npx vitest run src/features/settings/ProvidersTab.test.tsx`
Expected: 4件 FAIL（現UIは select＋3社常時表示）

- [ ] **Step 3: ProvidersTab.tsx を書き換え**

```tsx
'use client';
import { useEffect, useRef, useState } from 'react';
import {
  getAiSettings,
  setActiveProvider,
  setProviderKey,
  setProviderModel,
  type Provider,
} from '@/lib/storage/ai-settings';
import styles from './SettingsPanel.module.css';

const LABELS: Record<Provider, string> = { claude: 'Claude', openai: 'ChatGPT', gemini: 'Gemini' };
const ORDER: Provider[] = ['claude', 'openai', 'gemini'];

type Edits = Record<Provider, { key: string; model: string }>;

function editsFrom(settings: ReturnType<typeof getAiSettings>): Edits {
  const e = {} as Edits;
  for (const p of ORDER) {
    e[p] = { key: settings.providers[p].key ?? '', model: settings.providers[p].model };
  }
  return e;
}

export function ProvidersTab() {
  const [settings, setSettings] = useState(getAiSettings);
  const [edits, setEdits] = useState<Edits>(() => editsFrom(settings));
  // 開いた直後は「使用LLMを選ぶボタン」だけを見せる（明示的に選ぶと欄が出る）
  const [selected, setSelected] = useState<Provider | null>(null);
  const [saved, setSaved] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refresh = () => setSettings(getAiSettings());
  void settings; // activeProvider の即時永続化のみに使用（表示はボタンで代替）

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const choose = (p: Provider) => {
    setActiveProvider(p);
    setSelected(p);
    refresh();
  };

  const save = () => {
    for (const p of ORDER) {
      setProviderKey(p, edits[p].key);
      setProviderModel(p, edits[p].model);
    }
    refresh();
    setSaved(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setSaved(false), 2000);
  };

  const clear = (p: Provider) => {
    setProviderKey(p, null);
    setEdits((prev) => ({ ...prev, [p]: { ...prev[p], key: '' } }));
    refresh();
  };

  return (
    <div>
      <p id="llm-label">使用LLM</p>
      <div role="group" aria-labelledby="llm-label" className={styles.llmButtons}>
        {ORDER.map((p) => (
          <button
            key={p}
            className={selected === p ? styles.llmActive : ''}
            aria-pressed={selected === p}
            onClick={() => choose(p)}
          >
            {LABELS[p]}
          </button>
        ))}
      </div>
      {selected && (
        <fieldset>
          <legend>{LABELS[selected]}</legend>
          <label htmlFor={`key-${selected}`}>{LABELS[selected]} API キー</label>
          <input
            id={`key-${selected}`}
            type="password"
            value={edits[selected].key}
            onChange={(e) =>
              setEdits((prev) => ({
                ...prev,
                [selected]: { ...prev[selected], key: e.target.value },
              }))
            }
            placeholder="未設定"
          />
          <label htmlFor={`model-${selected}`}>モデル</label>
          <input
            id={`model-${selected}`}
            value={edits[selected].model}
            onChange={(e) =>
              setEdits((prev) => ({
                ...prev,
                [selected]: { ...prev[selected], model: e.target.value },
              }))
            }
          />
          <button onClick={() => clear(selected)}>クリア</button>
          <button onClick={save}>保存</button>
          {saved && (
            <p role="status" className={styles.savedNote}>
              ✓ 保存しました
            </p>
          )}
        </fieldset>
      )}
    </div>
  );
}
```

`SettingsPanel.module.css` 末尾に追加:

```css
.llmButtons {
  display: flex;
  gap: 8px;
  margin: 8px 0 12px;
}
.body button.llmActive {
  background: var(--accent-strong);
  border-color: var(--accent-strong);
  color: var(--on-accent);
}
.savedNote {
  color: var(--accent-strong);
  font-size: 13px;
  margin-top: 6px;
}
```

- [ ] **Step 4: テストが通ることを確認**

Run: `npx vitest run src/features/settings/ProvidersTab.test.tsx`
Expected: PASS（4件）。続けて `npx vitest run src/features/mindmap/MindmapEditor.test.tsx` も緑（設定はモーダル内のため無影響のはず）。

- [ ] **Step 5: コミット**

```bash
npm --prefix frontend run format
git add frontend/src/features/settings/ProvidersTab.tsx frontend/src/features/settings/ProvidersTab.test.tsx frontend/src/features/settings/SettingsPanel.module.css
git commit -m "feat(settings): プロバイダ設定を「使用LLM」ボタン選択式に＋保存フィードバック"
```

---

### Task 5: TemplateTab のテンプレCRUD＋折りたたみ＋区切り（旧 template.ts 削除）

**Files:**
- Create: `frontend/src/features/settings/TemplateNodeList.tsx`
- Create: `frontend/src/features/settings/TemplateNodeList.module.css`
- Modify: `frontend/src/features/settings/TemplateTab.tsx`（全面書き換え）
- Modify: `frontend/src/features/settings/TemplateTab.test.tsx`（全面書き換え）
- Delete: `frontend/src/lib/storage/template.ts` / `frontend/src/lib/storage/template.test.ts`

**Interfaces:**
- Consumes: Task 1 の全API＋`newId`（`@/lib/id`）
- Produces: aria: テンプレ選択=`編集するテンプレート`、ボタン=`＋新規（現在を複製）`/`＋新規（空）`/`リネーム`/`削除`/`保存`/`既定に戻す`（default選択時のみ表示）、行トグル=`展開`/`折りたたむ`

- [ ] **Step 1: テストを全面書き換え（失敗する状態）**

`TemplateTab.test.tsx`:

```tsx
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TemplateTab } from './TemplateTab';
import {
  listTemplates,
  getTemplateNodes,
  DEFAULT_TEMPLATE_ID,
} from '@/lib/storage/templates';
import { DEFAULT_TEMPLATE } from '@/features/seed/load-seed';

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
  });
});

describe('TemplateTab', () => {
  it('初期表示はトップレベルのみ（子は折りたたみ）', () => {
    render(<TemplateTab />);
    expect(screen.getAllByLabelText('項目テキスト')).toHaveLength(DEFAULT_TEMPLATE.length);
  });

  it('展開トグルで子が表示され、再クリックで隠れる', async () => {
    render(<TemplateTab />);
    const kids = DEFAULT_TEMPLATE[0].children?.length ?? 0;
    await userEvent.click(screen.getAllByLabelText('展開')[0]);
    expect(screen.getAllByLabelText('項目テキスト')).toHaveLength(DEFAULT_TEMPLATE.length + kids);
    await userEvent.click(screen.getAllByLabelText('折りたたむ')[0]);
    expect(screen.getAllByLabelText('項目テキスト')).toHaveLength(DEFAULT_TEMPLATE.length);
  });

  it('トップレベル項目のテキストを編集して保存すると反映される', async () => {
    render(<TemplateTab />);
    const first = screen.getAllByLabelText('項目テキスト')[0];
    await userEvent.clear(first);
    await userEvent.type(first, '編集済みカテゴリ');
    await userEvent.click(screen.getByRole('button', { name: '保存' }));
    expect(getTemplateNodes(DEFAULT_TEMPLATE_ID)![0].text).toBe('編集済みカテゴリ');
  });

  it('入れ子項目の編集は展開してから正しいパスに反映される', async () => {
    render(<TemplateTab />);
    await userEvent.click(screen.getAllByLabelText('展開')[0]);
    const inputs = screen.getAllByLabelText('項目テキスト');
    // 展開後: [0]=基本情報, [1]=目的, [2]=背景, [3]=スコープ, ...
    await userEvent.clear(inputs[1]);
    await userEvent.type(inputs[1], '目的(編集)');
    await userEvent.click(screen.getByRole('button', { name: '保存' }));
    const saved = getTemplateNodes(DEFAULT_TEMPLATE_ID)!;
    expect(saved[0].children![0].text).toBe('目的(編集)');
    expect(saved[0].children![1].text).toBe('背景');
    expect(saved[1].text).toBe('スコープ');
  });

  it('＋子で子が追加され、自動で展開される', async () => {
    render(<TemplateTab />);
    const before = screen.getAllByLabelText('項目テキスト').length;
    await userEvent.click(screen.getAllByLabelText('子追加')[0]);
    expect(screen.getAllByLabelText('項目テキスト').length).toBeGreaterThan(before);
  });

  it('既定に戻すと DEFAULT_TEMPLATE の内容へ', async () => {
    render(<TemplateTab />);
    await userEvent.click(screen.getByRole('button', { name: '＋カテゴリ追加' }));
    await userEvent.click(screen.getByRole('button', { name: '保存' }));
    await userEvent.click(screen.getByRole('button', { name: '既定に戻す' }));
    expect(getTemplateNodes(DEFAULT_TEMPLATE_ID)).toHaveLength(DEFAULT_TEMPLATE.length);
  });

  it('複製で新規テンプレが作られ選択が切り替わり、既定ではリネーム/削除が無効', async () => {
    vi.spyOn(window, 'prompt').mockReturnValue('マイテンプレ');
    render(<TemplateTab />);
    expect(screen.getByRole('button', { name: 'リネーム' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '削除' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: '＋新規（現在を複製）' }));
    expect(listTemplates().some((t) => t.name === 'マイテンプレ')).toBe(true);
    const select = screen.getByLabelText('編集するテンプレート') as HTMLSelectElement;
    expect(select.value).not.toBe(DEFAULT_TEMPLATE_ID);
    expect(screen.getByRole('button', { name: 'リネーム' })).toBeEnabled();
  });
});
```

- [ ] **Step 2: 失敗を確認**

Run: `npx vitest run src/features/settings/TemplateTab.test.tsx`
Expected: FAIL（現UIは単一テンプレ・全展開）

- [ ] **Step 3: TemplateNodeList を新規作成**

`TemplateNodeList.module.css`:

```css
.list {
  list-style: none;
  padding-left: 16px;
}
.item {
  margin: 4px 0;
}
/* トップレベルのカテゴリ間は余白＋区切り線で切れ目を明示する */
.topItem {
  margin: 4px 0 10px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--border);
}
.row {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.toggle {
  border: none;
  background: transparent;
  cursor: pointer;
  color: var(--muted);
  width: 20px;
  padding: 0;
}
.toggle:hover {
  color: var(--accent-strong);
}
.togglePlaceholder {
  display: inline-block;
  width: 20px;
}
```

`TemplateNodeList.tsx`:

```tsx
'use client';
import type { SeedNode } from '@/features/seed/load-seed';
import styles from './TemplateNodeList.module.css';

interface Props {
  nodes: SeedNode[];
  path: string; // 親までのパス（"0.2" 形式）。ルートは ''
  expanded: Set<string>;
  onToggle: (path: string) => void;
  onChange: (next: SeedNode[]) => void;
}

// テンプレの再帰編集リスト。子を持つ行は ▸/▾ で折りたたみできる（初期は折りたたみ）。
export function TemplateNodeList({ nodes, path, expanded, onToggle, onChange }: Props) {
  const update = (i: number, next: SeedNode) => {
    const copy = [...nodes];
    copy[i] = next;
    onChange(copy);
  };
  const remove = (i: number) => onChange(nodes.filter((_, j) => j !== i));
  const isTop = path === '';

  return (
    <ul className={styles.list}>
      {nodes.map((n, i) => {
        const p = isTop ? String(i) : `${path}.${i}`;
        const hasChildren = !!n.children && n.children.length > 0;
        const open = expanded.has(p);
        return (
          <li key={i} className={isTop ? styles.topItem : styles.item}>
            <span className={styles.row}>
              {hasChildren ? (
                <button
                  className={styles.toggle}
                  aria-label={open ? '折りたたむ' : '展開'}
                  onClick={() => onToggle(p)}
                >
                  {open ? '▾' : '▸'}
                </button>
              ) : (
                <span className={styles.togglePlaceholder} />
              )}
              <input
                aria-label="項目テキスト"
                value={n.text}
                onChange={(e) => update(i, { ...n, text: e.target.value })}
              />
              <button
                aria-label="子追加"
                onClick={() => {
                  update(i, { ...n, children: [...(n.children ?? []), { text: '新項目' }] });
                  if (!open) onToggle(p); // 追加した子が見えるよう自動展開
                }}
              >
                ＋子
              </button>
              <button aria-label="削除" onClick={() => remove(i)}>
                ✕
              </button>
            </span>
            {hasChildren && open && (
              <TemplateNodeList
                nodes={n.children!}
                path={p}
                expanded={expanded}
                onToggle={onToggle}
                onChange={(childNext) => update(i, { ...n, children: childNext })}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}
```

- [ ] **Step 4: TemplateTab.tsx を書き換え**

```tsx
'use client';
import { useState } from 'react';
import type { SeedNode } from '@/features/seed/load-seed';
import {
  listTemplates,
  getTemplateNodes,
  createTemplate,
  renameTemplate,
  removeTemplate,
  updateTemplateNodes,
  resetDefaultTemplate,
  DEFAULT_TEMPLATE_ID,
} from '@/lib/storage/templates';
import { newId } from '@/lib/id';
import { TemplateNodeList } from './TemplateNodeList';

// 破壊的編集を避けるため常にディープコピーで扱う。
const clone = (t: SeedNode[]): SeedNode[] => structuredClone(t);

export function TemplateTab() {
  const [templates, setTemplates] = useState(() => listTemplates());
  const [selectedId, setSelectedId] = useState(DEFAULT_TEMPLATE_ID);
  const [tree, setTree] = useState<SeedNode[]>(() =>
    clone(getTemplateNodes(DEFAULT_TEMPLATE_ID) ?? []),
  );
  // 展開済みパス集合（"0", "0.2" 形式）。初期は空＝トップレベルのみ表示。
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const isDefault = selectedId === DEFAULT_TEMPLATE_ID;
  const refresh = () => setTemplates(listTemplates());

  const select = (id: string) => {
    setSelectedId(id);
    setTree(clone(getTemplateNodes(id) ?? []));
    setExpanded(new Set());
  };

  const save = () => {
    updateTemplateNodes(selectedId, tree, new Date().toISOString());
    refresh();
  };

  const addNew = (nodes: SeedNode[]) => {
    const name = window.prompt('テンプレート名', '新しいテンプレート');
    if (!name || !name.trim()) return;
    const id = newId();
    createTemplate({ id, name: name.trim(), nodes, now: new Date().toISOString() });
    refresh();
    select(id);
  };

  const rename = () => {
    const cur = templates.find((t) => t.id === selectedId);
    const name = window.prompt('新しいテンプレート名', cur?.name ?? '');
    if (!name || !name.trim()) return;
    renameTemplate(selectedId, name.trim(), new Date().toISOString());
    refresh();
  };

  const remove = () => {
    const cur = templates.find((t) => t.id === selectedId);
    if (!window.confirm(`「${cur?.name}」を削除しますか？`)) return;
    removeTemplate(selectedId);
    refresh();
    select(DEFAULT_TEMPLATE_ID);
  };

  const reset = () => {
    resetDefaultTemplate(new Date().toISOString());
    refresh();
    select(DEFAULT_TEMPLATE_ID);
  };

  const toggle = (path: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });

  return (
    <div>
      <label htmlFor="template-select">編集するテンプレート</label>
      <select id="template-select" value={selectedId} onChange={(e) => select(e.target.value)}>
        {templates.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
      </select>
      <div>
        <button onClick={() => addNew(clone(tree))}>＋新規（現在を複製）</button>
        <button onClick={() => addNew([])}>＋新規（空）</button>
        <button onClick={rename} disabled={isDefault}>
          リネーム
        </button>
        <button onClick={remove} disabled={isDefault}>
          削除
        </button>
      </div>
      <p>新規プロジェクト作成時に、ここで編集したテンプレートを選べます。</p>
      <TemplateNodeList
        nodes={tree}
        path=""
        expanded={expanded}
        onToggle={toggle}
        onChange={(next) => setTree([...next])}
      />
      <button onClick={() => setTree([...tree, { text: '新しいカテゴリ' }])}>＋カテゴリ追加</button>
      <div style={{ marginTop: 12 }}>
        <button onClick={save}>保存</button>
        {isDefault && <button onClick={reset}>既定に戻す</button>}
      </div>
    </div>
  );
}
```

- [ ] **Step 5: 旧 template.ts を削除**

```bash
git rm frontend/src/lib/storage/template.ts frontend/src/lib/storage/template.test.ts
```

`grep -rn "storage/template'" frontend/src` が 0 件であることを確認（Task 2/3 で他の参照は置換済み）。

- [ ] **Step 6: テストが通ることを確認**

Run: `npx vitest run src/features/settings/TemplateTab.test.tsx && npx vitest run src/lib/storage`
Expected: PASS

- [ ] **Step 7: コミット**

```bash
npm --prefix frontend run format
git add -A frontend/src/features/settings frontend/src/lib/storage
git commit -m "feat(settings): テンプレ複数管理UI＋折りたたみ/区切り（旧単一テンプレAPI撤去）"
```

---

### Task 6: 新規プロジェクトダイアログ（名前＋テンプレ選択）

**Files:**
- Create: `frontend/src/features/projects/NewProjectDialog.tsx`
- Create: `frontend/src/features/projects/NewProjectDialog.module.css`
- Test: `frontend/src/features/projects/NewProjectDialog.test.tsx`
- Modify: `frontend/src/features/projects/ProjectSidebar.tsx`（＋新規→ダイアログ）
- Modify: `frontend/src/features/projects/ProjectSidebar.test.tsx`（ダイアログ経由に更新）

**Interfaces:**
- Consumes: Task 3 の `create(name, templateId)`、Task 1 の `listTemplates/BLANK_TEMPLATE_ID/DEFAULT_TEMPLATE_ID`
- Produces: `<NewProjectDialog onClose={() => void} />`。aria: dialog=`新規プロジェクト`、入力=`名前`、radio=テンプレ名＋`空（ルートのみ）`、ボタン=`作成`/`キャンセル`

- [ ] **Step 1: 失敗するテストを書く**

`NewProjectDialog.test.tsx`:

```tsx
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NewProjectDialog } from './NewProjectDialog';
import { useProjectsStore } from './projects-store';
import { loadProjectDoc } from '@/lib/storage/projects';
import { createTemplate } from '@/lib/storage/templates';

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
  });
  useProjectsStore.getState().refresh();
});

describe('NewProjectDialog', () => {
  it('テンプレートを選んで作成すると、その内容で doc が生成される', async () => {
    createTemplate({
      id: 'tpl1',
      name: 'マイテンプレ',
      nodes: [{ text: 'X', children: [{ text: 'Y' }] }],
      now: '2026-07-15T00:00:00.000Z',
    });
    const onClose = vi.fn();
    render(<NewProjectDialog onClose={onClose} />);
    await userEvent.clear(screen.getByLabelText('名前'));
    await userEvent.type(screen.getByLabelText('名前'), 'P1');
    await userEvent.click(screen.getByRole('radio', { name: 'マイテンプレ' }));
    await userEvent.click(screen.getByRole('button', { name: '作成' }));
    expect(onClose).toHaveBeenCalled();
    const s = useProjectsStore.getState();
    expect(s.projects.some((p) => p.name === 'P1')).toBe(true);
    const doc = loadProjectDoc(s.activeId!)!;
    const rootChildren = doc.nodes[doc.rootId].childrenIds;
    expect(rootChildren.map((c) => doc.nodes[c].text)).toEqual(['X']);
  });

  it('「空（ルートのみ）」で作成するとルートのみの doc になる', async () => {
    render(<NewProjectDialog onClose={() => {}} />);
    await userEvent.click(screen.getByRole('radio', { name: '空（ルートのみ）' }));
    await userEvent.click(screen.getByRole('button', { name: '作成' }));
    const s = useProjectsStore.getState();
    const doc = loadProjectDoc(s.activeId!)!;
    expect(doc.nodes[doc.rootId].childrenIds).toHaveLength(0);
  });

  it('名前が空だと作成できない', async () => {
    render(<NewProjectDialog onClose={() => {}} />);
    await userEvent.clear(screen.getByLabelText('名前'));
    expect(screen.getByRole('button', { name: '作成' })).toBeDisabled();
  });
});
```

- [ ] **Step 2: 失敗を確認**

Run: `npx vitest run src/features/projects/NewProjectDialog.test.tsx`
Expected: FAIL（モジュールが存在しない）

- [ ] **Step 3: 実装**

`NewProjectDialog.module.css`:

```css
.backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.3);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
}
.panel {
  background: #fff;
  border-radius: 10px;
  padding: 16px;
  width: min(360px, 92vw);
}
.panel h3 {
  margin-bottom: 8px;
}
.name {
  width: 100%;
  box-sizing: border-box;
  padding: 6px;
  border: 1px solid var(--border);
  border-radius: 6px;
}
.name:focus {
  outline: 2px solid var(--accent);
  outline-offset: -1px;
}
.sectionLabel {
  margin: 10px 0 4px;
  font-size: 13px;
  color: var(--muted);
}
.radioRow {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 4px 0;
  font-size: 14px;
}
.actions {
  display: flex;
  gap: 8px;
  margin-top: 12px;
}
.create {
  background: var(--accent-strong);
  color: var(--on-accent);
  border: none;
  border-radius: 6px;
  padding: 6px 14px;
  cursor: pointer;
}
.create:disabled {
  opacity: 0.5;
  cursor: default;
}
.cancel {
  background: transparent;
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 6px 14px;
  cursor: pointer;
}
```

`NewProjectDialog.tsx`:

```tsx
'use client';
import { useState } from 'react';
import { useProjectsStore } from './projects-store';
import { listTemplates, BLANK_TEMPLATE_ID, DEFAULT_TEMPLATE_ID } from '@/lib/storage/templates';
import styles from './NewProjectDialog.module.css';

export function NewProjectDialog({ onClose }: { onClose: () => void }) {
  const projects = useProjectsStore((s) => s.projects);
  const create = useProjectsStore((s) => s.create);
  const [templates] = useState(() => listTemplates());
  const [name, setName] = useState(`プロジェクト${projects.length + 1}`);
  const [templateId, setTemplateId] = useState<string>(DEFAULT_TEMPLATE_ID);

  const submit = () => {
    if (!name.trim()) return;
    create(name.trim(), templateId);
    onClose();
  };

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div
        className={styles.panel}
        role="dialog"
        aria-label="新規プロジェクト"
        onClick={(e) => e.stopPropagation()}
      >
        <h3>新規プロジェクト</h3>
        <label htmlFor="np-name">名前</label>
        <input
          id="np-name"
          className={styles.name}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <p id="np-tpl-label" className={styles.sectionLabel}>
          テンプレート
        </p>
        <div role="radiogroup" aria-labelledby="np-tpl-label">
          {templates.map((t) => (
            <label key={t.id} className={styles.radioRow}>
              <input
                type="radio"
                name="np-template"
                value={t.id}
                checked={templateId === t.id}
                onChange={() => setTemplateId(t.id)}
              />
              {t.name}
            </label>
          ))}
          <label className={styles.radioRow}>
            <input
              type="radio"
              name="np-template"
              value={BLANK_TEMPLATE_ID}
              checked={templateId === BLANK_TEMPLATE_ID}
              onChange={() => setTemplateId(BLANK_TEMPLATE_ID)}
            />
            空（ルートのみ）
          </label>
        </div>
        <div className={styles.actions}>
          <button className={styles.create} onClick={submit} disabled={!name.trim()}>
            作成
          </button>
          <button className={styles.cancel} onClick={onClose}>
            キャンセル
          </button>
        </div>
      </div>
    </div>
  );
}
```

`ProjectSidebar.tsx` の変更（3箇所）:

1. import に追加: `import { NewProjectDialog } from './NewProjectDialog';`
2. `const create = useProjectsStore((s) => s.create);` 行を削除し、state を追加: `const [newOpen, setNewOpen] = useState(false);`
3. ＋新規ボタンの onClick を `() => setNewOpen(true)` に差し替え、末尾の `{settingsOpen && ...}` の隣に `{newOpen && <NewProjectDialog onClose={() => setNewOpen(false)} />}` を追加:

```tsx
        <button
          className={styles.new}
          aria-label={collapsed ? '新規プロジェクト' : undefined}
          onClick={() => setNewOpen(true)}
        >
          {collapsed ? '＋' : '＋ 新規'}
        </button>
```

```tsx
      {newOpen && <NewProjectDialog onClose={() => setNewOpen(false)} />}
      {settingsOpen && <SettingsPanel onClose={() => setSettingsOpen(false)} />}
```

`ProjectSidebar.test.tsx` の1本目を差し替え:

```tsx
  it('プロジェクト一覧を表示し、＋新規はダイアログ経由で追加できる', async () => {
    useProjectsStore.getState().create('A');
    render(<ProjectSidebar />);
    expect(screen.getByText('A')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '＋ 新規' }));
    await userEvent.click(screen.getByRole('button', { name: '作成' }));
    expect(useProjectsStore.getState().projects.length).toBe(2);
  });
```

- [ ] **Step 4: テストが通ることを確認**

Run: `npx vitest run src/features/projects`
Expected: PASS（NewProjectDialog 3件＋ProjectSidebar 2件＋projects-store 全件）

- [ ] **Step 5: コミット**

```bash
npm --prefix frontend run format
git add frontend/src/features/projects
git commit -m "feat(projects): 新規プロジェクトダイアログ（名前＋テンプレ選択・空テンプレ対応）"
```

---

### Task 7: 全体検証＋ヘッドレス実機スモーク

**Files:**
- なし（検証のみ。スモークはスクラッチパッドの `smoke.cjs` を拡張）

- [ ] **Step 1: フルスイート＋lint＋build**

Run: `cd frontend && npm test && npm run lint && npm run build`
Expected: すべて緑（テスト 185 前後）

- [ ] **Step 2: ヘッドレス実機スモーク**

stale :3000 を掃除して `just dev` 起動後、既存スモークに以下シナリオを追加して実行:
- 設定→プロバイダ: 初期はボタン3つのみ → ChatGPT クリック → `ChatGPT API キー` 欄出現 → 入力→保存 → `保存しました` 表示。
- 設定→テンプレート: 行数がトップレベル数と一致 → `展開` クリックで増える → `＋新規（現在を複製）`（prompt は page.on('dialog') で受理）→ select 切替を確認。
- サイドバー `＋ 新規` → ダイアログ表示 → `空（ルートのみ）` 選択 → 作成 → キャンバスがルート1ノードのみ。
- スクリーンショット取得 → 目視確認。

- [ ] **Step 3: CURRENT_TASK.md / progress.md 更新・ユーザーへ提示**

結果とスクショを提示し、**PR #12 に追加済みコミットとして進める**ことを報告（fold/別PR の再確認は不要＝この作業は既に同ブランチ上）。

---

## Self-Review 結果

- **Spec coverage**: ①使用LLM=Task 4／②折りたたみ・区切り=Task 5／③ストレージ・移行=Task 1、バックアップ=Task 2、create(templateId)=Task 3、CRUD UI=Task 5、ダイアログ=Task 6／検証=Task 7。ギャップなし。
- **Placeholder scan**: なし（全ステップ実コード）。
- **Type consistency**: `TemplateEntry`／`createTemplate({id,name,nodes,now})`／`create(name, templateId?)`／`BLANK_TEMPLATE_ID` は Task 1→3→6 で一致。`listTemplates(now?)` の省略可能引数は読み出し専用パスのみ使用。
