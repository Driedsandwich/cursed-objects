import type { UserItem, RecallRecord, RecallMatch, Confidence } from './types.js';
import { normalise, STOP_WORDS } from './normalise.js';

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

/**
 * The item's head noun: its last significant token in the order the user typed it
 * ("infant crib" -> "crib", "portable space heater" -> "heater").
 * normalise() sorts tokens, so the order is taken from the raw name.
 */
function headNoun(name: string): string | undefined {
  const tokens = name
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter(isSignificant);
  return tokens[tokens.length - 1];
}

export function matchCpsc(items: UserItem[], recalls: RecallRecord[]): RecallMatch[] {
  const cpscRecalls = recalls.filter(r => r.source === 'cpsc');
  const results: RecallMatch[] = [];

  for (const item of items) {
    if (item.category === 'vehicle' || item.category === 'car-seat') continue;

    const itemTokens = normalise(item.name);
    const itemSet = new Set(itemTokens);
    const head = headNoun(item.name);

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
      if (confidence === null && recall.productNames && recall.productNames.length > 0) {
        for (const name of recall.productNames) {
          const nameSet = new Set(normalise(name));
          if (iou(itemSet, nameSet) >= 0.6) {
            confidence = 'likely';
            break;
          }
        }
      }

      // 3. The item's head noun appears in the title or a productName → check.
      //    (Any shared token was too loose on real data: "infant" alone matched
      //    hundreds of unrelated infant products. Changed 2026-12-04.)
      if (confidence === null && head !== undefined) {
        const titleTokens = new Set(normalise(recall.title));
        const productTokenSets = (recall.productNames ?? []).map(n => new Set(normalise(n)));

        const sharesHeadNoun =
          titleTokens.has(head) || productTokenSets.some(ps => ps.has(head));

        if (sharesHeadNoun) {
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
