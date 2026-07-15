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
import { getTemplate, setTemplate } from './template';

export interface Backup {
  version: 1;
  projects: { meta: ProjectMeta; doc: MindmapDoc }[];
  template: SeedNode[];
}

export function exportAll(): Backup {
  const projects: { meta: ProjectMeta; doc: MindmapDoc }[] = [];
  for (const meta of listProjects()) {
    const doc = loadProjectDoc(meta.id);
    if (doc) projects.push({ meta, doc });
  }
  return { version: 1, projects, template: getTemplate() };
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
  if (Array.isArray(d.template)) setTemplate(d.template);
  if (firstId) setActiveId(firstId);
  return { imported };
}
