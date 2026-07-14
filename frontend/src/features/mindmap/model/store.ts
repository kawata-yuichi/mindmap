import { create } from 'zustand';
import type { MindmapDoc } from './types';
import type { ActionId } from '../keymap';
import * as ops from './tree-ops';
import * as sel from './selectors';
import {
  type History,
  initHistory,
  pushHistory,
  undo as histUndo,
  redo as histRedo,
} from './history';
import { newId } from '@/lib/id';

interface State {
  doc: MindmapDoc;
  selectedId: string;
  editingId: string | null;
  selection: string[];
  history: History<MindmapDoc>;
  loadDoc: (doc: MindmapDoc) => void;
  navUp: () => void;
  navDown: () => void;
  navParent: () => void;
  navChild: () => void;
  addSibling: () => void;
  addChild: () => void;
  beginEdit: () => void;
  commitEdit: (text: string) => void;
  deleteSelected: () => void;
  moveUp: () => void;
  moveDown: () => void;
  indent: () => void;
  outdent: () => void;
  toggleCollapse: () => void;
  extendUp: () => void;
  extendDown: () => void;
  undo: () => void;
  redo: () => void;
  dispatch: (action: ActionId) => void;
}

const emptyDoc: MindmapDoc = {
  version: 1,
  projectName: '',
  rootId: 'root',
  nodes: { root: { id: 'root', text: 'root', parentId: null, childrenIds: [], status: 'todo' } },
};

export const useMindmapStore = create<State>((set, get) => {
  // doc を更新し履歴に積む共通処理（no-op な doc 変更は履歴に積まない）
  const commit = (next: MindmapDoc) => {
    if (next === get().doc) return;
    set((s) => ({ doc: next, history: pushHistory(s.history, next) }));
  };

  const navVisible = (delta: number) => {
    const { doc, selectedId } = get();
    const vis = sel.visibleNodeIds(doc);
    const i = vis.indexOf(selectedId);
    const t = i + delta;
    if (t >= 0 && t < vis.length) set({ selectedId: vis[t], selection: [] });
  };

  return {
    doc: emptyDoc,
    selectedId: 'root',
    editingId: null,
    selection: [],
    history: initHistory(emptyDoc),

    loadDoc: (doc) =>
      set({
        doc,
        selectedId: doc.rootId,
        editingId: null,
        selection: [],
        history: initHistory(doc),
      }),

    navUp: () => navVisible(-1),
    navDown: () => navVisible(1),
    navParent: () => {
      const p = sel.getParent(get().doc, get().selectedId);
      if (p) set({ selectedId: p.id, selection: [] });
    },
    navChild: () => {
      const { doc, selectedId } = get();
      const node = doc.nodes[selectedId];
      if (node?.collapsed) return commit(ops.toggleCollapse(doc, selectedId));
      const c = sel.getFirstChild(doc, selectedId);
      if (c) set({ selectedId: c, selection: [] });
    },

    addSibling: () => {
      const { doc, selectedId } = get();
      const id = newId();
      const next = ops.addSibling(doc, selectedId, id);
      if (next === doc) return; // root など親が無い対象への追加は空振り
      commit(next);
      set({ selectedId: id, editingId: id, selection: [] });
    },
    addChild: () => {
      const { doc, selectedId } = get();
      const id = newId();
      const next = ops.addChild(doc, selectedId, id);
      if (next === doc) return; // 対象ノードが存在しない場合の空振り
      commit(next);
      set({ selectedId: id, editingId: id, selection: [] });
    },

    beginEdit: () => set({ editingId: get().selectedId }),
    commitEdit: (text) => {
      const { editingId, doc } = get();
      if (editingId) commit(ops.editText(doc, editingId, text));
      set({ editingId: null });
    },

    deleteSelected: () => {
      const { doc, selectedId } = get();
      const prev =
        sel.getPrevSibling(doc, selectedId) ?? doc.nodes[selectedId]?.parentId ?? doc.rootId;
      commit(ops.deleteNode(doc, selectedId));
      set({ selectedId: prev, selection: [], editingId: null });
    },

    moveUp: () => commit(ops.moveUp(get().doc, get().selectedId)),
    moveDown: () => commit(ops.moveDown(get().doc, get().selectedId)),
    indent: () => commit(ops.indent(get().doc, get().selectedId)),
    outdent: () => commit(ops.outdent(get().doc, get().selectedId)),
    toggleCollapse: () => commit(ops.toggleCollapse(get().doc, get().selectedId)),

    extendUp: () => {
      const { doc, selectedId, selection } = get();
      const p = sel.getPrevSibling(doc, selectedId);
      if (p) set({ selection: Array.from(new Set([...selection, selectedId, p])), selectedId: p });
    },
    extendDown: () => {
      const { doc, selectedId, selection } = get();
      const n = sel.getNextSibling(doc, selectedId);
      if (n) set({ selection: Array.from(new Set([...selection, selectedId, n])), selectedId: n });
    },

    undo: () =>
      set((s) => {
        const h = histUndo(s.history);
        const doc = h.present;
        const selectedId = doc.nodes[s.selectedId] ? s.selectedId : doc.rootId;
        const editingId = s.editingId && doc.nodes[s.editingId] ? s.editingId : null;
        return { history: h, doc, selectedId, editingId };
      }),
    redo: () =>
      set((s) => {
        const h = histRedo(s.history);
        const doc = h.present;
        const selectedId = doc.nodes[s.selectedId] ? s.selectedId : doc.rootId;
        const editingId = s.editingId && doc.nodes[s.editingId] ? s.editingId : null;
        return { history: h, doc, selectedId, editingId };
      }),

    dispatch: (action) => {
      const a = get();
      const map: Partial<Record<ActionId, () => void>> = {
        'nav-up': a.navUp,
        'nav-down': a.navDown,
        'nav-parent': a.navParent,
        'nav-child': a.navChild,
        'add-sibling': a.addSibling,
        'add-child': a.addChild,
        edit: a.beginEdit,
        delete: a.deleteSelected,
        'move-up': a.moveUp,
        'move-down': a.moveDown,
        indent: a.indent,
        outdent: a.outdent,
        'toggle-collapse': a.toggleCollapse,
        'extend-up': a.extendUp,
        'extend-down': a.extendDown,
        undo: a.undo,
        redo: a.redo,
      };
      map[action]?.();
    },
  };
});
