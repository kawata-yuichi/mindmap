import type { MindmapDoc } from './types';
import type { ActionId } from '../keymap';
import type { History } from './history';
import type { SuggestResult, GapsResult, RewriteResult } from '@/features/ai/types';

export interface MindmapState {
  doc: MindmapDoc;
  selectedId: string;
  editingId: string | null;
  selection: string[];
  stagedIds: string[];
  history: History<MindmapDoc>;
  loadDoc: (doc: MindmapDoc) => void;
  aiSuggest: (res: SuggestResult) => void;
  aiGaps: (res: GapsResult) => void;
  aiRewrite: (targetId: string, res: RewriteResult) => void;
  acceptStaged: () => void;
  rejectStaged: () => void;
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
  collapse: () => void;
  expand: () => void;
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
