'use client';
import { useMemo, useRef, useEffect } from 'react';
import {
  ReactFlow,
  Background,
  MiniMap,
  Controls,
  type NodeProps,
  type ReactFlowInstance,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useMindmapStore } from './model/store';
import { layoutDoc, type FlowNodeData } from './layout';
import { NodeCard } from './NodeCard';

const nodeTypes = {
  mind: (p: NodeProps) => (
    <NodeCard id={p.id} data={p.data as unknown as FlowNodeData} selected={!!p.selected} />
  ),
};

export function MindmapCanvas({ fitSignal = 0 }: { fitSignal?: number }) {
  const doc = useMindmapStore((s) => s.doc);
  const selectedId = useMindmapStore((s) => s.selectedId);
  const setSelected = (id: string) => useMindmapStore.setState({ selectedId: id });
  const rf = useRef<ReactFlowInstance | null>(null);

  // 自動整列: fitSignal が増えたら全体を画面にフィット
  useEffect(() => {
    if (fitSignal > 0) rf.current?.fitView({ duration: 300 });
  }, [fitSignal]);

  const { nodes, edges } = useMemo(() => {
    const laid = layoutDoc(doc);
    return {
      nodes: laid.nodes.map((n) => ({
        id: n.id,
        type: 'mind',
        position: n.position,
        // FlowNodeData には index signature がないため、React Flow v12 の
        // Node['data']（Record<string, unknown> 制約）へは unknown 経由でキャストする。
        data: n.data as unknown as Record<string, unknown>,
        selected: n.id === selectedId,
      })),
      edges: laid.edges.map((e) => ({ ...e })),
    };
  }, [doc, selectedId]);

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      onInit={(inst) => {
        // ReactFlow が nodes/edges から推論する具象ジェネリクスは、必須プロパティの
        // 有無の違いにより既定の ReactFlowInstance と構造的に一致しないため明示キャスト。
        rf.current = inst as ReactFlowInstance;
      }}
      onNodeClick={(_, n) => setSelected(n.id)}
      fitView
      // キーボード操作はアプリ独自の keymap（use-keyboard）に一元化する。
      // xyflow 組み込みのキーボード a11y（wrapper への tabIndex/フォーカス＋矢印キーでの
      // ノード移動＋Enter/Space 選択）が有効だと、ノードクリック後に wrapper がフォーカスを
      // 持ち、矢印キーでノード座標が動く／編集 input にフォーカスが渡らず editingId が残留して
      // 全ショートカットが edit モード判定で死ぬ、という競合が起きる。
      disableKeyboardA11y
      nodesFocusable={false}
      proOptions={{ hideAttribution: true }}
    >
      <Background />
      <MiniMap />
      <Controls />
    </ReactFlow>
  );
}
