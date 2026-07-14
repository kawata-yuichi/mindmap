import { describe, it, expect } from 'vitest';
import type { MindmapDoc } from '@/features/mindmap/model/types';
import {
  SuggestSchema,
  GapsSchema,
  RewriteSchema,
  buildSuggestPrompt,
  buildGapsPrompt,
  buildRewritePrompt,
  outlineWithIds,
} from './ops';

function doc(): MindmapDoc {
  return {
    version: 1,
    projectName: 'proj',
    rootId: 'root',
    nodes: {
      root: { id: 'root', text: 'proj', parentId: null, childrenIds: ['nfr'], status: 'todo' },
      nfr: {
        id: 'nfr',
        text: '非機能要件',
        parentId: 'root',
        childrenIds: ['perf'],
        status: 'todo',
      },
      perf: { id: 'perf', text: '性能', parentId: 'nfr', childrenIds: [], status: 'todo' },
    },
  };
}

describe('ops schemas', () => {
  it('SuggestSchema accepts a valid payload and rejects a bad one', () => {
    expect(SuggestSchema.safeParse({ suggestions: [{ text: '可用性' }] }).success).toBe(true);
    expect(SuggestSchema.safeParse({ suggestions: [{ text: 1 }] }).success).toBe(false);
  });
  it('GapsSchema requires parentId and text', () => {
    expect(GapsSchema.safeParse({ missing: [{ parentId: 'nfr', text: '拡張性' }] }).success).toBe(
      true,
    );
    expect(GapsSchema.safeParse({ missing: [{ text: 'x' }] }).success).toBe(false);
  });
  it('RewriteSchema accepts text with optional note', () => {
    expect(RewriteSchema.safeParse({ text: 'a', note: 'b' }).success).toBe(true);
    expect(RewriteSchema.safeParse({}).success).toBe(false);
  });
});

describe('prompt builders', () => {
  it('outlineWithIds lists every node with its id in preorder', () => {
    const o = outlineWithIds(doc());
    expect(o).toContain('[nfr] 非機能要件');
    expect(o).toContain('[perf] 性能');
    expect(o.indexOf('[nfr]')).toBeLessThan(o.indexOf('[perf]'));
  });
  it('buildSuggestPrompt includes the target path and asks for JSON only', () => {
    const p = buildSuggestPrompt(doc(), 'nfr');
    expect(p).toContain('非機能要件');
    expect(p).toContain('性能');
    expect(p).toMatch(/JSON/);
  });
  it('buildGapsPrompt includes the outline with ids', () => {
    expect(buildGapsPrompt(doc())).toContain('[nfr] 非機能要件');
  });
  it('buildRewritePrompt includes the node text and the instruction', () => {
    const p = buildRewritePrompt(doc(), 'perf', 'もっと具体的に');
    expect(p).toContain('性能');
    expect(p).toContain('もっと具体的に');
  });
});
