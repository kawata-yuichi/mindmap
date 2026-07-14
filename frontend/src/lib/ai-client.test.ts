import { describe, it, expect, vi, afterEach } from 'vitest';
import { runAi } from './ai-client';
import type { MindmapDoc } from '@/features/mindmap/model/types';

const doc: MindmapDoc = {
  version: 1,
  projectName: 't',
  rootId: 'root',
  nodes: { root: { id: 'root', text: 'r', parentId: null, childrenIds: [], status: 'todo' } },
};

afterEach(() => vi.restoreAllMocks());

describe('runAi', () => {
  it('POSTs to /api/ai and returns the parsed result', async () => {
    const f = vi.fn(
      async () => new Response(JSON.stringify({ suggestions: [{ text: 'a' }] }), { status: 200 }),
    );
    vi.stubGlobal('fetch', f);
    const r = await runAi({ op: 'suggest', doc, targetId: 'root' });
    expect(f).toHaveBeenCalledWith('/api/ai', expect.objectContaining({ method: 'POST' }));
    expect(r).toEqual({ suggestions: [{ text: 'a' }] });
  });
  it('throws on 500 with the server error message', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ error: 'boom' }), { status: 500 })),
    );
    await expect(runAi({ op: 'gaps', doc })).rejects.toThrow('boom');
  });
});
