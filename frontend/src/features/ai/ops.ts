import { z } from 'zod';
import type { MindmapDoc, MindNode } from '@/features/mindmap/model/types';

export const SuggestSchema = z.object({
  suggestions: z.array(z.object({ text: z.string().min(1), note: z.string().optional() })).max(8),
});
export const GapsSchema = z.object({
  missing: z.array(z.object({ parentId: z.string().min(1), text: z.string().min(1) })).max(12),
});
export const RewriteSchema = z.object({ text: z.string().min(1), note: z.string().optional() });

function ancestorsPath(doc: MindmapDoc, id: string): string {
  const names: string[] = [];
  let cur: MindNode | undefined = doc.nodes[id];
  while (cur) {
    names.unshift(cur.text);
    cur = cur.parentId ? doc.nodes[cur.parentId] : undefined;
  }
  return names.join(' > ');
}

export function outlineWithIds(doc: MindmapDoc): string {
  const lines: string[] = [];
  const walk = (id: string, depth: number) => {
    const n = doc.nodes[id];
    if (!n) return;
    lines.push(`${'  '.repeat(depth)}- [${id}] ${n.text}`);
    n.childrenIds.forEach((c) => walk(c, depth + 1));
  };
  doc.nodes[doc.rootId].childrenIds.forEach((c) => walk(c, 0));
  return lines.join('\n');
}

const JSON_ONLY = '出力は指定の JSON のみ。前後に文章・コードフェンス・説明を付けないこと。';

export function buildSuggestPrompt(doc: MindmapDoc, targetId: string): string {
  const node = doc.nodes[targetId];
  const kids = node.childrenIds.map((c) => doc.nodes[c]?.text).filter(Boolean);
  return [
    'あなたは新規プロジェクトの要件定義を支援するアシスタントです。',
    'マインドマップの対象ノードの配下で「次に決めるべき項目」を提案します。',
    `対象ノードのパス: ${ancestorsPath(doc, targetId)}`,
    kids.length ? `既存の子項目: ${kids.join(' / ')}` : '（子項目はまだありません）',
    '既存と重複しない、要件定義で確認すべき具体的な子項目を3〜6個提案してください。',
    JSON_ONLY,
    '形式: {"suggestions":[{"text":"項目名","note":"任意の補足"}]}',
  ].join('\n');
}

export function buildGapsPrompt(doc: MindmapDoc): string {
  return [
    'あなたは新規プロジェクトの要件定義レビュアーです。',
    '以下は現在のマインドマップ（各行 [id] 見出し）です:',
    outlineWithIds(doc),
    '',
    '要件定義として確認漏れになりがちなトピックを洗い出し、追加すべき親ノードの id とともに返してください。',
    'parentId は上の一覧に存在する id から選ぶこと。既にある項目は除外。',
    JSON_ONLY,
    '形式: {"missing":[{"parentId":"上の一覧のid","text":"不足トピック"}]}',
  ].join('\n');
}

export function buildRewritePrompt(doc: MindmapDoc, targetId: string, instruction: string): string {
  const node = doc.nodes[targetId];
  return [
    'あなたは要件定義の記述を整えるアシスタントです。',
    `対象ノードの見出し: ${node.text}`,
    node.note ? `対象ノードの補足: ${node.note}` : '（補足なし）',
    `指示: ${instruction}`,
    '指示に従って見出し（text）を書き換え、必要なら補足（note）を付けてください。',
    JSON_ONLY,
    '形式: {"text":"新しい見出し","note":"任意の補足"}',
  ].join('\n');
}
