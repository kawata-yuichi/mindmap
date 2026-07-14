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

  // 変更を自動保存（デバウンス）
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | null = null;
    const unsub = useMindmapStore.subscribe((s) => {
      if (t) clearTimeout(t);
      const doc = s.doc;
      t = setTimeout(() => { void saveDoc(doc); }, 500);
    });
    return () => { if (t) clearTimeout(t); unsub(); };
  }, []);

  if (!ready) return <div style={{ padding: 24 }}>読み込み中…</div>;
  return <MindmapEditor />;
}
