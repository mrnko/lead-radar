import {
  normalizeMapsReference,
  normalizePhone,
  normalizeText,
  websiteHost,
} from './normalization';

export interface DuplicateCandidate {
  source: 'google_maps';
  sourceReference?: string | null;
  name: string;
  address?: string | null;
  phone?: string | null;
  website?: string | null;
}

function seedFor(candidate: DuplicateCandidate): string {
  const reference = normalizeMapsReference(candidate.sourceReference);
  if (reference) return `reference|${candidate.source}|${reference}`;

  const host = websiteHost(candidate.website);
  const phone = normalizePhone(candidate.phone);
  if (host || phone) return `contact|${candidate.source}|${host ?? ''}|${phone ?? ''}`;

  return `identity|${candidate.source}|${normalizeText(candidate.name)}|${normalizeText(candidate.address ?? '')}`;
}

export async function createDuplicateKey(candidate: DuplicateCandidate): Promise<string> {
  const bytes = new TextEncoder().encode(seedFor(candidate));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hex = [...new Uint8Array(digest)]
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('');
  return `v1:${hex}`;
}
