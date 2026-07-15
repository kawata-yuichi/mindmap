import { describe, it, expect, beforeEach, vi } from 'vitest';
import { exportAll, importAll } from './backup';
import { createProject, listProjects, loadProjectDoc } from './projects';
import {
  createTemplate,
  getTemplateNodes,
  listTemplates,
  updateTemplateNodes,
  DEFAULT_TEMPLATE_ID,
} from './templates';
import type { MindmapDoc } from '@/features/mindmap/model/types';

const docOf = (name: string): MindmapDoc => ({
  version: 1,
  projectName: name,
  rootId: 'r',
  nodes: { r: { id: 'r', text: name, parentId: null, childrenIds: [], status: 'todo' } },
});

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
  });
});

describe('backup', () => {
  it('exportAll が全プロジェクト＋テンプレを含む', () => {
    createProject({ id: 'p1', name: 'A', doc: docOf('A'), now: '2026-01-01T00:00:00Z' });
    const b = exportAll();
    expect(b.version).toBe(1);
    expect(b.projects.map((p) => p.meta.id)).toEqual(['p1']);
    expect(b.projects[0].doc.projectName).toBe('A');
    expect(Array.isArray(b.templates)).toBe(true);
    expect(b.templates![0].id).toBe(DEFAULT_TEMPLATE_ID);
  });

  it('importAll でプロジェクトが復元される（round-trip）', () => {
    createProject({ id: 'p1', name: 'A', doc: docOf('A'), now: '2026-01-01T00:00:00Z' });
    const b = exportAll();
    localStorage.clear();
    const r = importAll(b, '2026-02-02T00:00:00Z');
    expect(r.imported).toBe(1);
    expect(listProjects().map((p) => p.id)).toEqual(['p1']);
    expect(loadProjectDoc('p1')?.projectName).toBe('A');
  });

  it('不正データは throw', () => {
    expect(() => importAll({ nope: true }, '2026-02-02T00:00:00Z')).toThrow();
  });

  it('既存プロジェクトがある状態で importAll しても重複しない（upsert）', () => {
    createProject({ id: 'p1', name: 'A', doc: docOf('A'), now: '2026-01-01T00:00:00Z' });
    const b = exportAll();
    // localStorage をクリアせず、既存 p1 がある状態で再取込する
    importAll(b, '2026-03-03T00:00:00Z');
    expect(listProjects().filter((p) => p.id === 'p1').length).toBe(1);
    expect(listProjects().length).toBe(1);
    expect(loadProjectDoc('p1')?.projectName).toBe('A');
  });

  it('全件が不正な import は throw し、テンプレートも変更されない', () => {
    updateTemplateNodes(DEFAULT_TEMPLATE_ID, [{ text: 'CUSTOM' }], '2026-04-04T00:00:00Z');
    expect(() =>
      importAll(
        {
          version: 1,
          projects: [{ meta: { id: 'x', name: 'X' }, doc: { bogus: true } }],
          templates: [
            { id: DEFAULT_TEMPLATE_ID, name: '既定', nodes: [{ text: 'SHOULD_NOT_APPLY' }] },
          ],
        },
        '2026-04-04T00:00:00Z',
      ),
    ).toThrow();
    expect(getTemplateNodes(DEFAULT_TEMPLATE_ID)).toEqual([{ text: 'CUSTOM' }]);
  });

  it('templates が round-trip し、自作テンプレは upsert される', () => {
    createProject({ id: 'p1', name: 'A', doc: docOf('A'), now: '2026-01-01T00:00:00Z' });
    createTemplate({ id: 't1', name: 'マイ', nodes: [{ text: 'X' }], now: '2026-01-01T00:00:00Z' });
    const b = exportAll();
    localStorage.clear();
    importAll(b, '2026-02-02T00:00:00Z');
    importAll(b, '2026-02-03T00:00:00Z'); // 再取込でも重複しない
    expect(listTemplates().filter((t) => t.id === 't1')).toHaveLength(1);
    expect(getTemplateNodes('t1')).toEqual([{ text: 'X' }]);
  });

  it('旧形式（template 単一）の import は既定テンプレへ取り込む', () => {
    createProject({ id: 'p1', name: 'A', doc: docOf('A'), now: '2026-01-01T00:00:00Z' });
    const legacy = {
      version: 1,
      projects: exportAll().projects,
      template: [{ text: '旧形式' }],
    };
    importAll(legacy, '2026-02-02T00:00:00Z');
    expect(getTemplateNodes(DEFAULT_TEMPLATE_ID)).toEqual([{ text: '旧形式' }]);
  });

  it('不正な TemplateEntry はスキップされ、正しいものだけ取り込まれる', () => {
    createProject({ id: 'p1', name: 'A', doc: docOf('A'), now: '2026-01-01T00:00:00Z' });
    const b = exportAll();
    importAll(
      {
        version: 1,
        projects: b.projects,
        templates: [
          { id: 42, name: 'bad-id', nodes: [] },
          { id: 'ok1', name: 7, nodes: [] },
          { id: 'ok2', name: 'no-nodes', nodes: 'x' },
          { id: 'good', name: '正しい', nodes: [{ text: 'X' }] },
        ],
      } as unknown,
      '2026-05-05T00:00:00Z',
    );
    expect(listTemplates().map((t) => t.id)).toEqual(['default', 'good']);
    expect(getTemplateNodes('good')).toEqual([{ text: 'X' }]);
  });
});
