import type { RecallRecord } from '../core/types.js';
import { classifySeverity } from '../core/severity.js';
import { NormalisationError } from './errors.js';

function requireField(raw: Record<string, unknown>, field: string): string {
  const v = raw[field];
  if (typeof v !== 'string' || v.trim() === '') {
    throw new NormalisationError('nhtsa', field, `Missing required field: ${field}`);
  }
  return v;
}

/** Convert DD/MM/YYYY → YYYY-MM-DD */
function parseDateDMY(raw: string): string {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(raw.trim());
  if (!match) {
    throw new NormalisationError(
      'nhtsa',
      'ReportReceivedDate',
      `Unrecognised date format: "${raw}"`,
    );
  }
  const [, dd, mm, yyyy] = match;
  return `${yyyy}-${mm}-${dd}`;
}

export function normaliseNhtsa(raw: unknown): RecallRecord {
  if (typeof raw !== 'object' || raw === null) {
    throw new NormalisationError('nhtsa', 'root', 'Input is not an object');
  }
  const r = raw as Record<string, unknown>;

  const id         = requireField(r, 'NHTSACampaignNumber');
  const make       = requireField(r, 'Make');
  const vehicleModel = requireField(r, 'Model');
  const modelYear  = requireField(r, 'ModelYear');
  const title      = requireField(r, 'Component');

  const rawDate = r['ReportReceivedDate'];
  if (typeof rawDate !== 'string') {
    throw new NormalisationError('nhtsa', 'ReportReceivedDate', 'Missing ReportReceivedDate');
  }
  const recallDate = parseDateDMY(rawDate);

  const description        = typeof r['Summary']     === 'string' ? r['Summary']     : '';
  const consequence        = typeof r['Consequence'] === 'string' ? r['Consequence'] : '';
  const remedyInstructions = typeof r['Remedy']      === 'string' ? r['Remedy']      : '';

  const severity = classifySeverity(consequence);

  const url = `https://www.nhtsa.gov/vehicle/${encodeURIComponent(make)}/${encodeURIComponent(vehicleModel)}/${encodeURIComponent(modelYear)}/recalls`;

  return {
    id,
    source: 'nhtsa',
    title,
    description,
    severity,
    remedyInstructions,
    remedyOptions: [],
    url,
    recallDate,
    make,
    vehicleModel,
    modelYear,
  };
}

export function normaliseNhtsaEnvelope(envelope: unknown): RecallRecord[] {
  if (typeof envelope !== 'object' || envelope === null) {
    throw new NormalisationError('nhtsa', 'envelope', 'Input is not an object');
  }
  const env = envelope as Record<string, unknown>;
  const results = env['results'];
  if (!Array.isArray(results) || results.length === 0) {
    return [];
  }
  return results.map((item) => normaliseNhtsa(item));
}
