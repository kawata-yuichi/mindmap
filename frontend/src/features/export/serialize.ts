import type { MindmapDoc, MindNode } from '@/features/mindmap/model/types';

function label(node: MindNode): string {
  return node.status === 'na' ? `${node.text} (対象外)` : node.text;
}

export function serializeToMarkdown(doc: MindmapDoc): string {
  const lines: string[] = [`# 要件定義: ${doc.projectName}`, ''];

  const render = (id: string, depth: number): void => {
    const node = doc.nodes[id];
    if (!node) return;
    const isBranch = node.childrenIds.length > 0;
    if (isBranch) {
      const hashes = '#'.repeat(Math.min(depth, 6));
      lines.push(`${hashes} ${label(node)}`, '');
      if (node.note) lines.push(node.note, '');
      for (const childId of node.childrenIds) render(childId, depth + 1);
    } else {
      lines.push(node.note ? `- ${label(node)}: ${node.note}` : `- ${label(node)}`);
    }
  };

  const root = doc.nodes[doc.rootId];
  for (const childId of root.childrenIds) render(childId, 2);
  return lines.join('\n') + '\n';
}
