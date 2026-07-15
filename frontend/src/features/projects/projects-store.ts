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
import { getTemplate } from '@/lib/storage/template';
import { newId } from '@/lib/id';

interface ProjectsState {
  projects: ProjectMeta[];
  activeId: string | null;
  refresh: () => void;
  create: (name: string) => string;
  select: (id: string) => void;
  rename: (id: string, name: string) => void;
  remove: (id: string) => void;
}

// 新規プロジェクトの doc は「現行テンプレ」から生成する。
function makeProject(name: string): string {
  const id = newId();
  const now = new Date().toISOString();
  const doc = loadSeed(name, newId, getTemplate());
  createProject({ id, name, doc, now });
  setActiveId(id);
  return id;
}

export const useProjectsStore = create<ProjectsState>((set) => ({
  projects: [],
  activeId: null,

  refresh: () => set({ projects: listProjects(), activeId: getActiveId() }),

  create: (name) => {
    const id = makeProject(name);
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
