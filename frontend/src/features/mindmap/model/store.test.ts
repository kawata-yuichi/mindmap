import { describe, it, expect, beforeEach } from 'vitest';
import { useMindmapStore } from './store';
import type { MindmapDoc } from './types';

function doc(): MindmapDoc {
  return {
    version: 1,
    projectName: 't',
    rootId: 'root',
    nodes: {
      root: { id: 'root', text: 'r', parentId: null, childrenIds: ['a', 'b'], status: 'todo' },
      a: { id: 'a', text: 'A', parentId: 'root', childrenIds: [], status: 'todo' },
      b: { id: 'b', text: 'B', parentId: 'root', childrenIds: [], status: 'todo' },
    },
  };
}

// root ── a ── a1, a2 / b ── b1（同深さ移動の親またぎ検証用）
function deepDoc(): MindmapDoc {
  return {
    version: 1,
    projectName: 't',
    rootId: 'root',
    nodes: {
      root: { id: 'root', text: 'r', parentId: null, childrenIds: ['a', 'b'], status: 'todo' },
      a: { id: 'a', text: 'A', parentId: 'root', childrenIds: ['a1', 'a2'], status: 'todo' },
      a1: { id: 'a1', text: 'A1', parentId: 'a', childrenIds: [], status: 'todo' },
      a2: { id: 'a2', text: 'A2', parentId: 'a', childrenIds: [], status: 'todo' },
      b: { id: 'b', text: 'B', parentId: 'root', childrenIds: ['b1'], status: 'todo' },
      b1: { id: 'b1', text: 'B1', parentId: 'b', childrenIds: [], status: 'todo' },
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

  it('does not push history for a no-op boundary move', () => {
    useMindmapStore.setState({ selectedId: 'a' });
    useMindmapStore.getState().moveUp();
    expect(useMindmapStore.getState().history.past).toHaveLength(0);

    useMindmapStore.getState().addChild();
    expect(useMindmapStore.getState().history.past).toHaveLength(1);
  });

  it('navDown/navUp move across parents at the same depth (visible tree order)', () => {
    useMindmapStore.getState().loadDoc(deepDoc());
    useMindmapStore.setState({ selectedId: 'a2' });
    useMindmapStore.getState().navDown();
    expect(useMindmapStore.getState().selectedId).toBe('b1');
    useMindmapStore.getState().navUp();
    expect(useMindmapStore.getState().selectedId).toBe('a2');
  });

  it('navDown/navUp stop at the ends of the same-depth sequence', () => {
    useMindmapStore.getState().loadDoc(deepDoc());
    useMindmapStore.setState({ selectedId: 'b1' });
    useMindmapStore.getState().navDown();
    expect(useMindmapStore.getState().selectedId).toBe('b1');
    useMindmapStore.setState({ selectedId: 'a1' });
    useMindmapStore.getState().navUp();
    expect(useMindmapStore.getState().selectedId).toBe('a1');
  });

  it('navDown does not descend into children (same depth only)', () => {
    useMindmapStore.getState().loadDoc(deepDoc());
    useMindmapStore.setState({ selectedId: 'a' });
    useMindmapStore.getState().navDown();
    expect(useMindmapStore.getState().selectedId).toBe('b');
  });

  it('collapse/expand set collapsed directionally without history noise', () => {
    useMindmapStore.getState().loadDoc(deepDoc());
    useMindmapStore.setState({ selectedId: 'a' });
    useMindmapStore.getState().dispatch('collapse');
    expect(useMindmapStore.getState().doc.nodes.a.collapsed).toBe(true);
    expect(useMindmapStore.getState().history.past).toHaveLength(1);
    // 既に折りたたみ済み → no-op（履歴に積まない）
    useMindmapStore.getState().dispatch('collapse');
    expect(useMindmapStore.getState().history.past).toHaveLength(1);
    useMindmapStore.getState().dispatch('expand');
    expect(useMindmapStore.getState().doc.nodes.a.collapsed).toBe(false);
    expect(useMindmapStore.getState().history.past).toHaveLength(2);
  });

  it('navigation clears multi-selection', () => {
    useMindmapStore.setState({ selection: ['a', 'b'], selectedId: 'a' });
    useMindmapStore.getState().navDown();
    expect(useMindmapStore.getState().selection).toEqual([]);
    expect(useMindmapStore.getState().selectedId).toBe('b');
  });

  it('deleteSelected resets editingId', () => {
    useMindmapStore.setState({ selectedId: 'a', editingId: 'a' });
    useMindmapStore.getState().deleteSelected();
    expect(useMindmapStore.getState().editingId).toBeNull();
  });

  it('addSibling on root is a no-op and does not enter a phantom edit state', () => {
    useMindmapStore.setState({ selectedId: 'root', editingId: null });
    const before = useMindmapStore.getState().doc;
    useMindmapStore.getState().addSibling();
    const st = useMindmapStore.getState();
    expect(st.doc).toBe(before);
    expect(st.editingId).toBeNull();
    expect(st.selectedId).toBe('root');
    expect(st.doc.nodes.root.childrenIds).toEqual(['a', 'b']);
    expect(st.history.past).toHaveLength(0);
  });

  it('dispatching add-sibling on root is a no-op and does not enter a phantom edit state', () => {
    useMindmapStore.setState({ selectedId: 'root' });
    const before = useMindmapStore.getState().doc;
    useMindmapStore.getState().dispatch('add-sibling');
    const st = useMindmapStore.getState();
    expect(st.doc).toBe(before);
    expect(st.editingId).toBeNull();
  });

  it('after creating a child then undo, editingId is cleared and selectedId points at an existing node', () => {
    useMindmapStore.setState({ selectedId: 'a' });
    useMindmapStore.getState().addChild();
    const createdId = useMindmapStore.getState().selectedId;
    useMindmapStore.getState().undo();
    const st = useMindmapStore.getState();
    expect(st.editingId).toBeNull();
    expect(st.doc.nodes[st.selectedId]).toBeDefined();
    expect(st.selectedId).not.toBe(createdId);
  });

  it('undo clamps a stale selection after add+edit+undo twice', () => {
    useMindmapStore.setState({ selectedId: 'a' });
    useMindmapStore.getState().addChild();
    expect(useMindmapStore.getState().editingId).toBe(useMindmapStore.getState().selectedId);
    useMindmapStore.getState().commitEdit('x');
    useMindmapStore.getState().undo();
    useMindmapStore.getState().undo();
    const st = useMindmapStore.getState();
    expect(st.doc.nodes[st.selectedId]).toBeDefined();
    expect(st.editingId).toBeNull();
  });

  it('aiSuggest stages ai children and acceptStaged clears their origin', () => {
    useMindmapStore.setState({ selectedId: 'a' });
    useMindmapStore.getState().aiSuggest({ suggestions: [{ text: 'X' }] });
    const st = useMindmapStore.getState();
    expect(st.stagedIds).toHaveLength(1);
    expect(st.doc.nodes[st.stagedIds[0]].origin).toBe('ai');
    useMindmapStore.getState().acceptStaged();
    const st2 = useMindmapStore.getState();
    expect(st2.stagedIds).toHaveLength(0);
    const child = st2.doc.nodes.a.childrenIds[0];
    expect(st2.doc.nodes[child].origin).toBeUndefined();
  });

  it('rejectStaged removes staged nodes', () => {
    useMindmapStore.setState({ selectedId: 'a' });
    useMindmapStore.getState().aiSuggest({ suggestions: [{ text: 'X' }, { text: 'Y' }] });
    const ids = useMindmapStore.getState().stagedIds;
    useMindmapStore.getState().rejectStaged();
    const st = useMindmapStore.getState();
    expect(st.stagedIds).toHaveLength(0);
    ids.forEach((id) => expect(st.doc.nodes[id]).toBeUndefined());
  });
});
