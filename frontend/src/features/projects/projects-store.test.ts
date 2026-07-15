import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useProjectsStore } from './projects-store';
import { loadProjectDoc } from '@/lib/storage/projects';
import { createTemplate, BLANK_TEMPLATE_ID } from '@/lib/storage/templates';

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
  });
});

const reset = () => {
  localStorage.clear();
  useProjectsStore.getState().refresh();
};

describe('projects-store', () => {
  beforeEach(reset);

  it('create で1件追加され active になる', () => {
    const id = useProjectsStore.getState().create('A');
    const s = useProjectsStore.getState();
    expect(s.projects.map((p) => p.name)).toEqual(['A']);
    expect(s.activeId).toBe(id);
  });

  it('select で active 切替', () => {
    const a = useProjectsStore.getState().create('A');
    const b = useProjectsStore.getState().create('B');
    useProjectsStore.getState().select(a);
    expect(useProjectsStore.getState().activeId).toBe(a);
    expect(b).not.toBe(a);
  });

  it('rename で名前更新', () => {
    const a = useProjectsStore.getState().create('A');
    useProjectsStore.getState().rename(a, 'A2');
    expect(useProjectsStore.getState().projects[0].name).toBe('A2');
  });

  it('active を remove すると別projectが active、最後の1件を消すと新規が作られる', () => {
    const a = useProjectsStore.getState().create('A');
    const b = useProjectsStore.getState().create('B'); // active=b
    useProjectsStore.getState().remove(b);
    expect(useProjectsStore.getState().activeId).toBe(a);
    useProjectsStore.getState().remove(a);
    const s = useProjectsStore.getState();
    expect(s.projects.length).toBe(1); // 空にならず自動生成
    expect(s.activeId).toBe(s.projects[0].id);
  });

  it('create にテンプレIDを渡すとその内容で doc が生成される', () => {
    createTemplate({
      id: 'tpl1',
      name: 'マイ',
      nodes: [{ text: 'X', children: [{ text: 'Y' }] }],
      now: '2026-07-15T00:00:00Z',
    });
    const id = useProjectsStore.getState().create('P', 'tpl1');
    const doc = loadProjectDoc(id)!;
    const rootChildren = doc.nodes[doc.rootId].childrenIds;
    expect(rootChildren).toHaveLength(1);
    expect(doc.nodes[rootChildren[0]].text).toBe('X');
    expect(doc.nodes[rootChildren[0]].childrenIds).toHaveLength(1);
  });

  it('BLANK_TEMPLATE_ID ではルートのみの doc になる', () => {
    const id = useProjectsStore.getState().create('P', BLANK_TEMPLATE_ID);
    const doc = loadProjectDoc(id)!;
    expect(doc.nodes[doc.rootId].childrenIds).toHaveLength(0);
  });
});
