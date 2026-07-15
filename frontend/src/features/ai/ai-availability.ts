import { type AiSettings, isActiveConfigured } from '@/lib/storage/ai-settings';

export function computeAiEnabled(
  settings: AiSettings,
  caps: { claudeAvailable: boolean },
): { enabled: boolean; reason: string } {
  if (isActiveConfigured(settings)) return { enabled: true, reason: '' };
  if (caps.claudeAvailable) return { enabled: true, reason: '' };
  return {
    enabled: false,
    reason: '設定で API キーを登録するか、ローカルで Claude Code を起動してください',
  };
}
