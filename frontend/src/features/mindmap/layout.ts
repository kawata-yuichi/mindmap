import dagre from 'dagre';
import type { MindmapDoc, NodeStatus, NodeOrigin } from './model/types';
import { visibleNodeIds } from './model/selectors';

export interface FlowNodeData {
  label: string;
  status: NodeStatus;
  origin?: NodeOrigin;
  collapsed?: boolean;
  hasChildren: boolean;
}
export interface LaidOutNode {
  id: string;
  position: { x: number; y: number };
  data: FlowNodeData;
}
export interface LaidOutEdge {
  id: string;
  source: string;
  target: string;
}

// NodeCard.module.css の .card { width: 220px } と一致させること（実寸とズレると重なる）
const NODE_W = 220;
// 2行クランプ時の実寸（padding 8*2 + border 2*2 + 2行分のテキスト）を包含する高さ
const NODE_H = 58;

export function layoutDoc(doc: MindmapDoc): { nodes: LaidOutNode[]; edges: LaidOutEdge[] } {
  const visible = new Set(visibleNodeIds(doc));
  const g = new dagre.graphlib.Graph();
  g.setGraph({ rankdir: 'LR', nodesep: 28, ranksep: 90 });
  g.setDefaultEdgeLabel(() => ({}));

  const edges: LaidOutEdge[] = [];
  for (const id of visible) {
    g.setNode(id, { width: NODE_W, height: NODE_H });
  }
  for (const id of visible) {
    const node = doc.nodes[id];
    if (node.parentId && visible.has(node.parentId)) {
      g.setEdge(node.parentId, id);
      edges.push({ id: `${node.parentId}-${id}`, source: node.parentId, target: id });
    }
  }
  dagre.layout(g);

  const nodes: LaidOutNode[] = [];
  for (const id of visible) {
    const node = doc.nodes[id];
    const p = g.node(id);
    nodes.push({
      id,
      position: { x: p.x - NODE_W / 2, y: p.y - NODE_H / 2 },
      data: {
        label: node.text,
        status: node.status,
        origin: node.origin,
        collapsed: node.collapsed,
        hasChildren: node.childrenIds.length > 0,
      },
    });
  }
  return { nodes, edges };
}
