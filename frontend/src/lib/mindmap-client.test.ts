import { describe, it, expect, vi, afterEach } from 'vitest';
import { fetchDoc, saveDoc, exportDoc } from './mindmap-client';
import type { MindmapDoc } from '@/features/mindmap/model/types';

const doc: MindmapDoc = {
  version: 1,
  projectName: 't',
  rootId: 'root',
  nodes: { root: { id: 'root', text: 'r', parentId: null, childrenIds: [], status: 'todo' } },
};

afterEach(() => vi.restoreAllMocks());

describe('mindmap-client', () => {
  it('fetchDoc returns null on 404', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{}', { status: 404 })),
    );
    expect(await fetchDoc()).toBeNull();
  });
  it('fetchDoc returns doc on 200', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify(doc), { status: 200 })),
    );
    expect((await fetchDoc())?.rootId).toBe('root');
  });
  it('fetchDoc throws on 200 with a malformed shape instead of returning null', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({}), { status: 200 })),
    );
    await expect(fetchDoc()).rejects.toThrow();
  });
  it('saveDoc PUTs the document', async () => {
    const f = vi.fn(async () => new Response('{"ok":true}', { status: 200 }));
    vi.stubGlobal('fetch', f);
    await saveDoc(doc);
    expect(f).toHaveBeenCalledWith(
      '/api/mindmap',
      expect.objectContaining({
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
      }),
    );
    const [, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    const body = init.body as string;
    expect(JSON.parse(body)).toEqual(doc);
    expect(JSON.parse(body).rootId).toBe('root');
  });

  it('exportDoc POSTs the doc to /api/export and returns the written path', async () => {
    const f = vi.fn(
      async () => new Response(JSON.stringify({ path: '/tmp/requirements.md' }), { status: 200 }),
    );
    vi.stubGlobal('fetch', f);
    const res = await exportDoc(doc);
    expect(f).toHaveBeenCalledWith('/api/export', expect.objectContaining({ method: 'POST' }));
    expect(res.path).toBe('/tmp/requirements.md');
  });

  it('exportDoc throws when the server returns an error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ error: 'boom' }), { status: 500 })),
    );
    await expect(exportDoc(doc)).rejects.toThrow();
  });
});
