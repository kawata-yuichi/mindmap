# Vercel完結版 Phase 2: 設定パネル + マルチプロバイダAI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** 設定パネル（プロバイダ / テンプレート編集 / データ入出力）を追加し、AI を ChatGPT / Gemini / Claude の3プロバイダ対応にする。アクティブプロバイダのキーがあればそのAPI、無ければ `claude -p`。キー未設定かつ `claude` 不在なら AI アシスタントを OFF。

**Architecture:** `lib/storage/ai-settings.ts` に AI 設定（アクティブプロバイダ＋各社 key/model）を localStorage 保存。`features/ai/providers/{openai,gemini}.ts` が各社 API を叩く `RawRunner` を提供（Claude は既存 `api-runner.ts`）。`/api/ai` はヘッダ `x-ai-provider/x-ai-key/x-ai-model` で runner を選び、無ければ `spawnClaude`。`GET /api/ai/capabilities` が `claude` CLI の有無を返し、ゲーティングに使う。設定UIは `features/settings/*`。

**Tech Stack:** Next.js 16 (App Router / CSR), React 19, zustand 5, zod 4, Vitest 4 + Testing Library。

## Global Constraints

- Next.js は破壊的変更版。API ルートは既存 `src/app/api/*/route.ts` パターンに倣う（`export async function GET/POST` + `NextResponse.json`）。
- 3 ops（suggest / gaps / rewrite）は現状維持。構造化は **プロンプトで JSON 生成 → 既存 zod スキーマ（`features/ai/ops.ts` の `SuggestSchema`/`GapsSchema`/`RewriteSchema`）で検証**（`runStructured` を各社共通の `RawRunner` で駆動）。ops やスキーマは変更しない。
- localStorage キーは `mindmap.` 接頭辞。AI 設定キーは `mindmap.ai`。
- **AI ON 条件** = アクティブプロバイダに key がある **or** `claudeAvailable`。
- キー無しリクエストは従来どおり `/api/ai` が `spawnClaude`（`claude -p`）にフォールバック（ローカル専用）。
- プロバイダ既定モデル（UIで変更可）: claude=`claude-haiku-4-5-20251001` / openai=`gpt-4o-mini` / gemini=`gemini-2.0-flash`。
- 既存 `lib/api-key.ts`（Anthropic専用）と `features/ai/ApiKeySettings.tsx` は本フェーズで **置換・削除**（Task 9）。関連テスト `lib/api-key.test.ts` も削除。
- 依存: Phase 1 の `lib/storage/local-store.ts`(readJSON/writeJSON/removeKey)・`lib/storage/template.ts`(getTemplate/setTemplate/resetTemplate)・`lib/storage/projects.ts`・`features/seed/load-seed.ts`(SeedNode/DEFAULT_TEMPLATE)・`features/projects/projects-store.ts`(useProjectsStore)。
- TDD 厳守。純ロジック（storage・extractor・gating判定・backup）はユニット先行。UI は Testing Library。1ステップ=1アクション。頻繁に commit。既存テストを壊さない。

---

### Task 1: AI設定ストレージ（mindmap.ai）

**Files:**
- Create: `frontend/src/lib/storage/ai-settings.ts`
- Test: `frontend/src/lib/storage/ai-settings.test.ts`

**Interfaces — Produces:**
- `type Provider = 'claude' | 'openai' | 'gemini'`
- `interface ProviderConfig { key: string | null; model: string }`
- `interface AiSettings { activeProvider: Provider; providers: Record<Provider, ProviderConfig> }`
- `DEFAULT_MODELS: Record<Provider, string>`
- `getAiSettings(): AiSettings`（保存値を既定へ防御的マージ）
- `setActiveProvider(p: Provider): void`
- `setProviderKey(p: Provider, key: string | null): void`（空/空白は null）
- `setProviderModel(p: Provider, model: string): void`（空は既定へ）
- `activeConfig(s: AiSettings): ProviderConfig`
- `isActiveConfigured(s: AiSettings): boolean`

- [ ] **Step 1: 失敗するテストを書く**

```ts
// frontend/src/lib/storage/ai-settings.test.ts
import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  getAiSettings, setActiveProvider, setProviderKey, setProviderModel,
  activeConfig, isActiveConfigured, DEFAULT_MODELS,
} from './ai-settings';

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
  });
});

describe('ai-settings', () => {
  it('未設定なら既定（claude アクティブ・全キーnull・既定モデル）', () => {
    const s = getAiSettings();
    expect(s.activeProvider).toBe('claude');
    expect(s.providers.claude.key).toBeNull();
    expect(s.providers.openai.model).toBe(DEFAULT_MODELS.openai);
    expect(isActiveConfigured(s)).toBe(false);
  });

  it('setProviderKey/​setActiveProvider が反映され isActiveConfigured が真に', () => {
    setProviderKey('openai', 'sk-openai');
    setActiveProvider('openai');
    const s = getAiSettings();
    expect(s.activeProvider).toBe('openai');
    expect(activeConfig(s).key).toBe('sk-openai');
    expect(isActiveConfigured(s)).toBe(true);
  });

  it('空白キーは null 扱い、空モデルは既定へ', () => {
    setProviderKey('gemini', '   ');
    setProviderModel('gemini', '');
    const s = getAiSettings();
    expect(s.providers.gemini.key).toBeNull();
    expect(s.providers.gemini.model).toBe(DEFAULT_MODELS.gemini);
  });

  it('壊れた/部分的な保存値でも既定へマージして落ちない', () => {
    localStorage.setItem('mindmap.ai', JSON.stringify({ activeProvider: 'bogus', providers: { openai: { key: 'x' } } }));
    const s = getAiSettings();
    expect(s.activeProvider).toBe('claude'); // 不正値→既定
    expect(s.providers.openai.key).toBe('x');
    expect(s.providers.openai.model).toBe(DEFAULT_MODELS.openai); // 欠落→既定
    expect(s.providers.claude.model).toBe(DEFAULT_MODELS.claude);
  });
});
```

- [ ] **Step 2: 失敗を確認**

Run: `cd frontend && npx vitest run src/lib/storage/ai-settings.test.ts`
Expected: FAIL（モジュール未作成）

- [ ] **Step 3: 実装**

