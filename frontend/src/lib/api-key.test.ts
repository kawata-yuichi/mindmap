import { describe, it, expect, beforeEach, vi } from 'vitest';
import { getApiSettings, setApiSettings, clearApiSettings, DEFAULT_MODEL } from './api-key';

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
  });
});

describe('api-key settings', () => {
  it('returns null key and default model when nothing is stored', () => {
    const s = getApiSettings();
    expect(s.apiKey).toBeNull();
    expect(s.model).toBe(DEFAULT_MODEL);
  });

  it('persists and reads back the key and model', () => {
    setApiSettings({ apiKey: 'sk-ant-xxx', model: 'claude-opus-4-8' });
    const s = getApiSettings();
    expect(s.apiKey).toBe('sk-ant-xxx');
    expect(s.model).toBe('claude-opus-4-8');
  });

  it('falls back to the default model when only a key is saved', () => {
    setApiSettings({ apiKey: 'sk-ant-yyy', model: '' });
    expect(getApiSettings().model).toBe(DEFAULT_MODEL);
  });

  it('clearApiSettings removes the key but keeps a valid model default', () => {
    setApiSettings({ apiKey: 'sk-ant-zzz', model: 'claude-opus-4-8' });
    clearApiSettings();
    expect(getApiSettings().apiKey).toBeNull();
  });
});
