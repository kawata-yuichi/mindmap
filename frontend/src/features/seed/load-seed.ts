import type { MindmapDoc, MindNode } from '../mindmap/model/types';
import seed from './requirements-seed.json';

export interface SeedNode {
  text: string;
  children?: SeedNode[];
}

// 同梱の既定テンプレ（15カテゴリ）。編集可能テンプレの初期値。
export const DEFAULT_TEMPLATE: SeedNode[] = (seed as { children: SeedNode[] }).children;

export function loadSeed(
  projectName: string,
  idGen: () => string,
  template: SeedNode[] = DEFAULT_TEMPLATE,
): MindmapDoc {
  const rootId = idGen();
  const nodes: Record<string, MindNode> = {
    [rootId]: { id: rootId, text: projectName, parentId: null, childrenIds: [], status: 'todo' },
  };
  const build = (parentId: string, children: SeedNode[]) => {
    for (const s of children) {
      const id = idGen();
      nodes[id] = { id, text: s.text, parentId, childrenIds: [], status: 'todo' };
      nodes[parentId].childrenIds.push(id);
      if (s.children) build(id, s.children);
    }
  };
  build(rootId, template);
  return { version: 1, projectName, rootId, nodes };
}
