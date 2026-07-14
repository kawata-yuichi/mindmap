import type { MindmapDoc } from '@/features/mindmap/model/types';
import { MindmapDocSchema } from '@/features/mindmap/model/schema';

export async function fetchDoc(): Promise<MindmapDoc | null> {
  const res = await fetch('/api/mindmap');
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`fetchDoc failed: ${res.status}`);
  const json: unknown = await res.json();
  const parsed = MindmapDocSchema.safeParse(json);
  if (!parsed.success) {
    throw new Error(`fetchDoc: invalid mindmap.json shape: ${parsed.error.message}`);
  }
  return parsed.data;
}

export async function saveDoc(doc: MindmapDoc): Promise<void> {
  const res = await fetch('/api/mindmap', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(doc),
  });
  if (!res.ok) throw new Error(`saveDoc failed: ${res.status}`);
}

export async function exportDoc(doc: MindmapDoc): Promise<{ path: string }> {
  const res = await fetch('/api/export', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(doc),
  });
  if (!res.ok) throw new Error(`exportDoc failed: ${res.status}`);
  return (await res.json()) as { path: string };
}
