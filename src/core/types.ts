export type Confidence   = 'confirmed' | 'likely' | 'check';
export type Severity     = 'death' | 'fire-burn' | 'injury' | 'other';
export type RemedyOption = 'Refund' | 'Repair' | 'Replace' | 'Dispose';

export interface UserItem {
  id:       string;
  name:     string;
  category: 'general' | 'vehicle' | 'car-seat';
  make?:    string;
  model?:   string;
  year?:    number;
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
