# マインドマップ要件定義アプリ — Phase C（AI操作: 提案 / 漏れ確認 / 修正）実装計画

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `Cmd/Ctrl+K` のコマンドパレットから、AI（Claude Code headless `claude -p`）を使って「次に決める内容の提案」「漏れ確認」「ノードの修正」を実行できるようにする。AIによる追加はステージング（`origin:'ai'`）として挿入し、Cmd+Enter で確定 / Esc で取消できる。

**Architecture:** プロンプト生成とレスポンス schema は純粋モジュール（`features/ai/ops.ts`）。`claude -p` の起動・envelope 解析・zod 検証・1回リトライは注入可能なランナー（`features/ai/claude-runner.ts`）に閉じ、テストではフェイクを注入。Next API Route `/api/ai` が op ごとにプロンプトを組み立て、ランナーを呼び、結果を返す。ストアが結果を適用し、AI由来ノードを `stagedIds` で追跡して確定/取消する。パレット UI は既存 keymap の `palette` アクションから開く。

**Tech Stack:** Phase A/B と同一（Next.js 16 / TypeScript strict / zustand / zod / Vitest / Playwright）＋ `node:child_process`（サーバ側で `claude` CLI 起動）。

## Global Constraints

- アプリの実体は `frontend/` 配下。`any` 禁止、TypeScript strict、1ファイル150行以内。
- ディレクトリ3層。副作用（プロセス起動）は `claude-runner.ts`（サーバ専用）と API Route に閉じる。プロンプト生成・schema・適用ロジックは純粋に保つ。
- AI 由来ノードは `origin: 'ai'`（Phase A の型・NodeCard の色分けを再利用）。
- `claude -p` 起動: `claude -p <prompt> --output-format json --model claude-haiku-4-5-20251001`。stdout は envelope JSON。`envelope.result`（文字列）が本文。`is_error` が true / `subtype !== 'success'` なら失敗。
- 構造化出力: モデルには「JSON のみ返す」よう指示。`envelope.result` を `JSON.parse` → zod 検証。失敗時は1回だけ再試行し、なお失敗なら中断（ツリー無変更）。
- claude CLI 不在/未認証や解析失敗は API が 500＋メッセージを返し、UI はバナー表示。編集は継続可能。
- コミットは日本語 Conventional Commits。TDD。

---

## ファイル構成（Phase C）

- `frontend/src/features/ai/types.ts` — `AiOp`, `SuggestResult`, `GapsResult`, `RewriteResult`。
- `frontend/src/features/ai/ops.ts` — プロンプトビルダー（純粋）＋ zod schema。
- `frontend/src/features/ai/ops.test.ts`
- `frontend/src/features/ai/claude-runner.ts` — envelope 解析（純粋）＋ 注入可能な `runStructured` ＋ 実 spawn。
- `frontend/src/features/ai/claude-runner.test.ts`
- `frontend/src/app/api/ai/route.ts` — POST: op を実行して結果を返す。
- `frontend/src/lib/ai-client.ts` — `runAi(...)`。
- `frontend/src/lib/ai-client.test.ts`
- `frontend/src/features/mindmap/model/tree-ops.ts` — `setOrigin` を追記。
- `frontend/src/features/mindmap/model/tree-ops.test.ts` — `setOrigin` テスト追記。
- `frontend/src/features/mindmap/model/store.ts` — `stagedIds` と AI 適用/確定/取消アクションを追記（150行超のため一部を `store-ai.ts` に分離）。
- `frontend/src/features/mindmap/model/store-ai.ts` — AI 適用ロジック（純粋ヘルパ）。
- `frontend/src/features/mindmap/model/store-ai.test.ts`
- `frontend/src/features/ai/CommandPalette.tsx` — Mod+K パレット UI。
- `frontend/src/features/ai/CommandPalette.module.css`
- `frontend/src/features/mindmap/MindmapEditor.tsx` — パレット表示・AI実行・staging 確定/取消の配線。
- `frontend/src/features/mindmap/MindmapEditor.test.tsx` — 追記。
- `frontend/e2e/ai.spec.ts` — `/api/ai` をモックした E2E。

---

## Task 1: AI 型・プロンプトビルダー・schema（純粋）

**Files:**
- Create: `frontend/src/features/ai/types.ts`, `frontend/src/features/ai/ops.ts`
- Test: `frontend/src/features/ai/ops.test.ts`

**Interfaces:**
- Consumes: `MindmapDoc`（types）, `serializeToMarkdown`（`@/features/export/serialize`）
- Produces:
  - `type AiOp = 'suggest' | 'gaps' | 'rewrite'`
  - `interface SuggestResult { suggestions: { text: string; note?: string }[] }`
  - `interface GapsResult { missing: { parentId: string; text: string }[] }`
  - `interface RewriteResult { text: string; note?: string }`
  - `SuggestSchema`, `GapsSchema`, `RewriteSchema`（zod、上記に一致）
  - `buildSuggestPrompt(doc, targetId): string`
  - `buildGapsPrompt(doc): string`
  - `buildRewritePrompt(doc, targetId, instruction): string`
  - `outlineWithIds(doc): string`（各行 `- [id] text`、preorder）

- [ ] **Step 1: 失敗するテストを書く**

