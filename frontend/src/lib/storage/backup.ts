import type { MindmapDoc } from '@/features/mindmap/model/types';
import { MindmapDocSchema } from '@/features/mindmap/model/schema';
import type { ProjectMeta } from './projects';
import {
  listProjects,
  loadProjectDoc,
  createProject,
  deleteProject,
  setActiveId,
} from './projects';
import type { SeedNode } from '@/features/seed/load-seed';
import type { TemplateEntry } from './templates';
import {
  listTemplates,
  createTemplate,
  removeTemplate,
  updateTemplateNodes,
  DEFAULT_TEMPLATE_ID,
} from './templates';

export interface Backup {
  version: 1;
  projects: { meta: ProjectMeta; doc: MindmapDoc }[];
  templates?: TemplateEntry[];
  /** 旧形式（単一テンプレ）。import 互換のためだけに残す。export では出力しない。 */
  template?: SeedNode[];
}

export function exportAll(): Backup {
  const projects: { meta: ProjectMeta; doc: MindmapDoc }[] = [];
  for (const meta of listProjects()) {
    const doc = loadProjectDoc(meta.id);
    if (doc) projects.push({ meta, doc });
  }
  return { version: 1, projects, templates: listTemplates() };
}

export function importAll(data: unknown, now: string): { imported: number } {
  const d = data as Partial<Backup>;
  if (!d || d.version !== 1 || !Array.isArray(d.projects)) {
    throw new Error('バックアップ形式が不正です');
  }
  let imported = 0;
  let firstId: string | null = null;
  for (const entry of d.projects) {
    const parsed = MindmapDocSchema.safeParse(entry?.doc);
    const id = entry?.meta?.id;
    const name = entry?.meta?.name;
    if (!parsed.success || typeof id !== 'string' || typeof name !== 'string') continue;
    deleteProject(id); // idempotent: removes any existing index entry + doc for this id
    createProject({ id, name, doc: parsed.data, now });
    if (!firstId) firstId = id;
    imported += 1;
  }
  if (imported === 0) throw new Error('取り込めるプロジェクトがありませんでした');
  if (Array.isArray(d.templates)) {
    for (const t of d.templates) {
      if (!t || typeof t.id !== 'string' || typeof t.name !== 'string' || !Array.isArray(t.nodes))
        continue;
      if (t.id === DEFAULT_TEMPLATE_ID) {
        updateTemplateNodes(DEFAULT_TEMPLATE_ID, t.nodes, now);
      } else {
        removeTemplate(t.id); // upsert: 同idの既存を消してから作る
        createTemplate({ id: t.id, name: t.name, nodes: t.nodes, now });
      }
    }
  } else if (Array.isArray(d.template)) {
    updateTemplateNodes(DEFAULT_TEMPLATE_ID, d.template, now); // 旧形式互換
  }
  if (firstId) setActiveId(firstId);
  return { imported };
}
