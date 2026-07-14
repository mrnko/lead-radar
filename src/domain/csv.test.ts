import { describe, expect, it } from 'vitest';

import { leadsToCsv, savedLeadsToCsv } from './csv';
import type { Lead, SavedLead } from './schemas';

const lead: Lead = {
  id: 'lead-1',
  searchJobId: 'job-1',
  source: 'google_maps',
  sourceReference: '/maps/place/one',
  name: '=SUM(1,2)',
  category: 'Clinic, Dental',
  rating: 4.5,
  reviewCount: 10,
  address: null,
  phone: '+380501234567',
  website: 'https://example.com',
  mapsUrl: 'https://www.google.com/maps/place/one',
  latitude: 1,
  longitude: 2,
  businessStatus: 'open',
  hasWebsite: true,
  hasPhone: true,
  matchedFilters: ['website', 'phone'],
  duplicateKey: 'v1:key',
  collectedAt: '2026-01-01T00:00:00.000Z',
};

describe('leadsToCsv', () => {
  it('adds BOM, quotes values and protects formulas', () => {
    const csv = leadsToCsv([lead]);
    expect(csv.startsWith('\uFEFFid,searchJobId')).toBe(true);
    expect(csv).toContain('"\'=SUM(1,2)"');
    expect(csv).toContain('"Clinic, Dental"');
    expect(csv).toContain('website|phone');
  });

  it('includes workflow fields when saved leads are exported', () => {
    const savedLead: SavedLead = {
      ...lead,
      status: 'processed',
      savedAt: '2026-01-02T00:00:00.000Z',
      statusUpdatedAt: '2026-01-03T00:00:00.000Z',
    };
    const csv = savedLeadsToCsv([savedLead]);
    expect(csv).toContain('status,savedAt,statusUpdatedAt');
    expect(csv).toContain('processed,2026-01-02T00:00:00.000Z');
  });
});