`frontend/src/features/ai/ops.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import type { MindmapDoc } from '@/features/mindmap/model/types';
import {
  SuggestSchema, GapsSchema, RewriteSchema,
  buildSuggestPrompt, buildGapsPrompt, buildRewritePrompt, outlineWithIds,
} from './ops';

function doc(): MindmapDoc {
  return {
    version: 1, projectName: 'proj', rootId: 'root',
    nodes: {
      root: { id: 'root', text: 'proj', parentId: null, childrenIds: ['nfr'], status: 'todo' },
      nfr: { id: 'nfr', text: '非機能要件', parentId: 'root', childrenIds: ['perf'], status: 'todo' },
      perf: { id: 'perf', text: '性能', parentId: 'nfr', childrenIds: [], status: 'todo' },
    },
  };
}

describe('ops schemas', () => {
  it('SuggestSchema accepts a valid payload and rejects a bad one', () => {
    expect(SuggestSchema.safeParse({ suggestions: [{ text: '可用性' }] }).success).toBe(true);
    expect(SuggestSchema.safeParse({ suggestions: [{ text: 1 }] }).success).toBe(false);
  });
  it('GapsSchema requires parentId and text', () => {
    expect(GapsSchema.safeParse({ missing: [{ parentId: 'nfr', text: '拡張性' }] }).success).toBe(true);
    expect(GapsSchema.safeParse({ missing: [{ text: 'x' }] }).success).toBe(false);
  });
  it('RewriteSchema accepts text with optional note', () => {
    expect(RewriteSchema.safeParse({ text: 'a', note: 'b' }).success).toBe(true);
    expect(RewriteSchema.safeParse({}).success).toBe(false);
  });
});

describe('prompt builders', () => {
  it('outlineWithIds lists every node with its id in preorder', () => {
    const o = outlineWithIds(doc());
    expect(o).toContain('[nfr] 非機能要件');
    expect(o).toContain('[perf] 性能');
    expect(o.indexOf('[nfr]')).toBeLessThan(o.indexOf('[perf]'));
  });
  it('buildSuggestPrompt includes the target path and asks for JSON only', () => {
    const p = buildSuggestPrompt(doc(), 'nfr');
    expect(p).toContain('非機能要件');
    expect(p).toContain('性能'); // existing child mentioned
    expect(p).toMatch(/JSON/);
  });
  it('buildGapsPrompt includes the outline with ids', () => {
    expect(buildGapsPrompt(doc())).toContain('[nfr] 非機能要件');
  });
  it('buildRewritePrompt includes the node text and the instruction', () => {
    const p = buildRewritePrompt(doc(), 'perf', 'もっと具体的に');
    expect(p).toContain('性能');
    expect(p).toContain('もっと具体的に');
  });
});
```

- [ ] **Step 2: テストが失敗することを確認**

Run: `cd frontend && npx vitest run src/features/ai/ops.test.ts`
Expected: FAIL（モジュール未作成）。

- [ ] **Step 3: 実装を書く**

`frontend/src/features/ai/types.ts`:

```ts
export type AiOp = 'suggest' | 'gaps' | 'rewrite';

export interface SuggestResult {
  suggestions: { text: string; note?: string }[];
}
export interface GapsResult {
  missing: { parentId: string; text: string }[];
}
export interface RewriteResult {
  text: string;
  note?: string;
}
```

`frontend/src/features/ai/ops.ts`:

```ts
import { z } from 'zod';
import type { MindmapDoc } from '@/features/mindmap/model/types';

export const SuggestSchema = z.object({
  suggestions: z.array(z.object({ text: z.string().min(1), note: z.string().optional() })).max(8),
});
export const GapsSchema = z.object({
  missing: z.array(z.object({ parentId: z.string().min(1), text: z.string().min(1) })).max(12),
});
export const RewriteSchema = z.object({ text: z.string().min(1), note: z.string().optional() });

function ancestorsPath(doc: MindmapDoc, id: string): string {
  const names: string[] = [];
  let cur: string | null = id;
  while (cur) {
    const n = doc.nodes[cur];
    if (!n) break;
    names.unshift(n.text);
    cur = n.parentId;
  }
  return names.join(' > ');
}

export function outlineWithIds(doc: MindmapDoc): string {
  const lines: string[] = [];
  const walk = (id: string, depth: number) => {
    const n = doc.nodes[id];
    if (!n) return;
    lines.push(`${'  '.repeat(depth)}- [${id}] ${n.text}`);
    n.childrenIds.forEach((c) => walk(c, depth + 1));
  };
  doc.nodes[doc.rootId].childrenIds.forEach((c) => walk(c, 0));
  return lines.join('\n');
}

const JSON_ONLY = '出力は指定の JSON のみ。前後に文章・コードフェンス・説明を付けないこと。';

export function buildSuggestPrompt(doc: MindmapDoc, targetId: string): string {
  const node = doc.nodes[targetId];
  const kids = node.childrenIds.map((c) => doc.nodes[c]?.text).filter(Boolean);
  return [
    'あなたは新規プロジェクトの要件定義を支援するアシスタントです。',
    'マインドマップの対象ノードの配下で「次に決めるべき項目」を提案します。',
    `対象ノードのパス: ${ancestorsPath(doc, targetId)}`,
    kids.length ? `既存の子項目: ${kids.join(' / ')}` : '（子項目はまだありません）',
    '既存と重複しない、要件定義で確認すべき具体的な子項目を3〜6個提案してください。',
    JSON_ONLY,
    '形式: {"suggestions":[{"text":"項目名","note":"任意の補足"}]}',
  ].join('\n');
}

export function buildGapsPrompt(doc: MindmapDoc): string {
  return [
    'あなたは新規プロジェクトの要件定義レビュアーです。',
    '以下は現在のマインドマップ（各行 [id] 見出し）です:',
    outlineWithIds(doc),
    '',
    '要件定義として確認漏れになりがちなトピックを洗い出し、追加すべき親ノードの id とともに返してください。',
    'parentId は上の一覧に存在する id から選ぶこと。既にある項目は除外。',
    JSON_ONLY,
    '形式: {"missing":[{"parentId":"上の一覧のid","text":"不足トピック"}]}',
  ].join('\n');
}

export function buildRewritePrompt(doc: MindmapDoc, targetId: string, instruction: string): string {
  const node = doc.nodes[targetId];
  return [
    'あなたは要件定義の記述を整えるアシスタントです。',
    `対象ノードの見出し: ${node.text}`,
    node.note ? `対象ノードの補足: ${node.note}` : '（補足なし）',
    `指示: ${instruction}`,
    '指示に従って見出し（text）を書き換え、必要なら補足（note）を付けてください。',
    JSON_ONLY,
    '形式: {"text":"新しい見出し","note":"任意の補足"}',
  ].join('\n');
}
```

