import type { SeedNode } from '@/features/seed/load-seed';
import { DEFAULT_TEMPLATE } from '@/features/seed/load-seed';
import { readJSON, writeJSON, removeKey } from './local-store';

export interface TemplateEntry {
  id: string;
  name: string;
  nodes: SeedNode[];
  updatedAt: string;
}

const KEY = 'mindmap.templates';
const LEGACY_KEY = 'mindmap.template';
export const DEFAULT_TEMPLATE_ID = 'default';
export const DEFAULT_TEMPLATE_NAME = '既定（要件定義）';
// 「空（ルートのみ）」の擬似テンプレID。ストレージには存在せず、新規作成UIだけが使う。
export const BLANK_TEMPLATE_ID = 'blank';

function save(list: TemplateEntry[]): void {
  writeJSON(KEY, list);
}

function defaultEntry(nodes: SeedNode[], now: string): TemplateEntry {
  return { id: DEFAULT_TEMPLATE_ID, name: DEFAULT_TEMPLATE_NAME, nodes, updatedAt: now };
}

// 初回アクセス時、旧単一テンプレ（mindmap.template）があれば既定テンプレの内容として移行する。
function migrate(now: string): TemplateEntry[] {
  const legacy = readJSON<SeedNode[]>(LEGACY_KEY);
  const nodes = Array.isArray(legacy) ? legacy : structuredClone(DEFAULT_TEMPLATE);
  const list = [defaultEntry(nodes, now)];
  save(list);
  removeKey(LEGACY_KEY);
  return list;
}

export function listTemplates(now: string = new Date().toISOString()): TemplateEntry[] {
  const stored = readJSON<TemplateEntry[]>(KEY);
  if (!Array.isArray(stored)) return migrate(now);
  const def = stored.find((t) => t?.id === DEFAULT_TEMPLATE_ID);
  const rest = stored.filter((t) => t?.id !== DEFAULT_TEMPLATE_ID);
  if (!def) {
    const list = [defaultEntry(structuredClone(DEFAULT_TEMPLATE), now), ...rest];
    save(list);
    return list;
  }
  return [def, ...rest];
}

export function getTemplateNodes(id: string): SeedNode[] | null {
  return listTemplates().find((t) => t.id === id)?.nodes ?? null;
}

export function createTemplate(input: {
  id: string;
  name: string;
  nodes: SeedNode[];
  now: string;
}): TemplateEntry {
  const entry: TemplateEntry = {
    id: input.id,
    name: input.name,
    nodes: structuredClone(input.nodes),
    updatedAt: input.now,
  };
  save([...listTemplates(input.now).filter((t) => t.id !== input.id), entry]);
  return entry;
}

export function renameTemplate(id: string, name: string, now: string): void {
  if (id === DEFAULT_TEMPLATE_ID) return; // 既定はリネーム不可
  save(listTemplates(now).map((t) => (t.id === id ? { ...t, name, updatedAt: now } : t)));
}

export function removeTemplate(id: string): void {
  if (id === DEFAULT_TEMPLATE_ID) return; // 既定は削除不可
  save(listTemplates().filter((t) => t.id !== id));
}

export function updateTemplateNodes(id: string, nodes: SeedNode[], now: string): void {
  save(
    listTemplates(now).map((t) =>
      t.id === id ? { ...t, nodes: structuredClone(nodes), updatedAt: now } : t,
    ),
  );
}

export function resetDefaultTemplate(now: string): void {
  updateTemplateNodes(DEFAULT_TEMPLATE_ID, structuredClone(DEFAULT_TEMPLATE), now);
}
