import type { MindmapDoc } from '@/features/mindmap/model/types';
import { serializeToMarkdown } from './serialize';

const FILENAME = 'requirements.md';

// requirements.md をブラウザでダウンロードする（サーバのファイル書き込みに依存しない）。
// Vercel などファイルシステムが読み取り専用の環境でも動く。返り値は表示用のファイル名。
export function downloadRequirements(doc: MindmapDoc): string {
  const md = serializeToMarkdown(doc);
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = FILENAME;
    a.click();
  } finally {
    URL.revokeObjectURL(url);
  }
  return FILENAME;
}