- [ ] **Step 4: テストが通ることを確認**

Run: `cd frontend && npx vitest run src/features/ai/ops.test.ts`
Expected: PASS（7 ケース）。

- [ ] **Step 5: Commit**

```bash
git add frontend/src/features/ai/types.ts frontend/src/features/ai/ops.ts frontend/src/features/ai/ops.test.ts
git commit -m "feat: AI操作のプロンプトビルダーと zod schema を実装"
```

---

## Task 2: Claude ランナー（envelope 解析・検証・リトライ）

**Files:**
- Create: `frontend/src/features/ai/claude-runner.ts`
- Test: `frontend/src/features/ai/claude-runner.test.ts`

**Interfaces:**
- Consumes: zod schema（Task 1）
- Produces:
  - `parseClaudeEnvelope(stdout: string): string` — envelope をパースし `result` 文字列を返す。`is_error`/`subtype!=='success'`/JSON不正なら throw。
  - `type RawRunner = (prompt: string, model: string) => Promise<string>` — envelope.result 文字列を返す関数型。
  - `runStructured<T>(run: RawRunner, prompt: string, schema: ZodType<T>, model: string): Promise<T>` — run→`stripFences`→`JSON.parse`→`schema.safeParse`、失敗時1回リトライ、なお失敗で throw。
  - `spawnClaude: RawRunner` — 実際に `claude -p` を起動する RawRunner（`node:child_process` の `execFile`）。

- [ ] **Step 1: 失敗するテストを書く**

`frontend/src/features/ai/claude-runner.test.ts`:

```ts
import { describe, it, expect, vi } from 'vitest';
import { z } from 'zod';
import { parseClaudeEnvelope, runStructured } from './claude-runner';

const ok = (result: string) =>
  JSON.stringify({ type: 'result', subtype: 'success', is_error: false, result });

describe('parseClaudeEnvelope', () => {
  it('returns the result string on success', () => {
    expect(parseClaudeEnvelope(ok('{"a":1}'))).toBe('{"a":1}');
  });
  it('throws on is_error', () => {
    expect(() => parseClaudeEnvelope(JSON.stringify({ subtype: 'error', is_error: true, result: '' }))).toThrow();
  });
  it('throws on non-JSON stdout', () => {
    expect(() => parseClaudeEnvelope('not json')).toThrow();
  });
});

describe('runStructured', () => {
  const schema = z.object({ text: z.string() });

  it('parses and validates a good response', async () => {
    const run = vi.fn(async () => '{"text":"hi"}');
    expect(await runStructured(run, 'p', schema, 'm')).toEqual({ text: 'hi' });
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('retries once then succeeds', async () => {
    const run = vi.fn().mockResolvedValueOnce('garbage').mockResolvedValueOnce('{"text":"ok"}');
    expect(await runStructured(run, 'p', schema, 'm')).toEqual({ text: 'ok' });
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('throws after two failures', async () => {
    const run = vi.fn(async () => 'garbage');
    await expect(runStructured(run, 'p', schema, 'm')).rejects.toThrow();
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('strips code fences before parsing', async () => {
    const run = vi.fn(async () => '```json\n{"text":"fenced"}\n```');
    expect(await runStructured(run, 'p', schema, 'm')).toEqual({ text: 'fenced' });
  });
});
```

- [ ] **Step 2: テストが失敗することを確認**

Run: `cd frontend && npx vitest run src/features/ai/claude-runner.test.ts`
Expected: FAIL。

- [ ] **Step 3: 実装を書く**

`frontend/src/features/ai/claude-runner.ts`:

```ts
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { ZodType } from 'zod';

const execFileAsync = promisify(execFile);

export function parseClaudeEnvelope(stdout: string): string {
  let env: { subtype?: string; is_error?: boolean; result?: unknown };
  try {
    env = JSON.parse(stdout);
  } catch {
    throw new Error('claude の出力を JSON として解析できませんでした');
  }
  if (env.is_error || env.subtype !== 'success' || typeof env.result !== 'string') {
    throw new Error('claude の実行に失敗しました');
  }
  return env.result;
}

function stripFences(text: string): string {
  const m = text.trim().match(/^```(?:json)?\s*([\s\S]*?)\s*```$/);
  return (m ? m[1] : text).trim();
}

export type RawRunner = (prompt: string, model: string) => Promise<string>;

export async function runStructured<T>(
  run: RawRunner,
  prompt: string,
  schema: ZodType<T>,
  model: string,
): Promise<T> {
  let lastErr = '';
  for (let attempt = 0; attempt < 2; attempt++) {
    const text = await run(prompt, model);
    try {
      const parsed = schema.safeParse(JSON.parse(stripFences(text)));
      if (parsed.success) return parsed.data;
      lastErr = parsed.error.message;
    } catch (e) {
      lastErr = e instanceof Error ? e.message : String(e);
    }
  }
  throw new Error(`AI応答の解析に失敗しました: ${lastErr}`);
}

export const spawnClaude: RawRunner = async (prompt, model) => {
  const { stdout } = await execFileAsync(
    'claude',
    ['-p', prompt, '--output-format', 'json', '--model', model],
    { maxBuffer: 10 * 1024 * 1024, timeout: 60_000 },
  );
  return parseClaudeEnvelope(stdout);
};
```

- [ ] **Step 4: テストが通ることを確認**

Run: `cd frontend && npx vitest run src/features/ai/claude-runner.test.ts`
Expected: PASS（7 ケース）。

- [ ] **Step 5: Commit**

```bash
git add frontend/src/features/ai/claude-runner.ts frontend/src/features/ai/claude-runner.test.ts
git commit -m "feat: claude -p ランナー（envelope解析・zod検証・1回リトライ）を実装"
```

