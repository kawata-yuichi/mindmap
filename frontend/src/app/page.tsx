'use client';
import { useEffect, useState } from 'react';
import { MindmapEditor } from '@/features/mindmap/MindmapEditor';
import { useMindmapStore } from '@/features/mindmap/model/store';
import { fetchDoc, saveDoc } from '@/lib/mindmap-client';
import { loadSeed } from '@/features/seed/load-seed';
import { newId } from '@/lib/id';

export default function Page() {
  const [ready, setReady] = useState(false);
  const loadDoc = useMindmapStore((s) => s.loadDoc);

  useEffect(() => {
    (async () => {
      const existing = await fetchDoc();
      loadDoc(existing ?? loadSeed('new-project', newId));
      setReady(true);
    })();
  }, [loadDoc]);

  // 変更を自動保存（デバウンス）。doc が実際に変わったときだけ保存をスケジュールする
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | null = null;
    let lastDoc = useMindmapStore.getState().doc;
    const unsub = useMindmapStore.subscribe((s) => {
      if (s.doc === lastDoc) return;
      lastDoc = s.doc;
      if (t) clearTimeout(t);
      t = setTimeout(() => {
        void saveDoc(s.doc);
      }, 500);
    });
    return () => {
      if (t) clearTimeout(t);
      unsub();
    };
  }, []);

  if (!ready) return <div style={{ padding: 24 }}>読み込み中…</div>;
  return <MindmapEditor />;
}