```ts
// frontend/src/lib/storage/ai-settings.ts
import { readJSON, writeJSON } from './local-store';

export type Provider = 'claude' | 'openai' | 'gemini';
export interface ProviderConfig {
  key: string | null;
  model: string;
}
export interface AiSettings {
  activeProvider: Provider;
  providers: Record<Provider, ProviderConfig>;
}

const KEY = 'mindmap.ai';
const PROVIDERS: Provider[] = ['claude', 'openai', 'gemini'];

export const DEFAULT_MODELS: Record<Provider, string> = {
  claude: 'claude-haiku-4-5-20251001',
  openai: 'gpt-4o-mini',
  gemini: 'gemini-2.0-flash',
};

function defaults(): AiSettings {
  return {
    activeProvider: 'claude',
    providers: {
      claude: { key: null, model: DEFAULT_MODELS.claude },
      openai: { key: null, model: DEFAULT_MODELS.openai },
      gemini: { key: null, model: DEFAULT_MODELS.gemini },
    },
  };
}

export function getAiSettings(): AiSettings {
  const stored = readJSON<Partial<AiSettings>>(KEY);
  const d = defaults();
  if (!stored) return d;
  const providers = { ...d.providers } as Record<Provider, ProviderConfig>;
  for (const p of PROVIDERS) {
    const s = stored.providers?.[p];
    providers[p] = { key: s?.key ?? null, model: s?.model || DEFAULT_MODELS[p] };
  }
  const activeProvider = PROVIDERS.includes(stored.activeProvider as Provider)
    ? (stored.activeProvider as Provider)
    : d.activeProvider;
  return { activeProvider, providers };
}

export function setAiSettings(s: AiSettings): void {
  writeJSON(KEY, s);
}

export function setActiveProvider(p: Provider): void {
  const s = getAiSettings();
  s.activeProvider = p;
  setAiSettings(s);
}

export function setProviderKey(p: Provider, key: string | null): void {
  const s = getAiSettings();
  s.providers[p].key = key && key.trim() ? key.trim() : null;
  setAiSettings(s);
}

export function setProviderModel(p: Provider, model: string): void {
  const s = getAiSettings();
  s.providers[p].model = model || DEFAULT_MODELS[p];
  setAiSettings(s);
}

export function activeConfig(s: AiSettings): ProviderConfig {
  return s.providers[s.activeProvider];
}

export function isActiveConfigured(s: AiSettings): boolean {
  return !!activeConfig(s).key;
}
```

- [ ] **Step 4: パス確認**

Run: `cd frontend && npx vitest run src/lib/storage/ai-settings.test.ts`
Expected: PASS（4件）

- [ ] **Step 5: commit**

```bash
git add frontend/src/lib/storage/ai-settings.ts frontend/src/lib/storage/ai-settings.test.ts
git commit -m "feat(ai): マルチプロバイダ AI 設定を localStorage に保存"
```

---

### Task 2: OpenAI / Gemini プロバイダ runner

**Files:**
- Create: `frontend/src/features/ai/providers/openai.ts`
- Create: `frontend/src/features/ai/providers/gemini.ts`
- Test: `frontend/src/features/ai/providers/providers.test.ts`

**Interfaces:**
- Consumes: `RawRunner` from `@/features/ai/claude-runner`
- Produces:
  - openai: `extractOpenAIText(json: unknown): string`, `createOpenAIRunner(apiKey: string): RawRunner`
  - gemini: `extractGeminiText(json: unknown): string`, `createGeminiRunner(apiKey: string): RawRunner`

- [ ] **Step 1: 失敗するテストを書く（純粋な extractor のみ）**

```ts
// frontend/src/features/ai/providers/providers.test.ts
import { describe, it, expect } from 'vitest';
import { extractOpenAIText } from './openai';
import { extractGeminiText } from './gemini';

describe('extractOpenAIText', () => {
  it('choices[0].message.content を返す', () => {
    expect(extractOpenAIText({ choices: [{ message: { content: 'hi' } }] })).toBe('hi');
  });
  it('content が無ければ throw', () => {
    expect(() => extractOpenAIText({ choices: [] })).toThrow();
  });
});

describe('extractGeminiText', () => {
  it('candidates[0].content.parts の text を連結して返す', () => {
    expect(
      extractGeminiText({ candidates: [{ content: { parts: [{ text: 'a' }, { text: 'b' }] } }] }),
    ).toBe('ab');
  });
  it('text が無ければ throw', () => {
    expect(() => extractGeminiText({ candidates: [{ content: { parts: [] } }] })).toThrow();
  });
});
```

- [ ] **Step 2: 失敗を確認**

Run: `cd frontend && npx vitest run src/features/ai/providers/providers.test.ts`
Expected: FAIL（モジュール未作成）

- [ ] **Step 3: 実装**

```ts
// frontend/src/features/ai/providers/openai.ts
import type { RawRunner } from '@/features/ai/claude-runner';

export function extractOpenAIText(json: unknown): string {
  const content = (json as { choices?: { message?: { content?: string } }[] }).choices?.[0]?.message
    ?.content;
  if (typeof content !== 'string' || !content) throw new Error('OpenAI 応答に content がありません');
  return content;
}

// OpenAI Chat Completions を叩く RawRunner。サーバ（Node）から呼ぶため CORS なし。
export function createOpenAIRunner(apiKey: string): RawRunner {
  return async (prompt, model) => {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model, messages: [{ role: 'user', content: prompt }] }),
    });
    if (!res.ok) {
      const t = await res.text();
      throw new Error(`OpenAI API ${res.status}: ${t.slice(0, 200)}`);
    }
    return extractOpenAIText(await res.json());
  };
}
```

```ts
// frontend/src/features/ai/providers/gemini.ts
import type { RawRunner } from '@/features/ai/claude-runner';

export function extractGeminiText(json: unknown): string {
  const parts = (json as { candidates?: { content?: { parts?: { text?: string }[] } }[] })
    .candidates?.[0]?.content?.parts;
  const text = parts?.map((p) => p.text ?? '').join('') ?? '';
  if (!text) throw new Error('Gemini 応答に text がありません');
  return text;
}

// Gemini generateContent を叩く RawRunner。key はクエリ文字列で渡す。
export function createGeminiRunner(apiKey: string): RawRunner {
  return async (prompt, model) => {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
    });
    if (!res.ok) {
      const t = await res.text();
      throw new Error(`Gemini API ${res.status}: ${t.slice(0, 200)}`);
    }
    return extractGeminiText(await res.json());
  };
}
```