---

## Task 3: `/api/ai` ルートと `runAi` クライアント

**Files:**
- Create: `frontend/src/app/api/ai/route.ts`, `frontend/src/lib/ai-client.ts`
- Test: `frontend/src/lib/ai-client.test.ts`

**Interfaces:**
- Consumes: Task 1（ops）, Task 2（runStructured/spawnClaude）, `MindmapDoc`
- Produces:
  - API `POST /api/ai`（body: `{ op: AiOp; doc: MindmapDoc; targetId?: string; instruction?: string }`）→ op に応じて結果 JSON。失敗時 500 `{ error }`。
  - `runAi(body): Promise<SuggestResult | GapsResult | RewriteResult>`（`@/lib/ai-client`）

- [ ] **Step 1: API ルートを実装**

`frontend/src/app/api/ai/route.ts`:

```ts
import { NextResponse } from 'next/server';
import type { MindmapDoc } from '@/features/mindmap/model/types';
import type { AiOp } from '@/features/ai/types';
import {
  buildSuggestPrompt, buildGapsPrompt, buildRewritePrompt,
  SuggestSchema, GapsSchema, RewriteSchema,
} from '@/features/ai/ops';
import { runStructured, spawnClaude } from '@/features/ai/claude-runner';

const MODEL = 'claude-haiku-4-5-20251001';

interface Body {
  op: AiOp;
  doc: MindmapDoc;
  targetId?: string;
  instruction?: string;
}

export async function POST(req: Request) {
  try {
    const { op, doc, targetId, instruction } = (await req.json()) as Body;
    if (op === 'suggest') {
      if (!targetId) throw new Error('targetId が必要です');
      const r = await runStructured(spawnClaude, buildSuggestPrompt(doc, targetId), SuggestSchema, MODEL);
      return NextResponse.json(r);
    }
    if (op === 'gaps') {
      const r = await runStructured(spawnClaude, buildGapsPrompt(doc), GapsSchema, MODEL);
      return NextResponse.json(r);
    }
    if (op === 'rewrite') {
      if (!targetId || !instruction) throw new Error('targetId と instruction が必要です');
      const r = await runStructured(spawnClaude, buildRewritePrompt(doc, targetId, instruction), RewriteSchema, MODEL);
      return NextResponse.json(r);
    }
    throw new Error(`未知の op: ${String(op)}`);
  } catch (e) {
    const message = e instanceof Error ? e.message : 'unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
```

- [ ] **Step 2: クライアントの失敗するテストを書く**

`frontend/src/lib/ai-client.test.ts`:

```ts
import { describe, it, expect, vi, afterEach } from 'vitest';
import { runAi } from './ai-client';
import type { MindmapDoc } from '@/features/mindmap/model/types';

const doc: MindmapDoc = {
  version: 1, projectName: 't', rootId: 'root',
  nodes: { root: { id: 'root', text: 'r', parentId: null, childrenIds: [], status: 'todo' } },
};

afterEach(() => vi.restoreAllMocks());

describe('runAi', () => {
  it('POSTs to /api/ai and returns the parsed result', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ suggestions: [{ text: 'a' }] }), { status: 200 }));
    vi.stubGlobal('fetch', f);
    const r = await runAi({ op: 'suggest', doc, targetId: 'root' });
    expect(f).toHaveBeenCalledWith('/api/ai', expect.objectContaining({ method: 'POST' }));
    expect(r).toEqual({ suggestions: [{ text: 'a' }] });
  });
  it('throws on 500', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: 'boom' }), { status: 500 })));
    await expect(runAi({ op: 'gaps', doc })).rejects.toThrow('boom');
  });
});
```

- [ ] **Step 3: テストが失敗することを確認**

Run: `cd frontend && npx vitest run src/lib/ai-client.test.ts`
Expected: FAIL。

- [ ] **Step 4: `runAi` を実装**

`frontend/src/lib/ai-client.ts`:

```ts
import type { MindmapDoc } from '@/features/mindmap/model/types';
import type { AiOp, SuggestResult, GapsResult, RewriteResult } from '@/features/ai/types';

export interface RunAiBody {
  op: AiOp;
  doc: MindmapDoc;
  targetId?: string;
  instruction?: string;
}

export async function runAi(body: RunAiBody): Promise<SuggestResult | GapsResult | RewriteResult> {
  const res = await fetch('/api/ai', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok) throw new Error((json as { error?: string }).error ?? `runAi failed: ${res.status}`);
  return json as SuggestResult | GapsResult | RewriteResult;
}
```

- [ ] **Step 5: テストが通ることを確認**

Run: `cd frontend && npx vitest run src/lib/ai-client.test.ts`
Expected: PASS（2 ケース）。

- [ ] **Step 6: Commit**

```bash
git add frontend/src/app/api/ai/route.ts frontend/src/lib/ai-client.ts frontend/src/lib/ai-client.test.ts
git commit -m "feat: /api/ai ルートと runAi クライアントを実装"
```

---

## Task 4: tree-ops `setOrigin` と ストアのステージング

**Files:**
- Modify: `frontend/src/features/mindmap/model/tree-ops.ts`（`setOrigin` 追記）
- Modify: `frontend/src/features/mindmap/model/tree-ops.test.ts`（テスト追記）
- Create: `frontend/src/features/mindmap/model/store-ai.ts`（純粋な適用ヘルパ）
- Test: `frontend/src/features/mindmap/model/store-ai.test.ts`
- Modify: `frontend/src/features/mindmap/model/store.ts`（`stagedIds` と AI アクション追記）
- Modify: `frontend/src/features/mindmap/model/store-types.ts`（`MindmapState` に追記）

