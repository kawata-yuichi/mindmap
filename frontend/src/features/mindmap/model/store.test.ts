import { describe, it, expect, beforeEach } from 'vitest';
import { useMindmapStore } from './store';
import type { MindmapDoc } from './types';

function doc(): MindmapDoc {
  return {
    version: 1, projectName: 't', rootId: 'root',
    nodes: {
      root: { id: 'root', text: 'r', parentId: null, childrenIds: ['a', 'b'], status: 'todo' },
      a: { id: 'a', text: 'A', parentId: 'root', childrenIds: [], status: 'todo' },
      b: { id: 'b', text: 'B', parentId: 'root', childrenIds: [], status: 'todo' },
    },
  };
}

describe('useMindmapStore', () => {
  beforeEach(() => useMindmapStore.getState().loadDoc(doc()));

  it('navigation moves selection among visible nodes', () => {
    const s = useMindmapStore.getState();
    s.loadDoc(doc());
    useMindmapStore.setState({ selectedId: 'a' });
    useMindmapStore.getState().navDown();
    expect(useMindmapStore.getState().selectedId).toBe('b');
    useMindmapStore.getState().navParent();
    expect(useMindmapStore.getState().selectedId).toBe('root');
  });

  it('addChild adds and selects+edits new node', () => {
    useMindmapStore.setState({ selectedId: 'a' });
    useMindmapStore.getState().addChild();
    const st = useMindmapStore.getState();
    expect(st.doc.nodes.a.childrenIds).toHaveLength(1);
    expect(st.editingId).toBe(st.selectedId);
  });

  it('undo reverts a structural change', () => {
    useMindmapStore.setState({ selectedId: 'a' });
    useMindmapStore.getState().addChild();
    expect(useMindmapStore.getState().doc.nodes.a.childrenIds).toHaveLength(1);
    useMindmapStore.getState().undo();
    expect(useMindmapStore.getState().doc.nodes.a.childrenIds).toHaveLength(0);
  });

  it('dispatch routes ActionId to the matching action', () => {
    useMindmapStore.setState({ selectedId: 'a' });
    useMindmapStore.getState().dispatch('add-sibling');
    expect(useMindmapStore.getState().doc.nodes.root.childrenIds).toHaveLength(3);
  });
});
