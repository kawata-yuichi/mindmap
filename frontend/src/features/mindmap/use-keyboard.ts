'use client';
import { useEffect } from 'react';
import { resolveBinding } from './keymap';
import { useMindmapStore } from './model/store';

interface Callbacks {
  onHelp: () => void;
  onPalette: () => void;
  onSave: () => void;
  onExport: () => void;
  onArrange: () => void;
}

export function useKeyboard(cb: Callbacks, enabled = true): void {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (!enabled) return; // モーダル（パレット/ヘルプ）表示中は背後のマップを操作しない
      const { editingId, doc } = useMindmapStore.getState();
      // editingId が doc 上に存在しない（空振り作成や undo で消えた等）場合は
      // NodeCard の input が描画されないため、nav 扱いにしてキー入力を止めない
      const mode = editingId && doc.nodes[editingId] ? 'edit' : 'nav';
      const binding = resolveBinding(e, mode);
      if (!binding) return;
      // 編集中は input が担うキー（commit-edit 等）に触れず、'both' モード（保存）だけ処理する
      if (mode === 'edit' && binding.mode !== 'both') return;
      e.preventDefault();
      switch (binding.action) {
        case 'help':
          cb.onHelp();
          return;
        case 'palette':
          cb.onPalette();
          return;
        case 'save':
          cb.onSave();
          return;
        case 'export':
          cb.onExport();
          return;
        case 'arrange':
          cb.onArrange();
          return;
        case 'edit':
          useMindmapStore.getState().beginEdit();
          return;
        default:
          useMindmapStore.getState().dispatch(binding.action);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [cb, enabled]);
}