**Interfaces:**
- Consumes: tree-ops（`addChild`/`editText`/`editNote`/`deleteNode`）, `SuggestResult`/`GapsResult`/`RewriteResult`
- Produces:
  - `setOrigin(doc, id, origin?: NodeOrigin): MindmapDoc`（tree-ops）
  - `store-ai.ts`:
    - `applySuggest(doc, targetId, res, idGen): { doc: MindmapDoc; stagedIds: string[] }`
    - `applyGaps(doc, res, idGen): { doc: MindmapDoc; stagedIds: string[] }`（`parentId` が存在しない項目はスキップ）
    - `applyRewrite(doc, targetId, res): MindmapDoc`
  - store 追記: state `stagedIds: string[]`、actions `aiSuggest(res)`, `aiGaps(res)`, `aiRewrite(targetId,res)`, `acceptStaged()`, `rejectStaged()`

- [ ] **Step 1: 失敗するテストを書く（setOrigin）**

`frontend/src/features/mindmap/model/tree-ops.test.ts` に追記（`setOrigin` を import に追加）:

```ts
it('setOrigin sets and clears the origin field immutably', () => {
  const input = baseDoc();
  const d = setOrigin(input, 'a', 'ai');
  expect(d.nodes.a.origin).toBe('ai');
  expect(input.nodes.a.origin).toBeUndefined();
  expect(setOrigin(d, 'a', undefined).nodes.a.origin).toBeUndefined();
});
```

- [ ] **Step 2: `setOrigin` を実装**

`frontend/src/features/mindmap/model/tree-ops.ts` に追記（`NodeOrigin` を型 import に追加）:

```ts
export function setOrigin(doc: MindmapDoc, id: string, origin?: NodeOrigin): MindmapDoc {
  if (!doc.nodes[id]) return doc;
  const d = clone(doc);
  d.nodes[id] = { ...d.nodes[id], origin };
  return d;
}
```

`import type { MindmapDoc, MindNode, NodeStatus } from './types';` を
`import type { MindmapDoc, MindNode, NodeStatus, NodeOrigin } from './types';` に変更。

- [ ] **Step 3: setOrigin テストが通ることを確認**

Run: `cd frontend && npx vitest run src/features/mindmap/model/tree-ops.test.ts`
Expected: PASS（既存 + 1）。

- [ ] **Step 4: store-ai の失敗するテストを書く**

`frontend/src/features/mindmap/model/store-ai.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import type { MindmapDoc } from './types';
import { applySuggest, applyGaps, applyRewrite } from './store-ai';

function doc(): MindmapDoc {
  return {
    version: 1, projectName: 't', rootId: 'root',
    nodes: {
      root: { id: 'root', text: 'r', parentId: null, childrenIds: ['a'], status: 'todo' },
      a: { id: 'a', text: 'A', parentId: 'root', childrenIds: [], status: 'todo' },
    },
  };
}

describe('store-ai', () => {
  it('applySuggest inserts ai-origin children and returns their ids', () => {
    let i = 0;
    const { doc: d, stagedIds } = applySuggest(doc(), 'a', { suggestions: [{ text: 'X' }, { text: 'Y', note: 'n' }] }, () => `s${i++}`);
    expect(d.nodes.a.childrenIds).toEqual(['s0', 's1']);
    expect(d.nodes.s0.origin).toBe('ai');
    expect(d.nodes.s1.note).toBe('n');
    expect(stagedIds).toEqual(['s0', 's1']);
  });

  it('applyGaps skips entries whose parentId does not exist', () => {
    let i = 0;
    const { doc: d, stagedIds } = applyGaps(doc(), { missing: [{ parentId: 'a', text: 'G' }, { parentId: 'ghost', text: 'Z' }] }, () => `g${i++}`);
    expect(stagedIds).toHaveLength(1);
    expect(d.nodes[stagedIds[0]].parentId).toBe('a');
    expect(d.nodes[stagedIds[0]].origin).toBe('ai');
  });

  it('applyRewrite updates text and note of the target', () => {
    const d = applyRewrite(doc(), 'a', { text: 'A2', note: 'nn' });
    expect(d.nodes.a.text).toBe('A2');
    expect(d.nodes.a.note).toBe('nn');
  });
});
```

- [ ] **Step 5: store-ai を実装**

`frontend/src/features/mindmap/model/store-ai.ts`:

```ts
import type { MindmapDoc } from './types';
import type { SuggestResult, GapsResult, RewriteResult } from '@/features/ai/types';
import { addChild, editNote, editText, setOrigin } from './tree-ops';

export function applySuggest(
  doc: MindmapDoc,
  targetId: string,
  res: SuggestResult,
  idGen: () => string,
): { doc: MindmapDoc; stagedIds: string[] } {
  let d = doc;
  const stagedIds: string[] = [];
  for (const s of res.suggestions) {
    const id = idGen();
    d = addChild(d, targetId, id, s.text);
    d = setOrigin(d, id, 'ai');
    if (s.note) d = editNote(d, id, s.note);
    stagedIds.push(id);
  }
  return { doc: d, stagedIds };
}

export function applyGaps(
  doc: MindmapDoc,
  res: GapsResult,
  idGen: () => string,
): { doc: MindmapDoc; stagedIds: string[] } {
  let d = doc;
  const stagedIds: string[] = [];
  for (const m of res.missing) {
    if (!d.nodes[m.parentId]) continue;
    const id = idGen();
    d = addChild(d, m.parentId, id, m.text);
    d = setOrigin(d, id, 'ai');
    stagedIds.push(id);
  }
  return { doc: d, stagedIds };
}

export function applyRewrite(doc: MindmapDoc, targetId: string, res: RewriteResult): MindmapDoc {
  let d = editText(doc, targetId, res.text);
  if (res.note !== undefined) d = editNote(d, targetId, res.note);
  return d;
}
```

- [ ] **Step 6: store-ai テストが通ることを確認**

Run: `cd frontend && npx vitest run src/features/mindmap/model/store-ai.test.ts`
Expected: PASS（3 ケース）。

