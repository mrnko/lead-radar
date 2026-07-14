import type { Lead, SavedLead } from './schemas';

const columns: (keyof Lead)[] = [
  'id',
  'searchJobId',
  'source',
  'sourceReference',
  'name',
  'category',
  'rating',
  'reviewCount',
  'address',
  'phone',
  'website',
  'mapsUrl',
  'latitude',
  'longitude',
  'businessStatus',
  'hasWebsite',
  'hasPhone',
  'matchedFilters',
  'duplicateKey',
  'collectedAt',
];

function protectFormula(value: string): string {
  return /^[=+\-@\t\r]/u.test(value) ? `'${value}` : value;
}

function escapeCell(value: unknown): string {
  const raw = Array.isArray(value)
    ? value.join('|')
    : value === null || value === undefined
      ? ''
      : String(value);
  const protectedValue = protectFormula(raw);
  return /[",\r\n]/u.test(protectedValue)
    ? `"${protectedValue.replace(/"/gu, '""')}"`
    : protectedValue;
}

export function leadsToCsv(leads: Lead[]): string {
  const lines = [columns.join(',')];
  for (const lead of leads) {
    lines.push(columns.map((column) => escapeCell(lead[column])).join(','));
  }
  return `\uFEFF${lines.join('\r\n')}`;
}

export function savedLeadsToCsv(leads: SavedLead[]): string {
  const savedColumns: (keyof SavedLead)[] = [...columns, 'status', 'savedAt', 'statusUpdatedAt'];
  const lines = [savedColumns.join(',')];
  for (const lead of leads) {
    lines.push(savedColumns.map((column) => escapeCell(lead[column])).join(','));
  }
  return `\uFEFF${lines.join('\r\n')}`;
}
