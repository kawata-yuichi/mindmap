import type { MindmapDoc } from '@/features/mindmap/model/types';
import type { AiOp, SuggestResult, GapsResult, RewriteResult } from '@/features/ai/types';
import { getApiSettings } from './api-key';

export interface RunAiBody {
  op: AiOp;
  doc: MindmapDoc;
  targetId?: string;
  instruction?: string;
}

export async function runAi(body: RunAiBody): Promise<SuggestResult | GapsResult | RewriteResult> {
  // ハッカソン版: UI 登録の API キーがあればヘッダで渡す（無ければサーバ側で claude -p にフォールバック）。
  const { apiKey, model } = getApiSettings();
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (apiKey) {
    headers['x-anthropic-key'] = apiKey;
    headers['x-anthropic-model'] = model;
  }
  const res = await fetch('/api/ai', {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok) throw new Error((json as { error?: string }).error ?? `runAi failed: ${res.status}`);
  return json as SuggestResult | GapsResult | RewriteResult;
}
