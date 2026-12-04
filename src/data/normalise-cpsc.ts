import type { RecallRecord, RemedyOption } from '../core/types.js';
import { REMEDY_OPTIONS } from '../core/types.js';
import { classifySeverity } from '../core/severity.js';
import { NormalisationError } from './errors.js';

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, '');
}

function requireString(
  raw: Record<string, unknown>,
  field: string,
): string {
  const v = raw[field];
  if (typeof v !== 'string' || v === '') {
    throw new NormalisationError('cpsc', field, `Missing required field: ${field}`);
  }
  return v;
}

function requireStringOrNumber(
  raw: Record<string, unknown>,
  field: string,
): string {
  const v = raw[field];
  if (v === undefined || v === null || v === '') {
    throw new NormalisationError('cpsc', field, `Missing required field: ${field}`);
  }
  return String(v);
}

export function normaliseCpsc(raw: unknown): RecallRecord {
  if (typeof raw !== 'object' || raw === null) {
    throw new NormalisationError('cpsc', 'root', 'Input is not an object');
  }
  const r = raw as Record<string, unknown>;

  // Required fields
  const id    = requireStringOrNumber(r, 'RecallID');
  const title = requireString(r, 'Title');

  // RecallNumber required for URL fallback
  const recallNumber = r['RecallNumber'];
  if (recallNumber === undefined || recallNumber === null || String(recallNumber) === '') {
    throw new NormalisationError('cpsc', 'RecallNumber', 'Missing required field: RecallNumber');
  }

  const rawUrl = r['URL'];
  const url =
    typeof rawUrl === 'string' && rawUrl !== ''
      ? rawUrl
      : `https://www.cpsc.gov/Recalls/${String(recallNumber)}`;

  const rawDesc = r['Description'];
  const description = stripHtml(typeof rawDesc === 'string' ? rawDesc : '');

  const recallDate = typeof r['RecallDate'] === 'string' ? r['RecallDate'] : '';

  // Severity: Hazards[].Name, fall back to Injuries[].Name
  const hazards = Array.isArray(r['Hazards'])
    ? (r['Hazards'] as Array<Record<string, unknown>>)
    : [];
  const injuries = Array.isArray(r['Injuries'])
    ? (r['Injuries'] as Array<Record<string, unknown>>)
    : [];

  const hazardText = hazards.length > 0
    ? hazards.map(h => (typeof h['Name'] === 'string' ? h['Name'] : '')).join(' ')
    : injuries.map(h => (typeof h['Name'] === 'string' ? h['Name'] : '')).join(' ');

  const severity = classifySeverity(hazardText);

  // Remedies
  const remedies = Array.isArray(r['Remedies'])
    ? (r['Remedies'] as Array<Record<string, unknown>>)
    : [];
  const remedyInstructions = remedies
    .map(rem => (typeof rem['Name'] === 'string' ? rem['Name'] : ''))
    .join('\n');

  // RemedyOptions
  const remedyOptionsRaw = Array.isArray(r['RemedyOptions'])
    ? (r['RemedyOptions'] as Array<Record<string, unknown>>)
    : [];
  const remedyOptions: RemedyOption[] = remedyOptionsRaw
    .map(o => o['Option'])
    .filter((v): v is RemedyOption => typeof v === 'string' && (REMEDY_OPTIONS as readonly string[]).includes(v));

  // Products
  const products = Array.isArray(r['Products'])
    ? (r['Products'] as Array<Record<string, unknown>>)
    : [];
  const productNames = products
    .map(p => (typeof p['Name'] === 'string' ? p['Name'] : ''))
    .filter(n => n !== '');
  const modelNumbers = products
    .map(p => (typeof p['Model'] === 'string' ? p['Model'] : ''))
    .filter(m => m !== '');

  return {
    id,
    source: 'cpsc',
    title,
    description,
    severity,
    remedyInstructions,
    remedyOptions,
    url,
    recallDate,
    productNames,
    modelNumbers,
  };
}
