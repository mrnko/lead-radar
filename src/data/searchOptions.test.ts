import { describe, expect, it } from 'vitest';

import { searchQuerySuggestions } from './searchQueries';
import { ukraineCities } from './ukraineCities';

describe('search autocomplete data', () => {
  it('contains common business queries without duplicates', () => {
    expect(searchQuerySuggestions).toContain('Стоматології');
    expect(searchQuerySuggestions).toContain('Кафе');
    expect(new Set(searchQuerySuggestions).size).toBe(searchQuerySuggestions.length);
  });

  it('covers Ukrainian cities and keeps city names unique', () => {
    expect(ukraineCities.length).toBeGreaterThan(450);
    expect(ukraineCities).toContain('Київ');
    expect(ukraineCities).toContain('Севастополь');
    expect(ukraineCities).toContain('Ужгород');
    expect(new Set(ukraineCities).size).toBe(ukraineCities.length);
  });
});
