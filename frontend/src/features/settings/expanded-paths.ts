// 位置パス（"0", "1.2"）ベースの展開集合を、行削除後のインデックスずれに合わせて補正する。
export function remapExpandedAfterRemove(expanded: Set<string>, removed: string): Set<string> {
  const segs = removed.split('.');
  const depth = segs.length - 1;
  const parent = segs.slice(0, depth).join('.');
  const idx = Number(segs[depth]);
  const out = new Set<string>();
  for (const p of expanded) {
    if (p === removed || p.startsWith(`${removed}.`)) continue; // 削除された部分木
    const psegs = p.split('.');
    const sameParent = psegs.length > depth && psegs.slice(0, depth).join('.') === parent;
    const j = Number(psegs[depth]);
    if (sameParent && j > idx) {
      psegs[depth] = String(j - 1); // 後続兄弟を1つ詰める
      out.add(psegs.join('.'));
    } else {
      out.add(p);
    }
  }
  return out;
}