- [ ] **Step 4: パス確認**

Run: `cd frontend && npx vitest run src/features/ai/providers/providers.test.ts`
Expected: PASS（4件）

- [ ] **Step 5: commit**

```bash
git add frontend/src/features/ai/providers/
git commit -m "feat(ai): OpenAI/Gemini プロバイダ runner を追加"
```

---

### Task 3: /api/ai マルチプロバイダ化 + ai-client ヘッダ

**Files:**
- Create: `frontend/src/features/ai/select-runner.ts`（純粋な選択ロジック＋テスト対象）
- Test: `frontend/src/features/ai/select-runner.test.ts`
- Modify: `frontend/src/app/api/ai/route.ts`
- Modify: `frontend/src/lib/ai-client.ts`

**Interfaces:**
- Consumes: `createApiRunner`(api-runner)、`createOpenAIRunner`/`createGeminiRunner`(Task 2)、`spawnClaude`/`RawRunner`(claude-runner)、`getAiSettings`/`activeConfig`(Task 1)
- Produces (`select-runner.ts`):
  - `interface AiHeaders { provider: string | null; key: string | null; model: string | null }`
  - `resolveRunner(h: AiHeaders): { runner: RawRunner; model: string }`（key ありで各社 runner、無ければ spawnClaude + 既定モデル）

- [ ] **Step 1: 失敗するテストを書く**

```ts
// frontend/src/features/ai/select-runner.test.ts
import { describe, it, expect } from 'vitest';
import { resolveRunner } from './select-runner';
import { spawnClaude } from './claude-runner';

describe('resolveRunner', () => {
  it('key なし → spawnClaude フォールバック（既定モデル）', () => {
    const r = resolveRunner({ provider: null, key: null, model: null });
    expect(r.runner).toBe(spawnClaude);
    expect(r.model).toBe('claude-haiku-4-5-20251001');
  });
  it('provider=openai + key → openai runner（渡したモデル）', () => {
    const r = resolveRunner({ provider: 'openai', key: 'sk', model: 'gpt-4o-mini' });
    expect(r.runner).not.toBe(spawnClaude);
    expect(typeof r.runner).toBe('function');
    expect(r.model).toBe('gpt-4o-mini');
  });
  it('provider 不明でも key があれば claude runner にフォールバック', () => {
    const r = resolveRunner({ provider: 'weird', key: 'sk', model: 'm' });
    expect(r.runner).not.toBe(spawnClaude);
    expect(r.model).toBe('m');
  });
});
```

- [ ] **Step 2: 失敗を確認**

Run: `cd frontend && npx vitest run src/features/ai/select-runner.test.ts`
Expected: FAIL（モジュール未作成）

- [ ] **Step 3: select-runner.ts を実装**

```ts
// frontend/src/features/ai/select-runner.ts
import { spawnClaude, type RawRunner } from './claude-runner';
import { createApiRunner } from './api-runner';
import { createOpenAIRunner } from './providers/openai';
import { createGeminiRunner } from './providers/gemini';

const DEFAULT_MODEL = 'claude-haiku-4-5-20251001';

export interface AiHeaders {
  provider: string | null;
  key: string | null;
  model: string | null;
}

// key があればプロバイダ別 runner、無ければ claude -p（spawnClaude）にフォールバック。
export function resolveRunner(h: AiHeaders): { runner: RawRunner; model: string } {
  if (!h.key) return { runner: spawnClaude, model: DEFAULT_MODEL };
  const model = h.model || DEFAULT_MODEL;
  if (h.provider === 'openai') return { runner: createOpenAIRunner(h.key), model };
  if (h.provider === 'gemini') return { runner: createGeminiRunner(h.key), model };
  return { runner: createApiRunner(h.key), model }; // claude / 既定
}
```

- [ ] **Step 4: route.ts を差し替え**

```ts
// frontend/src/app/api/ai/route.ts
import { NextResponse } from 'next/server';
import type { MindmapDoc } from '@/features/mindmap/model/types';
import type { AiOp } from '@/features/ai/types';
import {
  buildSuggestPrompt,
  buildGapsPrompt,
  buildRewritePrompt,
  SuggestSchema,
  GapsSchema,
  RewriteSchema,
} from '@/features/ai/ops';
import { runStructured } from '@/features/ai/claude-runner';
import { resolveRunner } from '@/features/ai/select-runner';

interface Body {
  op: AiOp;
  doc: MindmapDoc;
  targetId?: string;
  instruction?: string;
}

export async function POST(req: Request) {
  try {
    const { runner, model } = resolveRunner({
      provider: req.headers.get('x-ai-provider'),
      key: req.headers.get('x-ai-key'),
      model: req.headers.get('x-ai-model'),
    });

    const { op, doc, targetId, instruction } = (await req.json()) as Body;
    if (op === 'suggest') {
      if (!targetId) throw new Error('targetId が必要です');
      return NextResponse.json(
        await runStructured(runner, buildSuggestPrompt(doc, targetId), SuggestSchema, model),
      );
    }
    if (op === 'gaps') {
      return NextResponse.json(
        await runStructured(runner, buildGapsPrompt(doc), GapsSchema, model),
      );
    }
    if (op === 'rewrite') {
      if (!targetId || !instruction) throw new Error('targetId と instruction が必要です');
      return NextResponse.json(
        await runStructured(
          runner,
          buildRewritePrompt(doc, targetId, instruction),
          RewriteSchema,
          model,
        ),
      );
    }
    throw new Error(`未知の op: ${String(op)}`);
  } catch (e) {
    const message = e instanceof Error ? e.message : 'unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
```

- [ ] **Step 5: ai-client.ts を差し替え**

