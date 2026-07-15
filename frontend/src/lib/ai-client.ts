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
