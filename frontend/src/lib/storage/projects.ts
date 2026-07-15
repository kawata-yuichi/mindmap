import type { MindmapDoc } from '@/features/mindmap/model/types';
import { MindmapDocSchema } from '@/features/mindmap/model/schema';
import { readJSON, writeJSON, removeKey } from './local-store';

export interface ProjectMeta {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

const INDEX_KEY = 'mindmap.projects';
const ACTIVE_KEY = 'mindmap.activeProjectId';
const docKey = (id: string) => `mindmap.project.${id}`;

export function listProjects(): ProjectMeta[] {
  return readJSON<ProjectMeta[]>(INDEX_KEY) ?? [];
}

function writeIndex(list: ProjectMeta[]): void {
  writeJSON(INDEX_KEY, list);
}

export function getActiveId(): string | null {
  return readJSON<string>(ACTIVE_KEY);
}

export function setActiveId(id: string): void {
  writeJSON(ACTIVE_KEY, id);
}

export function loadProjectDoc(id: string): MindmapDoc | null {
  const raw = readJSON<unknown>(docKey(id));
  if (raw === null) return null;
  const parsed = MindmapDocSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export function createProject(input: {
  id: string;
  name: string;
  doc: MindmapDoc;
  now: string;
}): ProjectMeta {
  const meta: ProjectMeta = {
    id: input.id,
    name: input.name,
    createdAt: input.now,
    updatedAt: input.now,
  };
  writeJSON(docKey(input.id), input.doc);
  writeIndex([...listProjects(), meta]);
  return meta;
}

export function saveProjectDoc(id: string, doc: MindmapDoc, now: string): void {
  const list = listProjects();
  if (!list.some((p) => p.id === id)) return;
  writeJSON(docKey(id), doc);
  writeIndex(list.map((p) => (p.id === id ? { ...p, updatedAt: now } : p)));
}

export function renameProject(id: string, name: string, now: string): void {
  writeIndex(listProjects().map((p) => (p.id === id ? { ...p, name, updatedAt: now } : p)));
}

export function deleteProject(id: string): void {
  removeKey(docKey(id));
  writeIndex(listProjects().filter((p) => p.id !== id));
}
