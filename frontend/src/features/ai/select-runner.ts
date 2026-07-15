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
