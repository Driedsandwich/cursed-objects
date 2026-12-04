import type { RemedyOption } from '../../../src/core/types';

export interface RemedyStep {
  id: string;
  text: string;
}

const STOP_USING_STEP: RemedyStep = {
  id: 'stop-using-it',
  text: 'Stop using it',
};

const OPTION_STEPS: Record<RemedyOption, string[]> = {
  Refund: [
    'Contact the manufacturer or retailer for a refund',
    'Return or dispose of the product as instructed',
  ],
  Repair: [
    'Schedule the free repair through the manufacturer',
    'Do not use the product until the repair is confirmed complete',
  ],
  Replace: [
    'Contact the manufacturer for a free replacement',
    'Return the original product as instructed',
  ],
  Dispose: [
    'Follow local disposal or recycling guidelines',
    'Confirm disposal with the manufacturer if required',
  ],
  'New Instructions': [
    'Read the new instructions in the official notice',
    'Follow the updated instructions before using it again',
  ],
};

const FALLBACK_STEPS: RemedyStep[] = [
  STOP_USING_STEP,
  { id: 'check-official-notice', text: 'Check the official notice for instructions' },
];

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function deriveRemedySteps(options: RemedyOption[]): RemedyStep[] {
  if (options.length === 0) return FALLBACK_STEPS;

  const seen = new Set<string>();
  const steps: RemedyStep[] = [];

  function addStep(text: string) {
    if (!seen.has(text)) {
      seen.add(text);
      steps.push({ id: slugify(text), text });
    }
  }

  // Always start with "Stop using it"
  addStep(STOP_USING_STEP.text);

  for (const option of options) {
    // Unknown options (e.g. a value a future API adds) must not crash the UI.
    const optionStepTexts = OPTION_STEPS[option] ?? [];
    for (const text of optionStepTexts) {
      addStep(text);
    }
  }

  // Nothing beyond "Stop using it" was derived: point to the official notice.
  if (steps.length === 1) return FALLBACK_STEPS;

  return steps;
}
