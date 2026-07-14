import type { MindmapDoc, MindNode } from './types';

export function getParent(doc: MindmapDoc, id: string): MindNode | null {
  const p = doc.nodes[id]?.parentId;
  return p ? (doc.nodes[p] ?? null) : null;
}

function siblingAt(doc: MindmapDoc, id: string, delta: number): string | null {
  const parentId = doc.nodes[id]?.parentId;
  if (!parentId) return null;
  const sibs = doc.nodes[parentId].childrenIds;
  const idx = sibs.indexOf(id);
  const t = idx + delta;
  return t >= 0 && t < sibs.length ? sibs[t] : null;
}

export function getPrevSibling(doc: MindmapDoc, id: string): string | null {
  return siblingAt(doc, id, -1);
}

export function getNextSibling(doc: MindmapDoc, id: string): string | null {
  return siblingAt(doc, id, 1);
}

export function getFirstChild(doc: MindmapDoc, id: string): string | null {
  const n = doc.nodes[id];
  if (!n || n.collapsed || n.childrenIds.length === 0) return null;
  return n.childrenIds[0];
}

export function visibleNodeIds(doc: MindmapDoc): string[] {
  const out: string[] = [];
  const walk = (id: string) => {
    const n = doc.nodes[id];
    if (!n) return;
    out.push(id);
    if (!n.collapsed) n.childrenIds.forEach(walk);
  };
  walk(doc.rootId);
  return out;
}
