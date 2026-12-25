import type { UserItem, RecallRecord, RecallMatch, Confidence } from './types.js';
import { normalise, STOP_WORDS } from './normalise.js';
import { SNAPSHOT_TERMS } from './coverage.js';

function iou(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) return 0;
  let intersection = 0;
  for (const t of a) {
    if (b.has(t)) intersection++;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function isSignificant(token: string): boolean {
  return token.length >= 3 && !STOP_WORDS.has(token);
}

/** Notices say "Dressers" where people type "dresser", so both sides are compared in the singular. */
function singular(token: string): string {
  if (token.length <= 3 || /(ss|us|is)$/.test(token)) return token;
  // Both forms go to one spelling: hoodie and hoodies, knife and knives, shelf and shelves.
  if (/ies?$/.test(token)) return token.replace(/ies?$/, 'y');
  if (/(ves?|fe)$/.test(token)) return token.replace(/(ves?|fe)$/, 'f');
  if (/(x|ch|sh|ss)es$/.test(token)) return token.slice(0, -2);
  return token.endsWith('s') ? token.slice(0, -1) : token;
}

const tokenSet = (text: string): Set<string> => new Set(normalise(text).map(singular));

/** Words that describe who a product is for, not what it is. */
const AUDIENCE_TERMS = new Set(['baby', 'infant', 'toddler']);
const PRODUCT_PHRASES = SNAPSHOT_TERMS
  .filter(term => !AUDIENCE_TERMS.has(term))
  .map(term => [...tokenSet(term)]);

/**
 * What the item is, as sets of words that must all appear in a notice:
 * - its last significant word ("infant crib" -> crib), and the last one without digits;
 * - any product this page knows by name, wherever it stands ("infant crib Graco 3250" -> crib),
 *   so adding a brand or model number never hides a notice.
 * normalise() sorts tokens, so the order is taken from the raw name.
 */
function headPhrases(name: string): string[][] {
  const tokens = name
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter(isSignificant)
    .map(singular);
  const words = new Set(tokens);
  const last = [tokens.at(-1), tokens.filter(t => !/\d/.test(t)).at(-1)].filter((t): t is string => t !== undefined);
  return [...last.map(t => [t]), ...PRODUCT_PHRASES.filter(phrase => phrase.every(t => words.has(t)))];
}

interface RecallTokens {
  title: Set<string>;
  products: Set<string>[];
}

// A live check holds about 10,000 notices; each is split into words once.
const tokenCache = new WeakMap<RecallRecord, RecallTokens>();

function tokensOf(recall: RecallRecord): RecallTokens {
  let tokens = tokenCache.get(recall);
  if (tokens === undefined) {
    tokens = { title: tokenSet(recall.title), products: (recall.productNames ?? []).map(tokenSet) };
    tokenCache.set(recall, tokens);
  }
  return tokens;
}

/** How many words of the item's name the notice has: a "stroller fan" notice before a stroller bag's. */
export function sharedWords(itemName: string, recall: RecallRecord): number {
  const { title, products } = tokensOf(recall);
  return [...tokenSet(itemName)].filter(t => title.has(t) || products.some(words => words.has(t))).length;
}

export function matchCpsc(items: UserItem[], recalls: RecallRecord[]): RecallMatch[] {
  const cpscRecalls = recalls.filter(r => r.source === 'cpsc');
  const results: RecallMatch[] = [];

  for (const item of items) {
    if (item.category === 'vehicle' || item.category === 'car-seat') continue;

    const itemTokens = normalise(item.name);
    const itemSet = new Set(itemTokens);
    const itemSingular = tokenSet(item.name);
    const heads = headPhrases(item.name);

    for (const recall of cpscRecalls) {
      let confidence: Confidence | null = null;

      // 1. Exact model-number token match → confirmed
      if (recall.modelNumbers && recall.modelNumbers.length > 0) {
        const modelTokens = recall.modelNumbers.flatMap(m => normalise(m));
        for (const mt of modelTokens) {
          if (itemSet.has(mt)) {
            confidence = 'confirmed';
            break;
          }
        }
      }

      // 2. IoU ≥ 0.6 with any productName → likely
      if (confidence === null && tokensOf(recall).products.some(name => iou(itemSingular, name) >= 0.6)) {
        confidence = 'likely';
      }

      // 3. The item's head noun appears in the title or a productName → check.
      //    (Any shared token was too loose on real data: "infant" alone matched
      //    hundreds of unrelated infant products. Changed 2026-12-04.)
      if (confidence === null) {
        const { title, products } = tokensOf(recall);
        if (heads.some(head => [title, ...products].some(words => head.every(t => words.has(t))))) {
          confidence = 'check';
        }
      }

      if (confidence !== null) {
        results.push({
          item,
          recall,
          confidence,
          severity: recall.severity,
        });
      }
    }
  }

  return results;
}
