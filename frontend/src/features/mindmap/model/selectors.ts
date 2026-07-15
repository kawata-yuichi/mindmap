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

function depthOf(doc: MindmapDoc, id: string): number {
  let depth = 0;
  let cur = doc.nodes[id];
  while (cur?.parentId) {
    depth++;
    cur = doc.nodes[cur.parentId];
  }
  return depth;
}

// 可視ツリー順（DFS）から同じ深さのノードだけを抜き出した列の中で、前後のノードを返す。
// 端では null（停止）。折りたたみで不可視のノードを起点にした場合も null。
export function getSameDepthNeighbor(doc: MindmapDoc, id: string, delta: number): string | null {
  if (!doc.nodes[id]) return null;
  const depth = depthOf(doc, id);
  const level = visibleNodeIds(doc).filter((nid) => depthOf(doc, nid) === depth);
  const i = level.indexOf(id);
  if (i < 0) return null;
  const t = i + delta;
  return t >= 0 && t < level.length ? level[t] : null;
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
