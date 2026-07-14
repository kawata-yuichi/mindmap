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
