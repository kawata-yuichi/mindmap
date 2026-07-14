'use client';
import { useCallback, useState } from 'react';
import { MindmapCanvas } from './MindmapCanvas';
import { useKeyboard } from './use-keyboard';
import { useMindmapStore } from './model/store';
import { ShortcutsOverlay } from '@/features/shortcuts/ShortcutsOverlay';
import { saveDoc, exportDoc } from '@/lib/mindmap-client';

const bannerStyle: React.CSSProperties = {
  position: 'fixed',
  bottom: 16,
  left: '50%',
  transform: 'translateX(-50%)',
  background: '#111827',
  color: '#fff',
  padding: '8px 16px',
  borderRadius: 8,
  fontSize: 13,
  maxWidth: '80vw',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  cursor: 'pointer',
};

export function MindmapEditor() {
  const [showHelp, setShowHelp] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  useKeyboard({
    onHelp: useCallback(() => setShowHelp(true), []),
    onPalette: useCallback(() => {
      /* Phase C で実装 */
    }, []),
    onSave: useCallback(() => {
      void saveDoc(useMindmapStore.getState().doc);
    }, []),
    onExport: useCallback(() => {
      exportDoc(useMindmapStore.getState().doc)
        .then((r) => setBanner(`出力しました: ${r.path}`))
        .catch((e) =>
          setBanner(`出力に失敗しました: ${e instanceof Error ? e.message : String(e)}`),
        );
    }, []),
  });

  return (
    <div style={{ width: '100vw', height: '100vh' }}>
      <MindmapCanvas />
      {banner && (
        <div role="status" style={bannerStyle} onClick={() => setBanner(null)}>
          {banner}
        </div>
      )}
      {showHelp && <ShortcutsOverlay onClose={() => setShowHelp(false)} />}
    </div>
  );
}
