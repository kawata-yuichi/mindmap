import { describe, it, expect } from 'vitest';
import type { MindmapDoc } from '@/features/mindmap/model/types';
import { serializeToMarkdown } from './serialize';

function doc(): MindmapDoc {
  return {
    version: 1,
    projectName: 'daily-reports',
    rootId: 'root',
    nodes: {
      root: {
        id: 'root',
        text: 'daily-reports',
        parentId: null,
        childrenIds: ['scope', 'nfr', 'x'],
        status: 'todo',
      },
      scope: {
        id: 'scope',
        text: 'スコープ',
        parentId: 'root',
        childrenIds: ['inc', 'exc'],
        status: 'todo',
      },
      inc: {
        id: 'inc',
        text: '含む',
        parentId: 'scope',
        childrenIds: [],
        status: 'decided',
        note: '日報の作成・閲覧',
      },
      exc: { id: 'exc', text: '含まない', parentId: 'scope', childrenIds: [], status: 'todo' },
      nfr: {
        id: 'nfr',
        text: '非機能要件',
        parentId: 'root',
        childrenIds: ['perf'],
        status: 'todo',
      },
      perf: { id: 'perf', text: '性能', parentId: 'nfr', childrenIds: [], status: 'todo' },
      x: { id: 'x', text: 'マルチテナント', parentId: 'root', childrenIds: [], status: 'na' },
    },
  };
}

describe('serializeToMarkdown', () => {
  it('starts with a title line built from projectName', () => {
    expect(serializeToMarkdown(doc()).split('\n')[0]).toBe('# 要件定義: daily-reports');
  });

  it('renders top categories as h2', () => {
    const md = serializeToMarkdown(doc());
    expect(md).toContain('## スコープ');
    expect(md).toContain('## 非機能要件');
  });

  it('renders leaf nodes as bullets, with note after a colon when present', () => {
    const md = serializeToMarkdown(doc());
    expect(md).toContain('- 含む: 日報の作成・閲覧');
    expect(md).toContain('- 含まない');
    expect(md).toContain('- 性能');
  });

  it('marks na nodes with (対象外)', () => {
    expect(serializeToMarkdown(doc())).toContain('- マルチテナント (対象外)');
  });

  it('emits nodes in tree (preorder) order', () => {
    const md = serializeToMarkdown(doc());
    expect(md.indexOf('## スコープ')).toBeLessThan(md.indexOf('## 非機能要件'));
    expect(md.indexOf('- 含む')).toBeLessThan(md.indexOf('- 含まない'));
  });
});
