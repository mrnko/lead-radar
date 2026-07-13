import { afterEach, describe, expect, it } from 'vitest';

import { defaultFilters, type SearchJob } from '../../src/domain/schemas';
import { LocalScoutDatabase } from '../../src/storage/database';

const databases: LocalScoutDatabase[] = [];

afterEach(async () => {
  await Promise.all(databases.map((database) => database.delete()));
  databases.length = 0;
});

describe('LocalScoutDatabase', () => {
  it('stores jobs and enforces one duplicate key per job', async () => {
    const database = new LocalScoutDatabase(`test-${crypto.randomUUID()}`);
    databases.push(database);
    const job: SearchJob = {
      id: 'job-1',
      query: 'clinics',
      city: 'Kyiv',
      filters: defaultFilters,
      limit: 10,
      status: 'draft',
      foundCount: 0,
      processedCount: 0,
      matchedCount: 0,
      duplicateCount: 0,
      errorCount: 0,
      createdAt: '2026-01-01T00:00:00.000Z',
      startedAt: null,
      finishedAt: null,
      lastProcessedReference: null,
      tabId: null,
      revision: 0,
      failureCode: null,
    };
    await database.searchJobs.add(job);
    expect(await database.searchJobs.get('job-1')).toEqual(job);

    const baseLead = {
      searchJobId: 'job-1',
      source: 'google_maps' as const,
      sourceReference: '/maps/place/one',
      name: 'One',
      category: null,
      rating: null,
      reviewCount: null,
      address: null,
      phone: null,
      website: null,
      mapsUrl: 'https://www.google.com/maps/place/one',
      latitude: null,
      longitude: null,
      businessStatus: 'unknown' as const,
      hasWebsite: false,
      hasPhone: false,
      matchedFilters: [],
      duplicateKey: 'v1:same',
      collectedAt: '2026-01-01T00:00:00.000Z',
    };
    await database.leads.add({ ...baseLead, id: 'lead-1' });
    await expect(database.leads.add({ ...baseLead, id: 'lead-2' })).rejects.toBeDefined();
  });
});
