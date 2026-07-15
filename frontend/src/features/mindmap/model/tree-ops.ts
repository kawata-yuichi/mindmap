import type { MindmapDoc, MindNode, NodeStatus, NodeOrigin } from './types';

function clone(doc: MindmapDoc): MindmapDoc {
  const nodes: Record<string, MindNode> = {};
  for (const [id, n] of Object.entries(doc.nodes)) {
    nodes[id] = { ...n, childrenIds: [...n.childrenIds] };
  }
  return { ...doc, nodes };
}

function newNode(id: string, text: string, parentId: string): MindNode {
  return { id, text, parentId, childrenIds: [], status: 'todo' };
}

export function addChild(doc: MindmapDoc, parentId: string, newId: string, text = ''): MindmapDoc {
  const d = clone(doc);
  const parent = d.nodes[parentId];
  if (!parent) return doc;
  d.nodes[newId] = newNode(newId, text, parentId);
  parent.childrenIds.push(newId);
  return d;
}

export function addSibling(
  doc: MindmapDoc,
  targetId: string,
  newId: string,
  text = '',
): MindmapDoc {
  const target = doc.nodes[targetId];
  if (!target || target.parentId === null) return doc;
  const d = clone(doc);
  const parent = d.nodes[target.parentId];
  const idx = parent.childrenIds.indexOf(targetId);
  d.nodes[newId] = newNode(newId, text, parent.id);
  parent.childrenIds.splice(idx + 1, 0, newId);
  return d;
}

export function editText(doc: MindmapDoc, id: string, text: string): MindmapDoc {
  if (!doc.nodes[id]) return doc;
  const d = clone(doc);
  d.nodes[id] = { ...d.nodes[id], text };
  return d;
}

export function editNote(doc: MindmapDoc, id: string, note: string): MindmapDoc {
  if (!doc.nodes[id]) return doc;
  const d = clone(doc);
  d.nodes[id] = { ...d.nodes[id], note };
  return d;
}

export function setStatus(doc: MindmapDoc, id: string, status: NodeStatus): MindmapDoc {
  if (!doc.nodes[id]) return doc;
  const d = clone(doc);
  d.nodes[id] = { ...d.nodes[id], status };
  return d;
}

export function setOrigin(doc: MindmapDoc, id: string, origin?: NodeOrigin): MindmapDoc {
  if (!doc.nodes[id]) return doc;
  const d = clone(doc);
  d.nodes[id] = { ...d.nodes[id], origin };
  return d;
}

export function deleteNode(doc: MindmapDoc, id: string): MindmapDoc {
  const node = doc.nodes[id];
  if (!node || node.parentId === null) return doc; // root は削除不可
  const d = clone(doc);
  const toRemove: string[] = [];
  const walk = (nid: string) => {
    toRemove.push(nid);
    d.nodes[nid].childrenIds.forEach(walk);
  };
  walk(id);
  const parent = d.nodes[node.parentId];
  parent.childrenIds = parent.childrenIds.filter((c) => c !== id);
  toRemove.forEach((nid) => delete d.nodes[nid]);
  return d;
}

function reorder(doc: MindmapDoc, id: string, delta: number): MindmapDoc {
  const node = doc.nodes[id];
  if (!node || node.parentId === null) return doc;
  const d = clone(doc);
  const siblings = d.nodes[node.parentId].childrenIds;
  const idx = siblings.indexOf(id);
  const next = idx + delta;
  if (next < 0 || next >= siblings.length) return doc; // 端でクランプ
  siblings.splice(idx, 1);
  siblings.splice(next, 0, id);
  return d;
}

export function moveUp(doc: MindmapDoc, id: string): MindmapDoc {
  return reorder(doc, id, -1);
}

export function moveDown(doc: MindmapDoc, id: string): MindmapDoc {
  return reorder(doc, id, 1);
}

export function indent(doc: MindmapDoc, id: string): MindmapDoc {
  const node = doc.nodes[id];
  if (!node || node.parentId === null) return doc;
  const siblings = doc.nodes[node.parentId].childrenIds;
  const idx = siblings.indexOf(id);
  if (idx <= 0) return doc; // 直前の兄弟が無い
  const prevId = siblings[idx - 1];
  const d = clone(doc);
  d.nodes[node.parentId].childrenIds.splice(idx, 1);
  d.nodes[prevId].childrenIds.push(id);
  d.nodes[id].parentId = prevId;
  return d;
}

export function outdent(doc: MindmapDoc, id: string): MindmapDoc {
  const node = doc.nodes[id];
  if (!node || node.parentId === null) return doc;
  const parent = doc.nodes[node.parentId];
  if (parent.parentId === null) return doc; // 親が root
  const d = clone(doc);
  d.nodes[parent.id].childrenIds = d.nodes[parent.id].childrenIds.filter((c) => c !== id);
  const grand = d.nodes[parent.parentId];
  const pIdx = grand.childrenIds.indexOf(parent.id);
  grand.childrenIds.splice(pIdx + 1, 0, id);
  d.nodes[id].parentId = grand.id;
  return d;
}

// 折りたたみ状態を方向付きで設定する。子が無い・既に同状態の場合は no-op（同一参照を返す）。
export function setCollapsed(doc: MindmapDoc, id: string, collapsed: boolean): MindmapDoc {
  const n = doc.nodes[id];
  if (!n || n.childrenIds.length === 0 || !!n.collapsed === collapsed) return doc;
  const d = clone(doc);
  d.nodes[id] = { ...d.nodes[id], collapsed };
  return d;
}

export function toggleCollapse(doc: MindmapDoc, id: string): MindmapDoc {
  if (!doc.nodes[id]) return doc;
  const d = clone(doc);
  d.nodes[id] = { ...d.nodes[id], collapsed: !d.nodes[id].collapsed };
  return d;
}
