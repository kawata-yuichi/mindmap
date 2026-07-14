import type { MindmapDoc, MindNode } from '../mindmap/model/types';
import seed from './requirements-seed.json';

export interface SeedNode {
  text: string;
  children?: SeedNode[];
}

export function loadSeed(projectName: string, idGen: () => string): MindmapDoc {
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
  build(rootId, (seed as { children: SeedNode[] }).children);
  return { version: 1, projectName, rootId, nodes };
}
