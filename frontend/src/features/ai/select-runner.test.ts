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
