'use client';
import { useRef, useState } from 'react';
import { exportAll, importAll } from '@/lib/storage/backup';
import { useProjectsStore } from '@/features/projects/projects-store';
import { getActiveId, loadProjectDoc } from '@/lib/storage/projects';
import { useMindmapStore } from '@/features/mindmap/model/store';
import { emptyDoc } from '@/features/mindmap/model/store-types';

export function DataTab() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState('');
  const refresh = useProjectsStore((s) => s.refresh);

  const doExport = () => {
    const blob = new Blob([JSON.stringify(exportAll(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mindmap-backup.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const doImport = async (file: File) => {
    try {
      const data = JSON.parse(await file.text());
      const { imported } = importAll(data, new Date().toISOString());
      refresh();
      const activeId = getActiveId();
      useMindmapStore
        .getState()
        .loadDoc(activeId ? (loadProjectDoc(activeId) ?? emptyDoc) : emptyDoc);
      setMsg(`${imported} 件のプロジェクトを取り込みました`);
    } catch (e) {
      setMsg(`取り込み失敗: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  return (
    <div>
      <p>全プロジェクトとテンプレートを1つの JSON で退避／復元します（API キーは含まれません）。</p>
      <button onClick={doExport}>エクスポート（JSON ダウンロード）</button>
      <button onClick={() => fileRef.current?.click()}>インポート（JSON 取込）</button>
      <input
        ref={fileRef}
        type="file"
        accept="application/json"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void doImport(f);
          e.target.value = '';
        }}
      />
      {msg && <p role="status">{msg}</p>}
    </div>
  );
}
