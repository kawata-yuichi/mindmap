export type NodeStatus = 'todo' | 'decided' | 'na';
export type NodeOrigin = 'user' | 'ai';

export interface MindNode {
  id: string;
  text: string;
  note?: string;
  childrenIds: string[];
  parentId: string | null;
  status: NodeStatus;
  collapsed?: boolean;
  origin?: NodeOrigin;
}

export interface MindmapDoc {
  version: number;
  projectName: string;
  rootId: string;
  nodes: Record<string, MindNode>;
}
