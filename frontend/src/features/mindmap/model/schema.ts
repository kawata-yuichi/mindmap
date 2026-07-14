import { z } from 'zod';

export const MindNodeSchema = z.object({
  id: z.string(),
  text: z.string(),
  note: z.string().optional(),
  childrenIds: z.array(z.string()),
  parentId: z.string().nullable(),
  status: z.enum(['todo', 'decided', 'na']),
  collapsed: z.boolean().optional(),
  origin: z.enum(['user', 'ai']).optional(),
});

export const MindmapDocSchema = z.object({
  version: z.number(),
  projectName: z.string(),
  rootId: z.string(),
  nodes: z.record(z.string(), MindNodeSchema),
});
