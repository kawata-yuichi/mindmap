import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readJSON, writeJSON, removeKey } from './local-store';

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
  });
});

describe('local-store', () => {
  beforeEach(() => localStorage.clear());

  it('writeJSON した値を readJSON で取り出せる', () => {
    writeJSON('mindmap.test', { a: 1, b: ['x'] });
    expect(readJSON<{ a: number; b: string[] }>('mindmap.test')).toEqual({ a: 1, b: ['x'] });
  });

  it('未設定キーは null', () => {
    expect(readJSON('mindmap.missing')).toBeNull();
  });

  it('壊れたJSONは null（例外を投げない）', () => {
    localStorage.setItem('mindmap.broken', '{not json');
    expect(readJSON('mindmap.broken')).toBeNull();
  });

  it('removeKey で消える', () => {
    writeJSON('mindmap.test', 1);
    removeKey('mindmap.test');
    expect(readJSON('mindmap.test')).toBeNull();
  });
});