```ts
// frontend/src/lib/ai-client.ts
import type { MindmapDoc } from '@/features/mindmap/model/types';
import type { AiOp, SuggestResult, GapsResult, RewriteResult } from '@/features/ai/types';
import { getAiSettings, activeConfig } from '@/lib/storage/ai-settings';

export interface RunAiBody {
  op: AiOp;
  doc: MindmapDoc;
  targetId?: string;
  instruction?: string;
}

export async function runAi(body: RunAiBody): Promise<SuggestResult | GapsResult | RewriteResult> {
  const s = getAiSettings();
  const cfg = activeConfig(s);
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (cfg.key) {
    headers['x-ai-provider'] = s.activeProvider;
    headers['x-ai-key'] = cfg.key;
    headers['x-ai-model'] = cfg.model;
  }
  const res = await fetch('/api/ai', { method: 'POST', headers, body: JSON.stringify(body) });
  const json = await res.json();
  if (!res.ok) throw new Error((json as { error?: string }).error ?? `runAi failed: ${res.status}`);
  return json as SuggestResult | GapsResult | RewriteResult;
}

export async function fetchCapabilities(): Promise<{ claudeAvailable: boolean }> {
  try {
    const res = await fetch('/api/ai/capabilities');
    if (!res.ok) return { claudeAvailable: false };
    return (await res.json()) as { claudeAvailable: boolean };
  } catch {
    return { claudeAvailable: false };
  }
}
```

- [ ] **Step 6: 型チェックと関連テスト**

Run: `cd frontend && npx vitest run src/features/ai/select-runner.test.ts && npx tsc --noEmit`
Expected: PASS＋型クリーン（`fetchCapabilities` は Task 4 のルートが無くても型上は問題なし）

- [ ] **Step 7: commit**

```bash
git add frontend/src/features/ai/select-runner.ts frontend/src/features/ai/select-runner.test.ts frontend/src/app/api/ai/route.ts frontend/src/lib/ai-client.ts
git commit -m "feat(ai): /api/ai を3プロバイダ対応にしヘッダで runner を選択"
```

---

### Task 4: 能力プローブ GET /api/ai/capabilities

**Files:**
- Create: `frontend/src/app/api/ai/capabilities/route.ts`

**Interfaces:**
- Produces: `GET` → `{ claudeAvailable: boolean }`

- [ ] **Step 1: 実装（純ロジックの単体テストは不要＝execFile 依存。手動＋型で担保）**

```ts
// frontend/src/app/api/ai/capabilities/route.ts
import { NextResponse } from 'next/server';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

// サーバに `claude` CLI があるか（=ローカル版か）を返す。Vercel では存在せず false。
export async function GET() {
  let claudeAvailable = false;
  try {
    await execFileAsync('claude', ['--version'], { timeout: 5000 });
    claudeAvailable = true;
  } catch {
    claudeAvailable = false;
  }
  return NextResponse.json({ claudeAvailable });
}
```

- [ ] **Step 2: 型チェック＋手動確認**

Run: `cd frontend && npx tsc --noEmit`
Expected: 型クリーン。

手動（controller が dev サーバで実施予定・実装者はスキップ可）: `curl -s localhost:3000/api/ai/capabilities` → `{"claudeAvailable":true}`（ローカルで `claude` があるため）。

- [ ] **Step 3: commit**

```bash
git add frontend/src/app/api/ai/capabilities/route.ts
git commit -m "feat(ai): claude CLI 有無を返す capabilities プローブを追加"
```

---

### Task 5: AI 可否判定（ゲーティング）

**Files:**
- Create: `frontend/src/features/ai/ai-availability.ts`
- Test: `frontend/src/features/ai/ai-availability.test.ts`

**Interfaces:**
- Consumes: `AiSettings`/`isActiveConfigured`(Task 1)
- Produces: `computeAiEnabled(settings: AiSettings, caps: { claudeAvailable: boolean }): { enabled: boolean; reason: string }`

- [ ] **Step 1: 失敗するテストを書く**

```ts
// frontend/src/features/ai/ai-availability.test.ts
import { describe, it, expect } from 'vitest';
import { computeAiEnabled } from './ai-availability';
import type { AiSettings } from '@/lib/storage/ai-settings';

const base: AiSettings = {
  activeProvider: 'openai',
  providers: {
    claude: { key: null, model: 'm' },
    openai: { key: null, model: 'm' },
    gemini: { key: null, model: 'm' },
  },
};

describe('computeAiEnabled', () => {
  it('アクティブにキーあり → enabled', () => {
    const s = { ...base, providers: { ...base.providers, openai: { key: 'sk', model: 'm' } } };
    expect(computeAiEnabled(s, { claudeAvailable: false }).enabled).toBe(true);
  });
  it('キー無しでも claudeAvailable → enabled', () => {
    expect(computeAiEnabled(base, { claudeAvailable: true }).enabled).toBe(true);
  });
  it('キー無し＋claude不在 → disabled（理由あり）', () => {
    const r = computeAiEnabled(base, { claudeAvailable: false });
    expect(r.enabled).toBe(false);
    expect(r.reason.length).toBeGreaterThan(0);
  });
});
```

- [ ] **Step 2: 失敗を確認**

Run: `cd frontend && npx vitest run src/features/ai/ai-availability.test.ts`
Expected: FAIL

- [ ] **Step 3: 実装**

```ts
// frontend/src/features/ai/ai-availability.ts
import { type AiSettings, isActiveConfigured } from '@/lib/storage/ai-settings';

export function computeAiEnabled(
  settings: AiSettings,
  caps: { claudeAvailable: boolean },
): { enabled: boolean; reason: string } {
  if (isActiveConfigured(settings)) return { enabled: true, reason: '' };
  if (caps.claudeAvailable) return { enabled: true, reason: '' };
  return {
    enabled: false,
    reason: '設定で API キーを登録するか、ローカルで Claude Code を起動してください',
  };
}
```

- [ ] **Step 4: パス確認**

Run: `cd frontend && npx vitest run src/features/ai/ai-availability.test.ts`
Expected: PASS（3件）

- [ ] **Step 5: commit**

```bash
git add frontend/src/features/ai/ai-availability.ts frontend/src/features/ai/ai-availability.test.ts
git commit -m "feat(ai): アクティブキー or claude 有無で AI 可否を判定"
```

---

### Task 6: 設定パネル土台 + プロバイダタブ

**Files:**
- Create: `frontend/src/features/settings/SettingsPanel.tsx`
- Create: `frontend/src/features/settings/SettingsPanel.module.css`
- Create: `frontend/src/features/settings/ProvidersTab.tsx`
- Test: `frontend/src/features/settings/ProvidersTab.test.tsx`

**Interfaces:**
- Consumes: ai-settings(Task 1)
- Produces:
  - `SettingsPanel({ onClose }: { onClose: () => void })` — タブUI（プロバイダ / テンプレート / データ）。Task 7/8 のタブは後続でこのファイルに差し込む（本タスクでは「プロバイダ」タブのみ実装、他タブは後続で追加する空プレースホルダで可）。
  - `ProvidersTab()` — アクティブ選択＋各社 key/model 入力。

