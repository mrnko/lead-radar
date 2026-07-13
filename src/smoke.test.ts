import { describe, expect, it } from 'vitest';

import { defaultSearchInput } from './domain/schemas';

describe('LeadRadar scaffold', () => {
  it('runs the test environment', () => {
    expect(true).toBe(true);
  });

  it('uses a practical default search limit', () => {
    expect(defaultSearchInput.limit).toBe(50);
  });
});
