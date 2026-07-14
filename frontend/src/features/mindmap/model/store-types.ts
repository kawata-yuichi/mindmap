import type { MindmapDoc } from './types';
import type { ActionId } from '../keymap';
import type { History } from './history';

export interface MindmapState {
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

export const emptyDoc: MindmapDoc = {
  version: 1,
  projectName: '',
  rootId: 'root',
  nodes: { root: { id: 'root', text: 'root', parentId: null, childrenIds: [], status: 'todo' } },
};
