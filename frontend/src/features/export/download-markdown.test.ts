import { describe, it, expect, vi, afterEach } from 'vitest';
import { downloadRequirements } from './download-markdown';
import type { MindmapDoc } from '@/features/mindmap/model/types';

function doc(): MindmapDoc {
  return {
    version: 1,
    projectName: 'demo',
    rootId: 'root',
    nodes: {
      root: { id: 'root', text: 'demo', parentId: null, childrenIds: ['a'], status: 'todo' },
      a: { id: 'a', text: '機能要件', parentId: 'root', childrenIds: [], status: 'todo' },
    },
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('downloadRequirements', () => {
  it('serializes to markdown and triggers a requirements.md download via a Blob', async () => {
    const blobs: Blob[] = [];
    const createObjectURL = vi.fn((b: Blob) => {
      blobs.push(b);
      return 'blob:mock';
    });
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL });

    let downloadAttr = '';
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloadAttr = this.download;
    });

    const name = downloadRequirements(doc());

    expect(name).toBe('requirements.md');
    expect(downloadAttr).toBe('requirements.md');
    expect(createObjectURL).toHaveBeenCalledOnce();
    expect(clickSpy).toHaveBeenCalledOnce();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock');
    expect(await blobs[0].text()).toContain('# 要件定義: demo');
  });

  it('revokes the object URL even if the click throws', () => {
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', { createObjectURL: () => 'blob:mock', revokeObjectURL });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {
      throw new Error('click failed');
    });

    expect(() => downloadRequirements(doc())).toThrow('click failed');
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock');
  });
});
