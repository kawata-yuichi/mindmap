'use client';
import { useEffect } from 'react';
import { resolveBinding } from './keymap';
import { useMindmapStore } from './model/store';

interface Callbacks {
  onHelp: () => void;
  onPalette: () => void;
  onSave: () => void;
  onExport: () => void;
}

export function useKeyboard(cb: Callbacks): void {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const { editingId, doc } = useMindmapStore.getState();
      // editingId が doc 上に存在しない（空振り作成や undo で消えた等）場合は
      // NodeCard の input が描画されないため、nav 扱いにしてキー入力を止めない
      const mode = editingId && doc.nodes[editingId] ? 'edit' : 'nav';
      // 編集中の入力欄は NodeCard 内で処理するため、ここでは nav のみ扱う
      if (mode === 'edit') return;
      const binding = resolveBinding(e, mode);
      if (!binding) return;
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
        case 'edit':
          useMindmapStore.getState().beginEdit();
          return;
        default:
          useMindmapStore.getState().dispatch(binding.action);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [cb]);
}
