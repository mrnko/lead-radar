import { describe, expect, it } from 'vitest';

import { evaluateFilters } from './filters';
import { defaultFilters, type ParsedBusiness } from './schemas';

const business: ParsedBusiness = {
  source: 'google_maps',
  sourceReference: 'https://www.google.com/maps/place/test',
  name: 'Blue Dental Clinic',
  category: 'Стоматологічна клініка',
  rating: 4.8,
  reviewCount: 120,
  address: 'Київ, Хрещатик 1',
  phone: '+380501234567',
  website: 'https://clinic.example',
  mapsUrl: 'https://www.google.com/maps/place/test',
  latitude: 50.45,
  longitude: 30.52,
  businessStatus: 'open',
  hasWebsite: true,
  hasPhone: true,
};

describe('evaluateFilters', () => {
  it('matches inclusive bounds and normalized categories', () => {
    const decision = evaluateFilters(business, {
      ...defaultFilters,
      website: 'present',
      ratingMin: 4.5,
      reviewsMin: 100,
      includedCategories: ['стоматологічна'],
    });
    expect(decision.matched).toBe(true);
    expect(decision.matchedFilters).toContain('rating_min');
  });

  it('rejects missing values when a bound is active', () => {
    const decision = evaluateFilters(
      { ...business, rating: null },
      { ...defaultFilters, ratingMin: 4 },
    );
    expect(decision.rejectedReasons).toEqual(['rating_min']);
  });

  it('lets unknown status pass but rejects known closed businesses', () => {
    expect(
      evaluateFilters({ ...business, businessStatus: 'unknown' }, defaultFilters).matched,
    ).toBe(true);
    expect(
      evaluateFilters({ ...business, businessStatus: 'temporarily_closed' }, defaultFilters)
        .matched,
    ).toBe(false);
  });

  it('rejects excluded words and previously collected leads', () => {
    const decision = evaluateFilters(
      business,
      { ...defaultFilters, excludedWords: ['dental'] },
      true,
    );
    expect(decision.rejectedReasons).toEqual(['excluded_words', 'previously_collected']);
  });
});
