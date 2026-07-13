import { describe, expect, it } from 'vitest';

import { createDuplicateKey } from './duplicate';

describe('createDuplicateKey', () => {
  it('is stable across tracking parameters', async () => {
    const first = await createDuplicateKey({
      source: 'google_maps',
      sourceReference: 'https://www.google.com/maps/place/Clinic?hl=uk',
      name: 'Clinic',
    });
    const second = await createDuplicateKey({
      source: 'google_maps',
      sourceReference: '/maps/place/Clinic?entry=ttu',
      name: 'Other name',
    });
    expect(first).toBe(second);
    expect(first).toMatch(/^v1:[a-f\d]{64}$/u);
  });

  it('falls back to normalized identity', async () => {
    const first = await createDuplicateKey({
      source: 'google_maps',
      name: 'Café Nova',
      address: 'Main 1',
    });
    const second = await createDuplicateKey({
      source: 'google_maps',
      name: 'CAFE NOVA',
      address: ' Main   1 ',
    });
    expect(first).toBe(second);
  });
});