- [ ] **Step 7: ストアに staging を配線**

`frontend/src/features/mindmap/model/store-types.ts` の `MindmapState` に追記:

```ts
  stagedIds: string[];
  aiSuggest: (res: import('@/features/ai/types').SuggestResult) => void;
  aiGaps: (res: import('@/features/ai/types').GapsResult) => void;
  aiRewrite: (targetId: string, res: import('@/features/ai/types').RewriteResult) => void;
  acceptStaged: () => void;
  rejectStaged: () => void;
```

`frontend/src/features/mindmap/model/store.ts`:
- import 追記: `import * as ai from './store-ai';` と `import { setOrigin, deleteNode } from './tree-ops';`（既存 `import * as ops from './tree-ops'` があれば `ops.setOrigin`/`ops.deleteNode` を使用）。
- 初期 state に `stagedIds: []` を追加（`loadDoc` でも `stagedIds: []` にリセット）。
- 実装（`commit` ヘルパと `newId` を再利用）:

```ts
    aiSuggest: (res) => {
      const { doc, stagedIds } = ai.applySuggest(get().doc, get().selectedId, res, newId);
      commit(doc);
      set({ stagedIds });
    },
    aiGaps: (res) => {
      const { doc, stagedIds } = ai.applyGaps(get().doc, res, newId);
      commit(doc);
      set({ stagedIds });
    },
    aiRewrite: (targetId, res) => {
      commit(ai.applyRewrite(get().doc, targetId, res));
    },
    acceptStaged: () => {
      let d = get().doc;
      for (const id of get().stagedIds) d = ops.setOrigin(d, id, undefined);
      commit(d);
      set({ stagedIds: [] });
    },
    rejectStaged: () => {
      let d = get().doc;
      for (const id of get().stagedIds) d = ops.deleteNode(d, id);
      commit(d);
      set({ stagedIds: [], selectedId: get().doc.rootId });
    },
```

> 注: `commit` は Phase A で「`next === get().doc` の場合は no-op」ガード済み。空の suggestions/gaps では doc 不変となり履歴を汚さない。`store.ts` が150行を超える場合は、`dispatch` マップや state 初期化を軽く整理して150行以内に収める（分割済みの `store-types.ts` を活用）。

- [ ] **Step 8: ストアのテストを追記して通す**

`frontend/src/features/mindmap/model/store.test.ts` に追記:

```ts
it('aiSuggest stages ai children and acceptStaged clears their origin', () => {
  useMindmapStore.setState({ selectedId: 'a' });
  useMindmapStore.getState().aiSuggest({ suggestions: [{ text: 'X' }] });
  const st = useMindmapStore.getState();
  expect(st.stagedIds).toHaveLength(1);
  expect(st.doc.nodes[st.stagedIds[0]].origin).toBe('ai');
  useMindmapStore.getState().acceptStaged();
  const st2 = useMindmapStore.getState();
  expect(st2.stagedIds).toHaveLength(0);
  const child = st2.doc.nodes.a.childrenIds[0];
  expect(st2.doc.nodes[child].origin).toBeUndefined();
});

it('rejectStaged removes staged nodes', () => {
  useMindmapStore.setState({ selectedId: 'a' });
  useMindmapStore.getState().aiSuggest({ suggestions: [{ text: 'X' }, { text: 'Y' }] });
  const ids = useMindmapStore.getState().stagedIds;
  useMindmapStore.getState().rejectStaged();
  const st = useMindmapStore.getState();
  expect(st.stagedIds).toHaveLength(0);
  ids.forEach((id) => expect(st.doc.nodes[id]).toBeUndefined());
});
```

Run: `cd frontend && npx vitest run src/features/mindmap/model/store.test.ts`
Expected: PASS（既存 + 2）。

- [ ] **Step 9: Commit**

```bash
git add frontend/src/features/mindmap/model/
git commit -m "feat: AI結果の適用とステージング（確定/取消）をストアに実装"
```

---

## Task 5: コマンドパレット UI と配線

**Files:**
- Create: `frontend/src/features/ai/CommandPalette.tsx`, `frontend/src/features/ai/CommandPalette.module.css`
- Modify: `frontend/src/features/mindmap/MindmapEditor.tsx`
- Modify: `frontend/src/features/mindmap/MindmapEditor.test.tsx`

**Interfaces:**
- Consumes: `runAi`（Task 3）, store AI アクション（Task 4）, `useMindmapStore`
- Produces:
  - `CommandPalette({ onClose }: { onClose: () => void })` — `role="dialog"`。3項目（提案 / 漏れ確認 / 修正）を↑↓で選び Enter で実行。修正は指示テキスト入力を表示。実行中は「実行中…」表示。エラーはメッセージ表示。成功時は staging をストアへ適用し `onClose`。
  - `MindmapEditor`: `onPalette` で `CommandPalette` を開く。`stagedIds` があるときは `Cmd/Ctrl+Enter`=確定 / `Esc`=取消（バナーで案内）。

- [ ] **Step 1: 失敗するテストを追記**

`frontend/src/features/mindmap/MindmapEditor.test.tsx` に追記:

```ts
it('Mod+K opens the command palette', async () => {
  useMindmapStore.setState({ selectedId: 'root', editingId: null });
  const { findByRole } = render(<MindmapEditor />);
  await userEvent.keyboard('{Meta>}k{/Meta}');
  const dialog = await findByRole('dialog');
  expect(dialog).toHaveTextContent('次に決める内容を提案');
});
```

- [ ] **Step 2: テストが失敗することを確認**

Run: `cd frontend && npx vitest run src/features/mindmap/MindmapEditor.test.tsx`
Expected: FAIL（`onPalette` は no-op）。

- [ ] **Step 3: `CommandPalette` を実装**

`frontend/src/features/ai/CommandPalette.module.css`:

