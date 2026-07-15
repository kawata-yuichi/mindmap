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
