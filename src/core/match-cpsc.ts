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

export function matchCpsc(items: UserItem[], recalls: RecallRecord[]): RecallMatch[] {
  const cpscRecalls = recalls.filter(r => r.source === 'cpsc');
  const results: RecallMatch[] = [];

  for (const item of items) {
    if (item.category === 'vehicle' || item.category === 'car-seat') continue;

    const itemTokens = normalise(item.name);
    const itemSet = new Set(itemTokens);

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

      // 3. At least one significant shared token with title or productNames → check
      if (confidence === null) {
        const titleTokens = normalise(recall.title);
        const productTokenSets = (recall.productNames ?? []).map(n => new Set(normalise(n)));

        const hasSharedSignificant =
          titleTokens.some(t => isSignificant(t) && itemSet.has(t)) ||
          productTokenSets.some(ps =>
            [...ps].some(t => isSignificant(t) && itemSet.has(t)),
          );

        if (hasSharedSignificant) {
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
