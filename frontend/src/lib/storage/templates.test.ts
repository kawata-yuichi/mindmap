import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  listTemplates,
  getTemplateNodes,
  createTemplate,
  renameTemplate,
  removeTemplate,
  updateTemplateNodes,
  resetDefaultTemplate,
  DEFAULT_TEMPLATE_ID,
} from './templates';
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

const NOW = '2026-07-15T00:00:00.000Z';

describe('templates storage', () => {
  it('初回は既定テンプレ1件（DEFAULT_TEMPLATE の内容）を返す', () => {
    const list = listTemplates();
    expect(list).toHaveLength(1);
    expect(list[0].id).toBe(DEFAULT_TEMPLATE_ID);
    expect(list[0].nodes).toEqual(DEFAULT_TEMPLATE);
  });

  it('旧 mindmap.template があれば既定の内容として移行し、旧キーを削除する', () => {
    localStorage.setItem('mindmap.template', JSON.stringify([{ text: '旧テンプレ' }]));
    const list = listTemplates();
    expect(list[0].nodes).toEqual([{ text: '旧テンプレ' }]);
    expect(localStorage.getItem('mindmap.template')).toBeNull();
  });

  it('createTemplate で追加され getTemplateNodes で取得できる', () => {
    createTemplate({ id: 't1', name: 'マイテンプレ', nodes: [{ text: 'X' }], now: NOW });
    expect(listTemplates().map((t) => t.id)).toEqual([DEFAULT_TEMPLATE_ID, 't1']);
    expect(getTemplateNodes('t1')).toEqual([{ text: 'X' }]);
    expect(getTemplateNodes('missing')).toBeNull();
  });

  it('rename/remove は自作テンプレに効き、既定テンプレには no-op', () => {
    createTemplate({ id: 't1', name: 'A', nodes: [], now: NOW });
    renameTemplate('t1', 'B', NOW);
    expect(listTemplates().find((t) => t.id === 't1')?.name).toBe('B');
    const defName = listTemplates()[0].name;
    renameTemplate(DEFAULT_TEMPLATE_ID, '変えたい', NOW);
    expect(listTemplates()[0].name).toBe(defName);
    removeTemplate(DEFAULT_TEMPLATE_ID);
    expect(listTemplates()[0].id).toBe(DEFAULT_TEMPLATE_ID);
    removeTemplate('t1');
    expect(listTemplates().some((t) => t.id === 't1')).toBe(false);
  });

  it('updateTemplateNodes は対象のみ更新し、入力配列を clone して保存する', () => {
    createTemplate({ id: 't1', name: 'A', nodes: [], now: NOW });
    const input = [{ text: 'Y' }];
    updateTemplateNodes('t1', input, NOW);
    input[0].text = 'MUTATED';
    expect(getTemplateNodes('t1')).toEqual([{ text: 'Y' }]);
    expect(getTemplateNodes(DEFAULT_TEMPLATE_ID)).toEqual(DEFAULT_TEMPLATE);
  });

  it('resetDefaultTemplate で既定の内容が DEFAULT_TEMPLATE に戻る', () => {
    updateTemplateNodes(DEFAULT_TEMPLATE_ID, [{ text: 'EDITED' }], NOW);
    resetDefaultTemplate(NOW);
    expect(getTemplateNodes(DEFAULT_TEMPLATE_ID)).toEqual(DEFAULT_TEMPLATE);
  });

  it('createTemplate は同じ id なら置き換える（重複エントリを作らない）', () => {
    createTemplate({ id: 't1', name: 'A', nodes: [{ text: 'X' }], now: NOW });
    createTemplate({ id: 't1', name: 'B', nodes: [{ text: 'Y' }], now: NOW });
    const matches = listTemplates().filter((t) => t.id === 't1');
    expect(matches).toHaveLength(1);
    expect(matches[0].name).toBe('B');
    expect(getTemplateNodes('t1')).toEqual([{ text: 'Y' }]);
  });

  it('createTemplate は入力配列を clone して保存する', () => {
    const input = [{ text: 'X' }];
    createTemplate({ id: 't1', name: 'A', nodes: input, now: NOW });
    input[0].text = 'MUTATED';
    expect(getTemplateNodes('t1')).toEqual([{ text: 'X' }]);
  });
});
