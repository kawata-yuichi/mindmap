export type AiOp = 'suggest' | 'gaps' | 'rewrite';

export interface SuggestResult {
  suggestions: { text: string; note?: string }[];
}
export interface GapsResult {
  missing: { parentId: string; text: string }[];
}
export interface RewriteResult {
  text: string;
  note?: string;
}