- [ ] **Step 1: 失敗するテストを書く（ProvidersTab）**

```tsx
// frontend/src/features/settings/ProvidersTab.test.tsx
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ProvidersTab } from './ProvidersTab';
import { getAiSettings } from '@/lib/storage/ai-settings';

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
  });
});

describe('ProvidersTab', () => {
  it('アクティブプロバイダを変更すると保存される', async () => {
    render(<ProvidersTab />);
    await userEvent.selectOptions(screen.getByLabelText('使用プロバイダ'), 'openai');
    expect(getAiSettings().activeProvider).toBe('openai');
  });

  it('キー入力が保存される', async () => {
    render(<ProvidersTab />);
    await userEvent.type(screen.getByLabelText('ChatGPT API キー'), 'sk-openai');
    await userEvent.click(screen.getByRole('button', { name: '保存' }));
    expect(getAiSettings().providers.openai.key).toBe('sk-openai');
  });
});
```

- [ ] **Step 2: 失敗を確認**

Run: `cd frontend && npx vitest run src/features/settings/ProvidersTab.test.tsx`
Expected: FAIL

- [ ] **Step 3: ProvidersTab を実装**

```tsx
// frontend/src/features/settings/ProvidersTab.tsx
'use client';
import { useState } from 'react';
import {
  getAiSettings, setActiveProvider, setProviderKey, setProviderModel,
  type Provider,
} from '@/lib/storage/ai-settings';

const LABELS: Record<Provider, string> = { claude: 'Claude', openai: 'ChatGPT', gemini: 'Gemini' };
const ORDER: Provider[] = ['claude', 'openai', 'gemini'];

export function ProvidersTab() {
  const [settings, setSettings] = useState(getAiSettings);
  const refresh = () => setSettings(getAiSettings());

  return (
    <div>
      <label htmlFor="active-provider">使用プロバイダ</label>
      <select
        id="active-provider"
        value={settings.activeProvider}
        onChange={(e) => {
          setActiveProvider(e.target.value as Provider);
          refresh();
        }}
      >
        {ORDER.map((p) => (
          <option key={p} value={p}>
            {LABELS[p]}
          </option>
        ))}
      </select>

      {ORDER.map((p) => (
        <ProviderRow key={p} provider={p} onSaved={refresh} settings={settings} />
      ))}
    </div>
  );
}

function ProviderRow({
  provider,
  settings,
  onSaved,
}: {
  provider: Provider;
  settings: ReturnType<typeof getAiSettings>;
  onSaved: () => void;
}) {
  const cfg = settings.providers[provider];
  const [key, setKey] = useState(cfg.key ?? '');
  const [model, setModel] = useState(cfg.model);
  return (
    <fieldset>
      <legend>{LABELS[provider]}</legend>
      <label htmlFor={`key-${provider}`}>{LABELS[provider]} API キー</label>
      <input
        id={`key-${provider}`}
        type="password"
        value={key}
        onChange={(e) => setKey(e.target.value)}
        placeholder="未設定"
      />
      <label htmlFor={`model-${provider}`}>モデル</label>
      <input id={`model-${provider}`} value={model} onChange={(e) => setModel(e.target.value)} />
      <button
        onClick={() => {
          setProviderKey(provider, key);
          setProviderModel(provider, model);
          onSaved();
        }}
      >
        保存
      </button>
      <button
        onClick={() => {
          setProviderKey(provider, null);
          setKey('');
          onSaved();
        }}
      >
        クリア
      </button>
    </fieldset>
  );
}
```

- [ ] **Step 4: SettingsPanel（タブ土台）を実装**

```tsx
// frontend/src/features/settings/SettingsPanel.tsx
'use client';
import { useState } from 'react';
import { ProvidersTab } from './ProvidersTab';
import styles from './SettingsPanel.module.css';

type Tab = 'providers' | 'template' | 'data';
const TABS: { id: Tab; label: string }[] = [
  { id: 'providers', label: 'プロバイダ' },
  { id: 'template', label: 'テンプレート' },
  { id: 'data', label: 'データ' },
];

export function SettingsPanel({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<Tab>('providers');
  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div className={styles.panel} role="dialog" aria-label="設定" onClick={(e) => e.stopPropagation()}>
        <div className={styles.tabs}>
          {TABS.map((t) => (
            <button
              key={t.id}
              className={t.id === tab ? styles.activeTab : ''}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
          <button className={styles.close} onClick={onClose} aria-label="閉じる">
            ✕
          </button>
        </div>
        <div className={styles.body}>
          {tab === 'providers' && <ProvidersTab />}
          {tab === 'template' && <div>（テンプレート編集は Task 7 で実装）</div>}
          {tab === 'data' && <div>（データ入出力は Task 8 で実装）</div>}
        </div>
      </div>
    </div>
  );
}
```

```css
/* frontend/src/features/settings/SettingsPanel.module.css */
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
  width: min(640px, 92vw);
  max-height: 84vh;
  overflow: auto;
  border-radius: 10px;
  padding: 16px;
}
.tabs {
  display: flex;
  gap: 8px;
  border-bottom: 1px solid #eee;
  padding-bottom: 8px;
  margin-bottom: 12px;
}
.tabs button {
  border: none;
  background: transparent;
  padding: 6px 10px;
  cursor: pointer;
  border-radius: 6px;
}
.activeTab {
  background: #e6f0ff;
  font-weight: 600;
}
.close {
  margin-left: auto;
}
.body fieldset {
  margin: 10px 0;
  border: 1px solid #eee;
  border-radius: 8px;
}
.body label {
  display: block;
  margin: 6px 0 2px;
  font-size: 13px;
}
.body input,
.body select {
  width: 100%;
  box-sizing: border-box;
  padding: 6px;
}
```

- [ ] **Step 5: パス確認＋型チェック**

Run: `cd frontend && npx vitest run src/features/settings/ProvidersTab.test.tsx && npx tsc --noEmit`
Expected: PASS（2件）＋型クリーン

- [ ] **Step 6: commit**

```bash
git add frontend/src/features/settings/
git commit -m "feat(settings): 設定パネル土台とプロバイダタブ（キー/モデル/アクティブ選択）"
```

