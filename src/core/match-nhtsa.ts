import type { UserItem, RecallRecord, RecallMatch, Confidence } from './types.js';

function eqCI(a: string | undefined, b: string | undefined): boolean {
  if (a === undefined || b === undefined) return false;
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

export function matchNhtsa(item: UserItem, recalls: RecallRecord[]): RecallMatch[] {
  if (item.category === 'general') return [];

  const nhtsaRecalls = recalls.filter(r => r.source === 'nhtsa');
  const results: RecallMatch[] = [];

  for (const recall of nhtsaRecalls) {
    const makeMatch  = eqCI(item.make, recall.make);
    const modelMatch = eqCI(item.model, recall.vehicleModel);

    if (!makeMatch || !modelMatch) continue;

    let confidence: Confidence;

    if (recall.modelYear === undefined || recall.modelYear === '') {
      confidence = 'likely';
    } else {
      const yearMatch = eqCI(item.year !== undefined ? String(item.year) : undefined, recall.modelYear);
      if (!yearMatch) continue;
      confidence = 'confirmed';
    }

    results.push({
      item,
      recall,
      confidence,
      severity: recall.severity,
    });
  }

  return results;
}
