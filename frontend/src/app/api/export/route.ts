import { NextResponse } from 'next/server';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { serializeToMarkdown } from '@/features/export/serialize';
import type { MindmapDoc } from '@/features/mindmap/model/types';

function exportDir(): string {
  return process.env.MINDMAP_EXPORT_DIR ?? path.join(process.cwd(), '..');
}

export async function POST(req: Request) {
  try {
    const doc = (await req.json()) as MindmapDoc;
    const md = serializeToMarkdown(doc);
    const dir = exportDir();
    await fs.mkdir(dir, { recursive: true });
    const filePath = path.join(dir, 'requirements.md');
    await fs.writeFile(filePath, md, 'utf-8');
    return NextResponse.json({ path: filePath });
  } catch (e) {
    const message = e instanceof Error ? e.message : 'unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
