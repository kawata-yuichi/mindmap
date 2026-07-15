import type { SeedNode } from '@/features/seed/load-seed';
import { DEFAULT_TEMPLATE } from '@/features/seed/load-seed';
import { readJSON, writeJSON, removeKey } from './local-store';

const KEY = 'mindmap.template';

export function getTemplate(): SeedNode[] {
  return readJSON<SeedNode[]>(KEY) ?? structuredClone(DEFAULT_TEMPLATE);
}

export function setTemplate(t: SeedNode[]): void {
  writeJSON(KEY, t);
}

export function resetTemplate(): void {
  removeKey(KEY);
}
