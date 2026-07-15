import { describe, it, expect, beforeEach, vi } from 'vitest';
import { getTemplate, setTemplate, resetTemplate } from './template';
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

describe('template storage', () => {
  beforeEach(() => localStorage.clear());

  it('未設定なら DEFAULT_TEMPLATE を返す', () => {
    expect(getTemplate()).toEqual(DEFAULT_TEMPLATE);
  });

  it('setTemplate した内容を返す', () => {
    setTemplate([{ text: 'X' }]);
    expect(getTemplate()).toEqual([{ text: 'X' }]);
  });

  it('resetTemplate で既定へ戻る', () => {
    setTemplate([{ text: 'X' }]);
    resetTemplate();
    expect(getTemplate()).toEqual(DEFAULT_TEMPLATE);
  });

  it('保存値が配列でない場合は DEFAULT_TEMPLATE を返す', () => {
    localStorage.setItem('mindmap.template', JSON.stringify({ not: 'array' }));
    expect(getTemplate()).toEqual(DEFAULT_TEMPLATE);
  });

  it('getTemplate() の返り値を破壊的に変更しても既定は汚染されない', () => {
    const t = getTemplate();
    t.push({ text: 'MUT' });
    expect(getTemplate()).toEqual(DEFAULT_TEMPLATE); // 2回目も汚染されていない
    expect(getTemplate().some((n) => n.text === 'MUT')).toBe(false);
  });
});