```css
.backdrop { position: fixed; inset: 0; background: rgba(0,0,0,.4); display: flex; align-items: flex-start; justify-content: center; padding-top: 12vh; z-index: 60; }
.panel { background: #fff; border-radius: 12px; padding: 16px; width: min(520px, 90vw); box-shadow: 0 10px 40px rgba(0,0,0,.3); }
.item { padding: 10px 12px; border-radius: 8px; cursor: pointer; }
.active { background: #eef2ff; }
.desc { color: #6b7280; font-size: 12px; }
.input { width: 100%; margin-top: 10px; padding: 8px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 14px; }
.status { margin-top: 10px; font-size: 13px; color: #374151; }
.error { color: #b91c1c; }
```

`frontend/src/features/ai/CommandPalette.tsx`:

```tsx
'use client';
import { useEffect, useState } from 'react';
import { useMindmapStore } from '@/features/mindmap/model/store';
import { runAi } from '@/lib/ai-client';
import type { GapsResult, SuggestResult, RewriteResult } from './types';
import styles from './CommandPalette.module.css';

type OpId = 'suggest' | 'gaps' | 'rewrite';
const ITEMS: { id: OpId; label: string; desc: string }[] = [
  { id: 'suggest', label: '次に決める内容を提案', desc: '選択ノードの配下に子項目を提案' },
  { id: 'gaps', label: '漏れ確認', desc: 'ツリー全体から不足トピックを洗い出し' },
  { id: 'rewrite', label: '修正（指示を入力）', desc: '選択ノードを指示に従って書き換え' },
];

export function CommandPalette({ onClose }: { onClose: () => void }) {
  const [active, setActive] = useState(0);
  const [instruction, setInstruction] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const store = useMindmapStore;

  const run = async (op: OpId) => {
    setBusy(true);
    setError(null);
    try {
      const { doc, selectedId } = store.getState();
      if (op === 'suggest') {
        const r = (await runAi({ op, doc, targetId: selectedId })) as SuggestResult;
        store.getState().aiSuggest(r);
      } else if (op === 'gaps') {
        const r = (await runAi({ op, doc })) as GapsResult;
        store.getState().aiGaps(r);
      } else {
        if (!instruction.trim()) { setError('指示を入力してください'); setBusy(false); return; }
        const r = (await runAi({ op, doc, targetId: selectedId, instruction })) as RewriteResult;
        store.getState().aiRewrite(selectedId, r);
      }
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (busy) return;
      if (e.key === 'Escape') { e.preventDefault(); onClose(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => (a + 1) % ITEMS.length); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => (a - 1 + ITEMS.length) % ITEMS.length); }
      else if (e.key === 'Enter') { e.preventDefault(); void run(ITEMS[active].id); }
    };
    window.addEventListener('keydown', h, true);
    return () => window.removeEventListener('keydown', h, true);
  });

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div className={styles.panel} role="dialog" aria-label="AIコマンド" onClick={(e) => e.stopPropagation()}>
        {ITEMS.map((it, i) => (
          <div
            key={it.id}
            className={`${styles.item} ${i === active ? styles.active : ''}`}
            onMouseEnter={() => setActive(i)}
            onClick={() => void run(it.id)}
          >
            <div>{it.label}</div>
            <div className={styles.desc}>{it.desc}</div>
          </div>
        ))}
        {ITEMS[active].id === 'rewrite' && (
          <input
            className={styles.input}
            placeholder="修正の指示（例: もっと具体的に）"
            value={instruction}
            onChange={(e) => setInstruction(e.target.value)}
            autoFocus
          />
        )}
        {busy && <div className={styles.status}>実行中…（数秒かかります）</div>}
        {error && <div className={`${styles.status} ${styles.error}`}>{error}</div>}
      </div>
    </div>
  );
}
```

> 注: `run` を宣言順の都合で `useEffect` から参照するため、必要なら `run` を `useEffect` より前に定義するか、ハンドラ内で `ITEMS[active].id` を直接使う形に保つ。上記は `run` を先に定義しているため問題ない。keydown は capture フェーズ（`true`）で登録し、実行中（busy）はキーを無視する。

- [ ] **Step 4: `MindmapEditor` に配線**

`frontend/src/features/mindmap/MindmapEditor.tsx` を更新（`onPalette` でパレット表示、staging バナー、Cmd/Ctrl+Enter 確定・Esc 取消。150行以内に収める。既存の export バナーと統合）:

```tsx
'use client';
import { useCallback, useEffect, useState } from 'react';
import { MindmapCanvas } from './MindmapCanvas';
import { useKeyboard } from './use-keyboard';
import { useMindmapStore } from './model/store';
import { ShortcutsOverlay } from '@/features/shortcuts/ShortcutsOverlay';
import { CommandPalette } from '@/features/ai/CommandPalette';
import { saveDoc, exportDoc } from '@/lib/mindmap-client';
import { bannerStyle } from './editor-banner';

export function MindmapEditor() {
  const [showHelp, setShowHelp] = useState(false);
  const [showPalette, setShowPalette] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const stagedCount = useMindmapStore((s) => s.stagedIds.length);

  useKeyboard({
    onHelp: useCallback(() => setShowHelp(true), []),
    onPalette: useCallback(() => setShowPalette(true), []),
    onSave: useCallback(() => void saveDoc(useMindmapStore.getState().doc), []),
    onExport: useCallback(() => {
      exportDoc(useMindmapStore.getState().doc)
        .then((r) => setBanner(`出力しました: ${r.path}`))
        .catch((e) => setBanner(`出力に失敗しました: ${e instanceof Error ? e.message : String(e)}`));
    }, []),
  });

  // ステージング中は Cmd/Ctrl+Enter=確定 / Esc=取消
  useEffect(() => {
    if (stagedCount === 0) return;
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); useMindmapStore.getState().acceptStaged(); }
      else if (e.key === 'Escape') { e.preventDefault(); useMindmapStore.getState().rejectStaged(); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [stagedCount]);

  return (
    <div style={{ width: '100vw', height: '100vh' }}>
      <MindmapCanvas />
      {stagedCount > 0 && (
        <div role="status" style={bannerStyle}>
          AI提案 {stagedCount} 件（Cmd/Ctrl+Enter: 確定 / Esc: 取消）
        </div>
      )}
      {banner && (
        <div role="status" style={bannerStyle} onClick={() => setBanner(null)}>{banner}</div>
      )}
      {showPalette && <CommandPalette onClose={() => setShowPalette(false)} />}
      {showHelp && <ShortcutsOverlay onClose={() => setShowHelp(false)} />}
    </div>
  );
}
```

