import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  getAiSettings,
  setActiveProvider,
  setProviderKey,
  setProviderModel,
  activeConfig,
  isActiveConfigured,
  DEFAULT_MODELS,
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
    localStorage.setItem(
      'mindmap.ai',
      JSON.stringify({ activeProvider: 'bogus', providers: { openai: { key: 'x' } } }),
    );
    const s = getAiSettings();
    expect(s.activeProvider).toBe('claude'); // 不正値→既定
    expect(s.providers.openai.key).toBe('x');
    expect(s.providers.openai.model).toBe(DEFAULT_MODELS.openai); // 欠落→既定
    expect(s.providers.claude.model).toBe(DEFAULT_MODELS.claude);
  });
});
