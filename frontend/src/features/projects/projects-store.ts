import { create } from 'zustand';
import type { ProjectMeta } from '@/lib/storage/projects';
import {
  listProjects,
  getActiveId,
  setActiveId,
  createProject,
  renameProject,
  deleteProject,
} from '@/lib/storage/projects';
import { loadSeed } from '@/features/seed/load-seed';
import { getTemplateNodes, DEFAULT_TEMPLATE_ID, BLANK_TEMPLATE_ID } from '@/lib/storage/templates';
import { newId } from '@/lib/id';

interface ProjectsState {
  projects: ProjectMeta[];
  activeId: string | null;
  refresh: () => void;
  create: (name: string, templateId?: string) => string;
  select: (id: string) => void;
  rename: (id: string, name: string) => void;
  remove: (id: string) => void;
}

// 新規プロジェクトの doc は指定テンプレ（省略時は既定・BLANK は空）から生成する。
function makeProject(name: string, templateId: string = DEFAULT_TEMPLATE_ID): string {
  const id = newId();
  const now = new Date().toISOString();
  const nodes =
    templateId === BLANK_TEMPLATE_ID
      ? []
      : (getTemplateNodes(templateId) ?? getTemplateNodes(DEFAULT_TEMPLATE_ID) ?? []);
  const doc = loadSeed(name, newId, nodes);
  createProject({ id, name, doc, now });
  setActiveId(id);
  return id;
}

export const useProjectsStore = create<ProjectsState>((set) => ({
  projects: [],
  activeId: null,

  refresh: () => set({ projects: listProjects(), activeId: getActiveId() }),

  create: (name, templateId) => {
    const id = makeProject(name, templateId);
    set({ projects: listProjects(), activeId: id });
    return id;
  },

  select: (id) => {
    setActiveId(id);
    set({ activeId: id });
  },

  rename: (id, name) => {
    renameProject(id, name, new Date().toISOString());
    set({ projects: listProjects() });
  },

  remove: (id) => {
    deleteProject(id);
    let list = listProjects();
    let activeId = getActiveId();
    if (list.length === 0) {
      // 空にしない：新規を1件作る
      makeProject('新規プロジェクト');
      list = listProjects();
      activeId = getActiveId();
    } else if (activeId === id || activeId === null) {
      activeId = list[0].id;
      setActiveId(activeId);
    }
    set({ projects: list, activeId });
  },
}));
