'use client';
import { useEffect, useRef, useState } from 'react';
import { MindmapEditor } from '@/features/mindmap/MindmapEditor';
import { ProjectSidebar } from '@/features/projects/ProjectSidebar';
import { ShortcutHint } from '@/features/shortcuts/ShortcutHint';
import { useMindmapStore } from '@/features/mindmap/model/store';
import { emptyDoc } from '@/features/mindmap/model/store-types';
import { useProjectsStore } from '@/features/projects/projects-store';
import { loadProjectDoc, saveProjectDoc, createProject, setActiveId } from '@/lib/storage/projects';
import { loadSeed } from '@/features/seed/load-seed';
import { getTemplateNodes, DEFAULT_TEMPLATE_ID } from '@/lib/storage/templates';
import { fetchDoc } from '@/lib/mindmap-client';
import { newId } from '@/lib/id';

export default function Page() {
  const [ready, setReady] = useState(false);
  const loadDoc = useMindmapStore((s) => s.loadDoc);
  const activeId = useProjectsStore((s) => s.activeId);
  const refresh = useProjectsStore((s) => s.refresh);
  const bootstrapped = useRef(false);

  // 起動: 索引を読み、空なら旧 /api/mindmap から移行 or テンプレで1件作成
  useEffect(() => {
    if (bootstrapped.current) return;
    bootstrapped.current = true;
    (async () => {
      refresh();
      if (useProjectsStore.getState().projects.length === 0) {
        const id = newId();
        const now = new Date().toISOString();
        let doc = null;
        try {
          doc = await fetchDoc(); // 旧サーバ保存があれば取り込む（無ければ null/404）
        } catch {
          doc = null;
        }
        const initial =
          doc ?? loadSeed('新規プロジェクト', newId, getTemplateNodes(DEFAULT_TEMPLATE_ID) ?? []);
        createProject({ id, name: initial.projectName || '既定プロジェクト', doc: initial, now });
        setActiveId(id);
        refresh();
      }
      setReady(true);
    })();
  }, [refresh]);

  // activeId が決まったら、その doc を mindmap store にロード
  useEffect(() => {
    if (!ready || !activeId) return;
    loadDoc(loadProjectDoc(activeId) ?? emptyDoc);
  }, [ready, activeId, loadDoc]);

  // mindmap doc の変更を active プロジェクトへ自動保存（デバウンス）
  useEffect(() => {
    if (!ready || !activeId) return;
    let t: ReturnType<typeof setTimeout> | null = null;
    let lastDoc = useMindmapStore.getState().doc;
    const unsub = useMindmapStore.subscribe((s) => {
      if (s.doc === lastDoc) return;
      lastDoc = s.doc;
      if (t) clearTimeout(t);
      t = setTimeout(() => {
        saveProjectDoc(activeId, s.doc, new Date().toISOString());
        t = null;
      }, 500);
    });
    return () => {
      if (t) {
        clearTimeout(t);
        saveProjectDoc(activeId, useMindmapStore.getState().doc, new Date().toISOString());
        t = null;
      }
      unsub();
    };
  }, [ready, activeId]);

  if (!ready) return <div style={{ padding: 24 }}>読み込み中…</div>;

  return (
    <div style={{ display: 'flex', width: '100vw', height: '100vh' }}>
      <ProjectSidebar />
      <main style={{ flex: 1, position: 'relative', minWidth: 0 }}>
        <MindmapEditor />
      </main>
      <ShortcutHint />
    </div>
  );
}
