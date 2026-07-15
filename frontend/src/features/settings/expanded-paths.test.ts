import { describe, it, expect } from 'vitest';
import { remapExpandedAfterRemove } from './expanded-paths';

describe('remapExpandedAfterRemove', () => {
  it('削除パス自身と子孫パスは集合から除かれる', () => {
    const expanded = new Set(['1', '1.0', '1.0.2']);
    expect(remapExpandedAfterRemove(expanded, '1')).toEqual(new Set());
  });

  it('同じ親を持つ後続兄弟（とその子孫）のインデックスが1つ詰まる', () => {
    const expanded = new Set(['2', '2.1']);
    expect(remapExpandedAfterRemove(expanded, '0')).toEqual(new Set(['1', '1.1']));
  });

  it('削除パスと無関係な枝（親が異なる）はそのまま残る', () => {
    const expanded = new Set(['2']);
    expect(remapExpandedAfterRemove(expanded, '1.0')).toEqual(new Set(['2']));
  });

  it('ネスト階層での削除でも該当階層のインデックスだけが詰まる', () => {
    const expanded = new Set(['1.2', '1.2.0', '1.3']);
    expect(remapExpandedAfterRemove(expanded, '1.1')).toEqual(new Set(['1.1', '1.1.0', '1.2']));
  });

  it('削除位置より小さいインデックスの兄弟は不変', () => {
    const expanded = new Set(['0']);
    expect(remapExpandedAfterRemove(expanded, '2')).toEqual(new Set(['0']));
  });

  it('先行兄弟は不変のまま、後続兄弟の子孫だけが詰まる（複合ケース）', () => {
    const expanded = new Set(['0', '3.2']);
    expect(remapExpandedAfterRemove(expanded, '1')).toEqual(new Set(['0', '2.2']));
  });
});