---

### Task 7: テンプレート編集タブ

**Files:**
- Create: `frontend/src/features/settings/TemplateTab.tsx`
- Test: `frontend/src/features/settings/TemplateTab.test.tsx`
- Modify: `frontend/src/features/settings/SettingsPanel.tsx`（`template` タブを `<TemplateTab/>` に差し替え）

**Interfaces:**
- Consumes: `getTemplate`/`setTemplate`/`resetTemplate`(Phase1 template.ts)、`SeedNode`(load-seed)
- Produces: `TemplateTab()`

**設計（MVP）:** 15項目（カテゴリ＋サブ項目）のツリーを、各ノード＝1テキスト入力で表示。各ノードに「子追加」「削除」ボタン、末尾にトップレベル「＋カテゴリ追加」、全体に「既定に戻す」。編集は state 上のツリーへ反映し「保存」で `setTemplate`。並べ替えは MVP 対象外（YAGNI・上下は後続）。

- [ ] **Step 1: 失敗するテストを書く**

```tsx
// frontend/src/features/settings/TemplateTab.test.tsx
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TemplateTab } from './TemplateTab';
import { getTemplate } from '@/lib/storage/template';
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
  it('トップレベル項目のテキストを編集して保存すると反映される', async () => {
    render(<TemplateTab />);
    const first = screen.getAllByLabelText('項目テキスト')[0];
    await userEvent.clear(first);
    await userEvent.type(first, '編集済みカテゴリ');
    await userEvent.click(screen.getByRole('button', { name: '保存' }));
    expect(getTemplate()[0].text).toBe('編集済みカテゴリ');
  });

  it('＋カテゴリ追加で件数が増える', async () => {
    render(<TemplateTab />);
    const before = screen.getAllByLabelText('項目テキスト').length;
    await userEvent.click(screen.getByRole('button', { name: '＋カテゴリ追加' }));
    expect(screen.getAllByLabelText('項目テキスト').length).toBe(before + 1);
  });

  it('既定に戻すと DEFAULT_TEMPLATE の件数へ', async () => {
    render(<TemplateTab />);
    await userEvent.click(screen.getByRole('button', { name: '＋カテゴリ追加' }));
    await userEvent.click(screen.getByRole('button', { name: '既定に戻す' }));
    await userEvent.click(screen.getByRole('button', { name: '保存' }));
    expect(getTemplate().length).toBe(DEFAULT_TEMPLATE.length);
  });
});
```

- [ ] **Step 2: 失敗を確認**

Run: `cd frontend && npx vitest run src/features/settings/TemplateTab.test.tsx`
Expected: FAIL

- [ ] **Step 3: 実装**

```tsx
// frontend/src/features/settings/TemplateTab.tsx
'use client';
import { useState } from 'react';
import type { SeedNode } from '@/features/seed/load-seed';
import { DEFAULT_TEMPLATE } from '@/features/seed/load-seed';
import { getTemplate, setTemplate, resetTemplate } from '@/lib/storage/template';

// 破壊的編集を避けるため常にディープコピーで扱う。
const clone = (t: SeedNode[]): SeedNode[] => structuredClone(t);

export function TemplateTab() {
  const [tree, setTree] = useState<SeedNode[]>(() => clone(getTemplate()));

  const save = () => setTemplate(tree);
  const reset = () => {
    resetTemplate();
    setTree(clone(DEFAULT_TEMPLATE));
  };

  return (
    <div>
      <p>新規プロジェクトはこのテンプレから作成されます。</p>
      <NodeList nodes={tree} onChange={(next) => setTree([...next])} />
      <button onClick={() => setTree([...tree, { text: '新しいカテゴリ' }])}>＋カテゴリ追加</button>
      <div style={{ marginTop: 12 }}>
        <button onClick={save}>保存</button>
        <button onClick={reset}>既定に戻す</button>
      </div>
    </div>
  );
}

function NodeList({ nodes, onChange }: { nodes: SeedNode[]; onChange: (n: SeedNode[]) => void }) {
  const update = (i: number, next: SeedNode) => {
    const copy = [...nodes];
    copy[i] = next;
    onChange(copy);
  };
  const remove = (i: number) => onChange(nodes.filter((_, j) => j !== i));
  return (
    <ul style={{ listStyle: 'none', paddingLeft: 16 }}>
      {nodes.map((n, i) => (
        <li key={i} style={{ margin: '4px 0' }}>
          <input
            aria-label="項目テキスト"
            value={n.text}
            onChange={(e) => update(i, { ...n, text: e.target.value })}
          />
          <button
            aria-label="子追加"
            onClick={() => update(i, { ...n, children: [...(n.children ?? []), { text: '新項目' }] })}
          >
            ＋子
          </button>
          <button aria-label="削除" onClick={() => remove(i)}>
            ✕
          </button>
          {n.children && n.children.length > 0 && (
            <NodeList
              nodes={n.children}
              onChange={(childNext) => update(i, { ...n, children: childNext })}
            />
          )}
        </li>
      ))}
    </ul>
  );
}
```

- [ ] **Step 4: SettingsPanel の template タブを差し替え**

`SettingsPanel.tsx` に `import { TemplateTab } from './TemplateTab';` を追加し、
`{tab === 'template' && <div>（テンプレート編集は Task 7 で実装）</div>}` を
`{tab === 'template' && <TemplateTab />}` に変更。

- [ ] **Step 5: パス確認＋型チェック**

Run: `cd frontend && npx vitest run src/features/settings/TemplateTab.test.tsx && npx tsc --noEmit`
Expected: PASS（3件）＋型クリーン

- [ ] **Step 6: commit**

```bash
git add frontend/src/features/settings/TemplateTab.tsx frontend/src/features/settings/TemplateTab.test.tsx frontend/src/features/settings/SettingsPanel.tsx
git commit -m "feat(settings): テンプレート編集タブ（追加/編集/削除/既定に戻す）"
```

---

### Task 8: データタブ（全プロジェクト JSON 入出力）

**Files:**
- Create: `frontend/src/lib/storage/backup.ts`
- Test: `frontend/src/lib/storage/backup.test.ts`
- Create: `frontend/src/features/settings/DataTab.tsx`
- Modify: `frontend/src/features/settings/SettingsPanel.tsx`（`data` タブを `<DataTab/>` に）

