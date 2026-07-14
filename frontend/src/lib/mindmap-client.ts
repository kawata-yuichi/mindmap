import type { MindmapDoc } from '@/features/mindmap/model/types';

export async function fetchDoc(): Promise<MindmapDoc | null> {
  const res = await fetch('/api/mindmap');
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`fetchDoc failed: ${res.status}`);
  return (await res.json()) as MindmapDoc;
}

export async function saveDoc(doc: MindmapDoc): Promise<void> {
  const res = await fetch('/api/mindmap', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(doc),
  });
  if (!res.ok) throw new Error(`saveDoc failed: ${res.status}`);
}
