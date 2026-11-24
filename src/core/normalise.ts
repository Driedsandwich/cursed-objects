export const STOP_WORDS: ReadonlySet<string> = new Set([
  'a', 'an', 'the', 'and', 'or', 'of', 'for', 'with', 'by',
  'in', 'on', 'to', 'from', 'is', 'are', 'was', 'were',
]);

/**
 * Normalise a text string into a sorted, deduped array of lowercase tokens
 * with punctuation stripped and stop words removed.
 */
export function normalise(text: string): string[] {
  const lower = text.toLowerCase();
  const noPunct = lower.replace(/[^a-z0-9 ]/g, ' ');
  const tokens = noPunct.split(/\s+/).filter(t => t.length > 0);
  const filtered = tokens.filter(t => !STOP_WORDS.has(t));
  const unique = [...new Set(filtered)];
  unique.sort();
  return unique;
}
