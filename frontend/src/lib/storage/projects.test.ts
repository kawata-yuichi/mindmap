import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  listProjects,
  getActiveId,
  setActiveId,
  loadProjectDoc,
  createProject,
  saveProjectDoc,
  renameProject,
  deleteProject,
} from './projects';
import type { MindmapDoc } from '@/features/mindmap/model/types';

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
  });
});

const docOf = (name: string): MindmapDoc => ({
  version: 1,
  projectName: name,
  rootId: 'r',
  nodes: { r: { id: 'r', text: name, parentId: null, childrenIds: [], status: 'todo' } },
});

describe('projects storage', () => {
  beforeEach(() => localStorage.clear());

  it('初期は空リスト・activeなし', () => {
    expect(listProjects()).toEqual([]);
    expect(getActiveId()).toBeNull();
  });

  it('createProject で索引と doc が保存される', () => {
    const meta = createProject({
      id: 'p1',
      name: 'A',
      doc: docOf('A'),
      now: '2026-01-01T00:00:00Z',
    });
    expect(meta).toEqual({
      id: 'p1',
      name: 'A',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    });
    expect(listProjects().map((p) => p.id)).toEqual(['p1']);
    expect(loadProjectDoc('p1')?.projectName).toBe('A');
  });

  it('壊れた doc は loadProjectDoc が null', () => {
    localStorage.setItem('mindmap.project.bad', '{"version":"x"}');
    expect(loadProjectDoc('bad')).toBeNull();
  });

  it('saveProjectDoc で updatedAt 更新', () => {
    createProject({ id: 'p1', name: 'A', doc: docOf('A'), now: '2026-01-01T00:00:00Z' });
    saveProjectDoc('p1', docOf('A2'), '2026-02-02T00:00:00Z');
    expect(loadProjectDoc('p1')?.projectName).toBe('A2');
    expect(listProjects()[0].updatedAt).toBe('2026-02-02T00:00:00Z');
  });

  it('saveProjectDoc は索引にない id では何もしない（孤児キー防止）', () => {
    saveProjectDoc('ghost', docOf('G'), '2026-02-02T00:00:00Z');
    expect(loadProjectDoc('ghost')).toBeNull();
    expect(listProjects()).toEqual([]);
  });

  it('renameProject で名前と updatedAt 更新', () => {
    createProject({ id: 'p1', name: 'A', doc: docOf('A'), now: '2026-01-01T00:00:00Z' });
    renameProject('p1', 'B', '2026-03-03T00:00:00Z');
    expect(listProjects()[0]).toMatchObject({ name: 'B', updatedAt: '2026-03-03T00:00:00Z' });
  });

  it('deleteProject で索引と doc を削除', () => {
    createProject({ id: 'p1', name: 'A', doc: docOf('A'), now: '2026-01-01T00:00:00Z' });
    deleteProject('p1');
    expect(listProjects()).toEqual([]);
    expect(loadProjectDoc('p1')).toBeNull();
  });

  it('setActiveId / getActiveId', () => {
    setActiveId('p1');
    expect(getActiveId()).toBe('p1');
  });
});
