export type WritingContext = { kind: 'journal' } | { kind: 'habit'; habitName: string; habitType: 'build' | 'limit' | 'measure' };

/** Construct the entire wire payload explicitly: never spread a habit or mood entry. */
export function writingRequest(context: WritingContext): WritingContext | null {
  if (context.kind === 'journal') return { kind: 'journal' };
  const name = context.habitName.trim();
  if (!name || name.length > 120) return null;
  return { kind: 'habit', habitName: name, habitType: context.habitType };
}
export function promptPlaceholder(value: string, focused: boolean, prompts: string[], index: number, emptyLabel: string): string {
  if (focused || value.length) return '';
  return prompts.length ? prompts[((index % prompts.length) + prompts.length) % prompts.length] : emptyLabel;
}
export function readPromptBatch(value: unknown): string[] {
  const v = value as { source?: unknown; prompts?: unknown };
  if (!v || v.source !== 'ai' || !Array.isArray(v.prompts) || v.prompts.length < 6 || v.prompts.length > 8
    || v.prompts.some(p => typeof p !== 'string' || p.length < 15 || p.length > 180))
    throw new Error('AI prompts are unavailable.');
  return [...new Set(v.prompts as string[])];
}
