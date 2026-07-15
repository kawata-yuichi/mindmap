'use client';
import { useState } from 'react';
import type { SeedNode } from '@/features/seed/load-seed';
import {
  listTemplates,
  getTemplateNodes,
  createTemplate,
  renameTemplate,
  removeTemplate,
  updateTemplateNodes,
  resetDefaultTemplate,
  DEFAULT_TEMPLATE_ID,
} from '@/lib/storage/templates';
import { newId } from '@/lib/id';
import { TemplateNodeList } from './TemplateNodeList';
import { remapExpandedAfterRemove } from './expanded-paths';

// 破壊的編集を避けるため常にディープコピーで扱う。
const clone = (t: SeedNode[]): SeedNode[] => structuredClone(t);

export function TemplateTab() {
  const [templates, setTemplates] = useState(() => listTemplates());
  const [selectedId, setSelectedId] = useState(DEFAULT_TEMPLATE_ID);
  const [tree, setTree] = useState<SeedNode[]>(() =>
    clone(getTemplateNodes(DEFAULT_TEMPLATE_ID) ?? []),
  );
  // 展開済みパス集合（"0", "0.2" 形式）。初期は空＝トップレベルのみ表示。
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const isDefault = selectedId === DEFAULT_TEMPLATE_ID;
  const refresh = () => setTemplates(listTemplates());

  const select = (id: string) => {
    setSelectedId(id);
    setTree(clone(getTemplateNodes(id) ?? []));
    setExpanded(new Set());
  };

  const save = () => {
    updateTemplateNodes(selectedId, tree, new Date().toISOString());
    refresh();
  };

  const addNew = (nodes: SeedNode[]) => {
    const name = window.prompt('テンプレート名', '新しいテンプレート');
    if (!name || !name.trim()) return;
    const id = newId();
    createTemplate({ id, name: name.trim(), nodes, now: new Date().toISOString() });
    refresh();
    select(id);
  };

  const rename = () => {
    const cur = templates.find((t) => t.id === selectedId);
    const name = window.prompt('新しいテンプレート名', cur?.name ?? '');
    if (!name || !name.trim()) return;
    renameTemplate(selectedId, name.trim(), new Date().toISOString());
    refresh();
  };

  const remove = () => {
    const cur = templates.find((t) => t.id === selectedId);
    if (!window.confirm(`「${cur?.name}」を削除しますか？`)) return;
    removeTemplate(selectedId);
    refresh();
    select(DEFAULT_TEMPLATE_ID);
  };

  const reset = () => {
    resetDefaultTemplate(new Date().toISOString());
    refresh();
    select(DEFAULT_TEMPLATE_ID);
  };

  const toggle = (path: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });

  return (
    <div>
      <label htmlFor="template-select">編集するテンプレート</label>
      <select id="template-select" value={selectedId} onChange={(e) => select(e.target.value)}>
        {templates.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
      </select>
      <div>
        <button onClick={() => addNew(clone(tree))}>＋新規（現在を複製）</button>
        <button onClick={() => addNew([])}>＋新規（空）</button>
        <button onClick={rename} disabled={isDefault}>
          リネーム
        </button>
        <button onClick={remove} disabled={isDefault}>
          削除
        </button>
      </div>
      <p>新規プロジェクト作成時に、ここで編集したテンプレートを選べます。</p>
      <TemplateNodeList
        nodes={tree}
        path=""
        expanded={expanded}
        onToggle={toggle}
        onChange={(next) => setTree([...next])}
        onRemoved={(p) => setExpanded((prev) => remapExpandedAfterRemove(prev, p))}
      />
      <button onClick={() => setTree([...tree, { text: '新しいカテゴリ' }])}>＋カテゴリ追加</button>
      <div style={{ marginTop: 12 }}>
        <button onClick={save}>保存</button>
        {isDefault && <button onClick={reset}>既定に戻す</button>}
      </div>
    </div>
  );
}
