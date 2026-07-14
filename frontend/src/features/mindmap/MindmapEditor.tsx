'use client';
import { useCallback, useState } from 'react';
import { MindmapCanvas } from './MindmapCanvas';
import { useKeyboard } from './use-keyboard';
import { useMindmapStore } from './model/store';
import { ShortcutsOverlay } from '@/features/shortcuts/ShortcutsOverlay';
import { saveDoc } from '@/lib/mindmap-client';

export function MindmapEditor() {
  const [showHelp, setShowHelp] = useState(false);

  useKeyboard({
    onHelp: useCallback(() => setShowHelp(true), []),
    onPalette: useCallback(() => {
      /* Phase C で実装 */
    }, []),
    onSave: useCallback(() => {
      void saveDoc(useMindmapStore.getState().doc);
    }, []),
    onExport: useCallback(() => {
      /* Phase B で実装 */
    }, []),
  });

  return (
    <div style={{ width: '100vw', height: '100vh' }}>
      <MindmapCanvas />
      {showHelp && <ShortcutsOverlay onClose={() => setShowHelp(false)} />}
    </div>
  );
}
