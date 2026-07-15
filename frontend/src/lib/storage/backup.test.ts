import { describe, it, expect, beforeEach, vi } from 'vitest';
import { exportAll, importAll } from './backup';
import { createProject, listProjects, loadProjectDoc } from './projects';
import { setTemplate, getTemplate } from './template';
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
    expect(Array.isArray(b.template)).toBe(true);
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
    setTemplate([{ text: 'CUSTOM' }]);
    expect(() =>
      importAll(
        {
          version: 1,
          projects: [{ meta: { id: 'x', name: 'X' }, doc: { bogus: true } }],
          template: [{ text: 'SHOULD_NOT_APPLY' }],
        },
        '2026-04-04T00:00:00Z',
      ),
    ).toThrow();
    expect(getTemplate()).toEqual([{ text: 'CUSTOM' }]);
  });
});