**Interfaces:**
- Consumes: `listProjects`/`loadProjectDoc`/`createProject`/`setActiveId`(projects.ts)、`getTemplate`/`setTemplate`(template.ts)
- Produces (`backup.ts`):
  - `interface Backup { version: 1; projects: { meta: ProjectMeta; doc: MindmapDoc }[]; template: SeedNode[] }`
  - `exportAll(): Backup`
  - `importAll(data: unknown, now: string): { imported: number }`（検証して全プロジェクト＋テンプレを復元。API キーは含めない）

- [ ] **Step 1: 失敗するテストを書く（backup 純ロジック）**

```ts
// frontend/src/lib/storage/backup.test.ts
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { exportAll, importAll } from './backup';
import { createProject, listProjects, loadProjectDoc } from './projects';
import type { MindmapDoc } from '@/features/mindmap/model/types';

const docOf = (name: string): MindmapDoc => ({
  version: 1, projectName: name, rootId: 'r',
  nodes: { r: { id: 'r', text: name, parentId: null, childrenIds: [], status: 'todo' } },
});

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
  });
});

describe('backup', () => {
  it('exportAll が全プロジェクト＋テンプレを含む', () => {
    createProject({ id: 'p1', name: 'A', doc: docOf('A'), now: '2026-01-01T00:00:00Z' });
    const b = exportAll();
    expect(b.version).toBe(1);
    expect(b.projects.map((p) => p.meta.id)).toEqual(['p1']);
    expect(b.projects[0].doc.projectName).toBe('A');
    expect(Array.isArray(b.template)).toBe(true);
  });

  it('importAll でプロジェクトが復元される（round-trip）', () => {
    createProject({ id: 'p1', name: 'A', doc: docOf('A'), now: '2026-01-01T00:00:00Z' });
    const b = exportAll();
    localStorage.clear();
    const r = importAll(b, '2026-02-02T00:00:00Z');
    expect(r.imported).toBe(1);
    expect(listProjects().map((p) => p.id)).toEqual(['p1']);
    expect(loadProjectDoc('p1')?.projectName).toBe('A');
  });

  it('不正データは throw', () => {
    expect(() => importAll({ nope: true }, '2026-02-02T00:00:00Z')).toThrow();
  });
});
```

- [ ] **Step 2: 失敗を確認**

Run: `cd frontend && npx vitest run src/lib/storage/backup.test.ts`
Expected: FAIL

- [ ] **Step 3: backup.ts を実装**

```ts
// frontend/src/lib/storage/backup.ts
import type { MindmapDoc } from '@/features/mindmap/model/types';
import { MindmapDocSchema } from '@/features/mindmap/model/schema';
import type { ProjectMeta } from './projects';
import { listProjects, loadProjectDoc, createProject, setActiveId } from './projects';
import type { SeedNode } from '@/features/seed/load-seed';
import { getTemplate, setTemplate } from './template';

export interface Backup {
  version: 1;
  projects: { meta: ProjectMeta; doc: MindmapDoc }[];
  template: SeedNode[];
}

export function exportAll(): Backup {
  const projects: { meta: ProjectMeta; doc: MindmapDoc }[] = [];
  for (const meta of listProjects()) {
    const doc = loadProjectDoc(meta.id);
    if (doc) projects.push({ meta, doc });
  }
  return { version: 1, projects, template: getTemplate() };
}

export function importAll(data: unknown, now: string): { imported: number } {
  const d = data as Partial<Backup>;
  if (!d || d.version !== 1 || !Array.isArray(d.projects)) {
    throw new Error('バックアップ形式が不正です');
  }
  let imported = 0;
  let firstId: string | null = null;
  for (const entry of d.projects) {
    const parsed = MindmapDocSchema.safeParse(entry?.doc);
    const id = entry?.meta?.id;
    const name = entry?.meta?.name;
    if (!parsed.success || typeof id !== 'string' || typeof name !== 'string') continue;
    createProject({ id, name, doc: parsed.data, now });
    if (!firstId) firstId = id;
    imported += 1;
  }
  if (Array.isArray(d.template)) setTemplate(d.template);
  if (firstId) setActiveId(firstId);
  if (imported === 0) throw new Error('取り込めるプロジェクトがありませんでした');
  return { imported };
}
```

- [ ] **Step 4: パス確認**

Run: `cd frontend && npx vitest run src/lib/storage/backup.test.ts`
Expected: PASS（3件）

- [ ] **Step 5: DataTab を実装（ブラウザ DL / ファイル取込）**

