export type Confidence   = 'confirmed' | 'likely' | 'check';
export type Severity     = 'death' | 'fire-burn' | 'injury' | 'other';
export type RemedyOption = 'Refund' | 'Repair' | 'Replace' | 'Dispose' | 'New Instructions';

/** Every remedy option the CPSC Recall API is known to emit (measured on the 2026-12-03 snapshot). */
export const REMEDY_OPTIONS: readonly RemedyOption[] = ['Refund', 'Repair', 'Replace', 'Dispose', 'New Instructions'];

export interface UserItem {
  id:       string;
  name:     string;
  category: 'general' | 'vehicle' | 'car-seat';
  make?:    string;
  model?:   string;
  year?:    number;
  manufactureDate?: string;
}

export interface RecallRecord {
  id:                 string;
  source:             'cpsc' | 'nhtsa';
  title:              string;
  description:        string;
  severity:           Severity;
  remedyInstructions: string;
  remedyOptions:      RemedyOption[];
  url:                string;
  recallDate:         string;
  productNames?:      string[];
  modelNumbers?:      string[];
  make?:              string;
  vehicleModel?:      string;
  modelYear?:         string;
}

export interface RecallMatch {
  item:       UserItem;
  recall:     RecallRecord;
  confidence: Confidence;
  severity:   Severity;
}