`frontend/src/features/mindmap/editor-banner.ts`（バナー style を切り出して150行制約を守る）:

```ts
export const bannerStyle: React.CSSProperties = {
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
  cursor: 'pointer',
};
```

> 注: 2つの `role="status"` バナーが同時に出ないよう、staging バナー優先で良い（両方 fixed bottom center のため、必要なら staging を上にずらす）。テストは個別に検証するため干渉しない。

- [ ] **Step 5: 追記テストを含めて通す**

Run: `cd frontend && npx vitest run src/features/mindmap/MindmapEditor.test.tsx`
Expected: PASS（既存 + Mod+K パレット表示）。

- [ ] **Step 6: Commit**

```bash
git add frontend/src/features/ai/CommandPalette.tsx frontend/src/features/ai/CommandPalette.module.css frontend/src/features/mindmap/MindmapEditor.tsx frontend/src/features/mindmap/editor-banner.ts frontend/src/features/mindmap/MindmapEditor.test.tsx
git commit -m "feat: AIコマンドパレット（Mod+K）とステージング確定/取消の配線"
```

---

## Task 6: E2E（`/api/ai` をモック）

**Files:**
- Create: `frontend/e2e/ai.spec.ts`

**Interfaces:**
- Consumes: 実行中アプリ。`page.route('**/api/ai', ...)` で AI 応答をモックし、実際の `claude -p` は呼ばない（決定的・高速）。

- [ ] **Step 1: E2E を書く**

`frontend/e2e/ai.spec.ts`:

```ts
import { test, expect } from '@playwright/test';
import { rm } from 'node:fs/promises';
import path from 'node:path';

test.beforeEach(async () => {
  await rm(path.join(process.cwd(), 'data', 'mindmap.json'), { force: true });
});

test('Mod+K → 提案 → ステージング → 確定', async ({ page }) => {
  // /api/ai をモック（claude -p を呼ばない）
  await page.route('**/api/ai', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ suggestions: [{ text: 'AI提案項目' }] }) });
  });

  await page.goto('/');
  await expect(page.getByText('new-project')).toBeVisible();
  await page.getByText('new-project').click();

  // パレットを開いて「提案」を実行（先頭項目 Enter）
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+k' : 'Control+k');
  await expect(page.getByRole('dialog')).toContainText('次に決める内容を提案');
  await page.keyboard.press('Enter');

  // ステージングされたノードとバナー
  await expect(page.getByText('AI提案項目')).toBeVisible();
  await expect(page.getByRole('status')).toContainText('確定');

  // 確定
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+Enter' : 'Control+Enter');
  await expect(page.getByText('AI提案項目')).toBeVisible();
});
```

- [ ] **Step 2: E2E を実行**

Run: `cd frontend && lsof -ti tcp:3000 | xargs kill -9 2>/dev/null; rm -f data/mindmap.json && npm run test:e2e -- ai.spec.ts`
Expected: PASS（1 test）。

- [ ] **Step 3: 全テスト・Lint・ビルドを緑にする**

Run: `cd frontend && npm test && npm run lint && npm run build`
Expected: すべて PASS。行数超過があれば分割して 150 行以内に収める。

- [ ] **Step 4: Commit**

```bash
git add frontend/e2e/ai.spec.ts
git commit -m "test: AIコマンド（Mod+K 提案→確定）の E2E を追加"
```

---

## Phase C 完了時の状態

- `Cmd/Ctrl+K` で AI コマンドパレットが開き、キーボードで「提案 / 漏れ確認 / 修正」を実行できる。
- 提案・漏れ確認は AI 由来ノード（色分け）としてステージングされ、`Cmd/Ctrl+Enter` で確定 / `Esc` で取消。修正は選択ノードに直接適用（Undo 可）。
- AI は `claude -p`（既存 Claude Code 認証）で駆動。別 API キー不要。応答は zod 検証＋1回リトライ。失敗時も編集は継続可能。

## 次フェーズ（Phase C.2・任意）

- 統合（merge）/ 分割（split）オペレーションの追加。複数選択（Shift+↑↓）を入力に取り、同じステージング/確定フローに乗せる。

## Self-Review メモ

- 設計書 §8 との対応: プロンプト/schema=Task1、claude -p 連携=Task2、API=Task3、適用・ステージング=Task4、パレット UI=Task5、検証=Task6。統合/分割は §8 のうち Phase C.2 に明記して繰り延べ（ユーザー承認済みの3op スコープ）。
- プレースホルダ無し。`claude -p` の実起動は `spawnClaude` に隔離し、テストはフェイク RawRunner で決定的に検証。E2E は `/api/ai` をモックして実 AI 呼び出しを避ける。
- 型整合: `AiOp`/`SuggestResult`/`GapsResult`/`RewriteResult`、`runStructured(run,prompt,schema,model)`、`runAi(body)`、`applySuggest/applyGaps/applyRewrite`、store `aiSuggest/aiGaps/aiRewrite/acceptStaged/rejectStaged`、`stagedIds` を全タスクで一貫使用。
- 150行制約: `store.ts` と `MindmapEditor.tsx` は追記で増えるため、`store-ai.ts`・`store-types.ts`・`editor-banner.ts` へ分離して各150行以内を維持。