```tsx
// frontend/src/features/settings/DataTab.tsx
'use client';
import { useRef, useState } from 'react';
import { exportAll, importAll } from '@/lib/storage/backup';
import { useProjectsStore } from '@/features/projects/projects-store';

export function DataTab() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState('');
  const refresh = useProjectsStore((s) => s.refresh);

  const doExport = () => {
    const blob = new Blob([JSON.stringify(exportAll(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mindmap-backup.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const doImport = async (file: File) => {
    try {
      const data = JSON.parse(await file.text());
      const { imported } = importAll(data, new Date().toISOString());
      refresh();
      setMsg(`${imported} 件のプロジェクトを取り込みました`);
    } catch (e) {
      setMsg(`取り込み失敗: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  return (
    <div>
      <p>全プロジェクトとテンプレートを1つの JSON で退避／復元します（API キーは含まれません）。</p>
      <button onClick={doExport}>エクスポート（JSON ダウンロード）</button>
      <button onClick={() => fileRef.current?.click()}>インポート（JSON 取込）</button>
      <input
        ref={fileRef}
        type="file"
        accept="application/json"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void doImport(f);
          e.target.value = '';
        }}
      />
      {msg && <p role="status">{msg}</p>}
    </div>
  );
}
```

- [ ] **Step 6: SettingsPanel の data タブを差し替え**

`SettingsPanel.tsx` に `import { DataTab } from './DataTab';` を追加し、
`{tab === 'data' && <div>（データ入出力は Task 8 で実装）</div>}` を
`{tab === 'data' && <DataTab />}` に変更。

- [ ] **Step 7: 型チェック＋テスト**

Run: `cd frontend && npx vitest run src/lib/storage/backup.test.ts && npx tsc --noEmit`
Expected: PASS＋型クリーン

- [ ] **Step 8: commit**

```bash
git add frontend/src/lib/storage/backup.ts frontend/src/lib/storage/backup.test.ts frontend/src/features/settings/DataTab.tsx frontend/src/features/settings/SettingsPanel.tsx
git commit -m "feat(settings): 全プロジェクト JSON の書出/取込データタブ"
```

---

### Task 9: 統合（サイドバー設定入口・AIゲーティング・旧UI削除）

**Files:**
- Modify: `frontend/src/features/projects/ProjectSidebar.tsx`（「⚙ 設定」ボタン＋ SettingsPanel 開閉 state）
- Modify: `frontend/src/features/mindmap/MindmapEditor.tsx`（`<ApiKeySettings/>` 削除・パレットを AI 可否でゲート・理由表示）
- Modify: `frontend/src/features/ai/CommandPalette.tsx`（不要なら変更なし。ゲートは MindmapEditor 側で実施）
- Delete: `frontend/src/features/ai/ApiKeySettings.tsx`, `frontend/src/features/ai/ApiKeySettings.module.css`, `frontend/src/lib/api-key.ts`, `frontend/src/lib/api-key.test.ts`

**Interfaces:**
- Consumes: `SettingsPanel`(Task 6)、`computeAiEnabled`(Task 5)、`fetchCapabilities`/`getAiSettings`

- [ ] **Step 1: 旧 Anthropic 専用 UI/設定を削除**

```bash
git rm frontend/src/features/ai/ApiKeySettings.tsx frontend/src/features/ai/ApiKeySettings.module.css frontend/src/lib/api-key.ts frontend/src/lib/api-key.test.ts
```

- [ ] **Step 2: サイドバーに設定入口を追加**

`ProjectSidebar.tsx` を編集：`useState` で `settingsOpen` を持ち、`＋ 新規` の下に「⚙ 設定」ボタンを追加、押下で `SettingsPanel` を開く。ファイル冒頭に `import { useState } from 'react';` と `import { SettingsPanel } from '@/features/settings/SettingsPanel';` を追加。JSX 末尾（`</aside>` の直前）にボタン、`</aside>` の外側（フラグメントで包む）に `{settingsOpen && <SettingsPanel onClose={() => setSettingsOpen(false)} />}` を配置。

```tsx
// 例（既存 return を <> で包む）
return (
  <>
    <aside className={styles.sidebar}>
      {/* ...既存の list... */}
      <button className={styles.new} onClick={() => create(`プロジェクト${projects.length + 1}`)}>
        ＋ 新規
      </button>
      <button className={styles.settings} onClick={() => setSettingsOpen(true)}>
        ⚙ 設定
      </button>
    </aside>
    {settingsOpen && <SettingsPanel onClose={() => setSettingsOpen(false)} />}
  </>
);
```

`ProjectSidebar.module.css` に `.settings { margin: 0 8px 8px; padding: 8px; border: none; background: transparent; text-align: left; cursor: pointer; }` を追加。

- [ ] **Step 3: MindmapEditor で AI をゲート＋旧ボタン削除**

`MindmapEditor.tsx`：
- `import { ApiKeySettings } ...` と `<ApiKeySettings />` を削除。
- capabilities を1回取得し、`computeAiEnabled(getAiSettings(), caps)` で `aiEnabled`/`reason` を state 管理。
- `onPalette` を「`aiEnabled` なら開く、そうでなければ `banner` に `reason` を表示」に変更。

```tsx
// 追加 import
import { fetchCapabilities } from '@/lib/ai-client';
import { getAiSettings } from '@/lib/storage/ai-settings';
import { computeAiEnabled } from '@/features/ai/ai-availability';

// コンポーネント内
const [caps, setCaps] = useState({ claudeAvailable: false });
useEffect(() => {
  void fetchCapabilities().then(setCaps);
}, []);

// onPalette 差し替え
onPalette: useCallback(() => {
  const { enabled, reason } = computeAiEnabled(getAiSettings(), caps);
  if (enabled) setShowPalette(true);
  else setBanner(reason);
}, [caps]),
```

（`useState`/`useEffect` は既存 import に含める。`banner`/`setBanner` は既存。）

- [ ] **Step 4: 型チェック＋全テスト**

Run: `cd frontend && npx tsc --noEmit && npm test`
Expected: 型クリーン・全テスト緑（削除した `api-key.test.ts` 分だけ件数が減る）

- [ ] **Step 5: 手動確認は controller が実施（実装者はスキップ）**

- [ ] **Step 6: commit**

```bash
git add -A frontend/src/features/projects/ProjectSidebar.tsx frontend/src/features/projects/ProjectSidebar.module.css frontend/src/features/mindmap/MindmapEditor.tsx
git commit -m "feat(settings): サイドバー設定入口＋AIゲーティング、旧APIキーUIを撤去"
```

---

## Self-Review 結果（このplan）

- **Spec coverage（Phase 2）**: AI設定=Task1 / 3プロバイダ runner=Task2 / `/api/ai` 分岐＋client=Task3 / capabilities=Task4 / ゲーティング=Task5 / 設定パネル＋プロバイダタブ=Task6 / テンプレ編集=Task7 / JSON入出力=Task8 / 統合・旧UI撤去=Task9。**エクスポートDL(requirements.md)・FSルート削除・Vercel設定は Phase 3**。
- **Placeholder scan**: 各ステップに実コードあり。Task6 のテンプレ/データタブは「後続で差し替え」と明記（Task7/8 が実施）。
- **Type consistency**: `Provider`/`ProviderConfig`/`AiSettings`(Task1) は Task3/5/6 で一貫。`RawRunner`(既存) は Task2/3。`resolveRunner`(Task3) は route が使用。`SeedNode`(既存) は Task7/8。`ProjectMeta`/`MindmapDoc` は Task8 backup。`computeAiEnabled`(Task5) は Task9。
- **既知の非対象/deferred**: プロバイダのネイティブ structured-output は使わず prompt+JSON+zod 継続。model 既定 ID は最新でない可能性ありだが UI 変更可。テンプレ並べ替えは MVP 外。

## ロードマップ（Phase 3）
- `requirements.md` をブラウザ DL（Blob）に変更、`/api/mindmap`・`/api/export`（FS書込）を削除。Vercel プロジェクト設定（root=`frontend`、関数=`/api/ai*` のみ、env 不要）。E2E を新UI（サイドバー/複数プロジェクト）向けに更新。
