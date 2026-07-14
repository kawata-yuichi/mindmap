import type { MindmapDoc } from './types';
import type { SuggestResult, GapsResult, RewriteResult } from '@/features/ai/types';
import { addChild, editNote, editText, setOrigin, deleteNode } from './tree-ops';
import { newId } from '@/lib/id';

export function applySuggest(
  doc: MindmapDoc,
  targetId: string,
  res: SuggestResult,
  idGen: () => string,
): { doc: MindmapDoc; stagedIds: string[] } {
  let d = doc;
  const stagedIds: string[] = [];
  for (const s of res.suggestions) {
    const id = idGen();
    d = addChild(d, targetId, id, s.text);
    d = setOrigin(d, id, 'ai');
    if (s.note) d = editNote(d, id, s.note);
    stagedIds.push(id);
  }
  return { doc: d, stagedIds };
}

export function applyGaps(
  doc: MindmapDoc,
  res: GapsResult,
  idGen: () => string,
): { doc: MindmapDoc; stagedIds: string[] } {
  let d = doc;
  const stagedIds: string[] = [];
  for (const m of res.missing) {
    if (!d.nodes[m.parentId]) continue;
    const id = idGen();
    d = addChild(d, m.parentId, id, m.text);
    d = setOrigin(d, id, 'ai');
    stagedIds.push(id);
  }
  return { doc: d, stagedIds };
}

export function applyRewrite(doc: MindmapDoc, targetId: string, res: RewriteResult): MindmapDoc {
  let d = editText(doc, targetId, res.text);
  if (res.note !== undefined) d = editNote(d, targetId, res.note);
  return d;
}

// --- store action factory (thin wrappers around the pure appliers) ---

type Get = () => { doc: MindmapDoc; selectedId: string; stagedIds: string[] };
type SetStaged = (p: { stagedIds: string[]; selectedId?: string }) => void;
type Commit = (doc: MindmapDoc) => void;

export function createAiActions(get: Get, set: SetStaged, commit: Commit) {
  return {
    aiSuggest: (res: SuggestResult) => {
      const { doc, stagedIds } = applySuggest(get().doc, get().selectedId, res, newId);
      commit(doc);
      set({ stagedIds });
    },
    aiGaps: (res: GapsResult) => {
      const { doc, stagedIds } = applyGaps(get().doc, res, newId);
      commit(doc);
      set({ stagedIds });
    },
    aiRewrite: (targetId: string, res: RewriteResult) => {
      commit(applyRewrite(get().doc, targetId, res));
    },
    acceptStaged: () => {
      let d = get().doc;
      for (const id of get().stagedIds) d = setOrigin(d, id, undefined);
      commit(d);
      set({ stagedIds: [] });
    },
    rejectStaged: () => {
      const rootId = get().doc.rootId;
      let d = get().doc;
      for (const id of get().stagedIds) d = deleteNode(d, id);
      commit(d);
      set({ stagedIds: [], selectedId: rootId });
    },
  };
}
