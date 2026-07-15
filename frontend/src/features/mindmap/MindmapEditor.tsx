'use client';
import { useCallback, useEffect, useState } from 'react';
import { MindmapCanvas } from './MindmapCanvas';
import { useKeyboard } from './use-keyboard';
import { useMindmapStore } from './model/store';
import { ShortcutsOverlay } from '@/features/shortcuts/ShortcutsOverlay';
import { CommandPalette } from '@/features/ai/CommandPalette';
import { downloadRequirements } from '@/features/export/download-markdown';
import { fetchCapabilities } from '@/lib/ai-client';
import { getAiSettings } from '@/lib/storage/ai-settings';
import { computeAiEnabled } from '@/features/ai/ai-availability';
import { useProjectsStore } from '@/features/projects/projects-store';
import { saveProjectDoc } from '@/lib/storage/projects';
import { bannerStyle, bannerRowStyle, bannerTextStyle, bannerCloseStyle } from './editor-banner';

export function MindmapEditor() {
  const [showHelp, setShowHelp] = useState(false);
  const [showPalette, setShowPalette] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [fitSignal, setFitSignal] = useState(0);
  const [caps, setCaps] = useState({ claudeAvailable: false });
  const stagedCount = useMindmapStore((s) => s.stagedIds.length);

  useEffect(() => {
    void fetchCapabilities().then(setCaps);
  }, []);

  useKeyboard(
    {
      onHelp: useCallback(() => setShowHelp(true), []),
      onPalette: useCallback(() => {
        const { enabled, reason } = computeAiEnabled(getAiSettings(), caps);
        if (enabled) setShowPalette(true);
        else setBanner(reason);
      }, [caps]),
      onSave: useCallback(() => {
        const id = useProjectsStore.getState().activeId;
        if (id) saveProjectDoc(id, useMindmapStore.getState().doc, new Date().toISOString());
      }, []),
      onExport: useCallback(() => {
        try {
          const name = downloadRequirements(useMindmapStore.getState().doc);
          setBanner(`ダウンロードしました: ${name}`);
        } catch (e) {
          setBanner(`出力に失敗しました: ${e instanceof Error ? e.message : String(e)}`);
        }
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
      {stagedCount > 0 && (
        <div role="status" style={bannerStyle}>
          AI提案 {stagedCount} 件（Cmd/Ctrl+Enter: 確定 / Esc: 取消）
        </div>
      )}
      {banner && (
        <div
          role="status"
          style={{ ...bannerRowStyle, bottom: 56 }}
          onClick={() => setBanner(null)}
        >
          <span style={bannerTextStyle}>{banner}</span>
          <button aria-label="閉じる" style={bannerCloseStyle} onClick={() => setBanner(null)}>
            ✕
          </button>
        </div>
      )}
      {showPalette && <CommandPalette onClose={() => setShowPalette(false)} />}
      {showHelp && <ShortcutsOverlay onClose={() => setShowHelp(false)} />}
    </div>
  );
}
