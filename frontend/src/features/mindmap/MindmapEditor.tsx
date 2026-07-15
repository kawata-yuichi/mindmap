'use client';
import { useCallback, useEffect, useState } from 'react';
import { MindmapCanvas } from './MindmapCanvas';
import { useKeyboard } from './use-keyboard';
import { useMindmapStore } from './model/store';
import { ShortcutsOverlay } from '@/features/shortcuts/ShortcutsOverlay';
import { CommandPalette } from '@/features/ai/CommandPalette';
import { ApiKeySettings } from '@/features/ai/ApiKeySettings';
import { exportDoc } from '@/lib/mindmap-client';
import { useProjectsStore } from '@/features/projects/projects-store';
import { saveProjectDoc } from '@/lib/storage/projects';
import { bannerStyle } from './editor-banner';

export function MindmapEditor() {
  const [showHelp, setShowHelp] = useState(false);
  const [showPalette, setShowPalette] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [fitSignal, setFitSignal] = useState(0);
  const stagedCount = useMindmapStore((s) => s.stagedIds.length);

  useKeyboard(
    {
      onHelp: useCallback(() => setShowHelp(true), []),
      onPalette: useCallback(() => setShowPalette(true), []),
      onSave: useCallback(() => {
        const id = useProjectsStore.getState().activeId;
        if (id) saveProjectDoc(id, useMindmapStore.getState().doc, new Date().toISOString());
      }, []),
      onExport: useCallback(() => {
        exportDoc(useMindmapStore.getState().doc)
          .then((r) => setBanner(`出力しました: ${r.path}`))
          .catch((e) =>
            setBanner(`出力に失敗しました: ${e instanceof Error ? e.message : String(e)}`),
          );
      }, []),
      onArrange: useCallback(() => setFitSignal((n) => n + 1), []),
    },
    !showPalette && !showHelp,
  );

  // ステージング中は Cmd/Ctrl+Enter=確定 / Esc=取消
  useEffect(() => {
    if (stagedCount === 0) return;
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault();
        useMindmapStore.getState().acceptStaged();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        useMindmapStore.getState().rejectStaged();
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [stagedCount]);

  return (
    <div style={{ width: '100%', height: '100vh' }}>
      <MindmapCanvas fitSignal={fitSignal} />
      <ApiKeySettings />
      {stagedCount > 0 && (
        <div role="status" style={bannerStyle}>
          AI提案 {stagedCount} 件（Cmd/Ctrl+Enter: 確定 / Esc: 取消）
        </div>
      )}
      {banner && (
        <div role="status" style={{ ...bannerStyle, bottom: 56 }} onClick={() => setBanner(null)}>
          {banner}
        </div>
      )}
      {showPalette && <CommandPalette onClose={() => setShowPalette(false)} />}
      {showHelp && <ShortcutsOverlay onClose={() => setShowHelp(false)} />}
    </div>
  );
}
