import { afterEach, describe, expect, it } from 'vitest';

import { defaultFilters, type ParsedBusiness, type SearchJob } from '../../src/domain/schemas';
import type { BrowserTab, ChromeAdapter } from '../../src/runtime/chromeAdapter';
import { JobService } from '../../src/runtime/jobService';
import type { ContentCommand } from '../../src/runtime/protocol';
import { LeadRadarDatabase } from '../../src/storage/database';

class FakeChromeAdapter implements ChromeAdapter {
  tabs = new Map<number, BrowserTab>();
  commands: ContentCommand[] = [];
  openedPages: string[] = [];
  nextTabId = 10;

  async createTab(url: string): Promise<BrowserTab> {
    const tab = { id: this.nextTabId++, url };
    this.tabs.set(tab.id, tab);
    return tab;
  }

  async getTab(tabId: number): Promise<BrowserTab | null> {
    return this.tabs.get(tabId) ?? null;
  }

  async sendToTab(_tabId: number, command: ContentCommand): Promise<void> {
    this.commands.push(command);
  }

  async openExtensionPage(path: string): Promise<void> {
    this.openedPages.push(path);
  }
}

const databases: LeadRadarDatabase[] = [];
afterEach(async () => {
  await Promise.all(databases.map((database) => database.delete()));
  databases.length = 0;
});

function createService() {
  const database = new LeadRadarDatabase(`job-service-${crypto.randomUUID()}`);
  databases.push(database);
  const browser = new FakeChromeAdapter();
  return { database, browser, service: new JobService(database, browser) };
}

const parsedBusiness: ParsedBusiness = {
  source: 'google_maps',
  sourceReference: '/maps/place/one',
  name: 'Clinic One',
  category: 'Clinic',
  rating: 4.7,
  reviewCount: 20,
  address: 'Kyiv',
  phone: '+38 (050) 123-45-67',
  website: 'example.com/?utm_source=maps',
  mapsUrl: 'https://www.google.com/maps/place/one',
  latitude: 50.4,
  longitude: 30.5,
  businessStatus: 'open',
  hasWebsite: true,
  hasPhone: true,
};

describe('JobService', () => {
  it('starts, processes and completes a job at the matched limit', async () => {
    const { database, service } = createService();
    const job = await service.start({
      query: 'clinic',
      city: 'Kyiv',
      limit: 1,
      filters: { ...defaultFilters, excludePreviouslyCollected: false },
    });
    expect(job.status).toBe('starting');
    const command = await service.contentReady(
      job.tabId as number,
      'https://www.google.com/maps/search/clinic',
    );
    expect(command?.type).toBe('RUN_JOB');

    await service.registerReferences(job.id, ['/maps/place/one', '/maps/place/one']);
    const completed = await service.processResult(job.id, '/maps/place/one', {
      ok: true,
      value: parsedBusiness,
    });
    expect(completed.status).toBe('completed');
    expect(completed.foundCount).toBe(1);
    expect(completed.processedCount).toBe(1);
    expect(completed.matchedCount).toBe(1);
    const lead = await database.leads.toCollection().first();
    expect(lead?.phone).toBe('+380501234567');
    expect(lead?.website).toBe('https://example.com');
  });

  it('pauses, resumes and stops a task', async () => {
    const { browser, service } = createService();
    const job = await service.start({
      query: 'cafe',
      city: 'Lviv',
      limit: 5,
      filters: defaultFilters,
    });
    await service.contentReady(job.tabId as number, 'https://www.google.com/maps/search/cafe');
    expect((await service.pause(job.id)).status).toBe('paused');
    expect((await service.resume(job.id)).status).toBe('running');
    expect(browser.commands.some((command) => command.type === 'RUN_JOB')).toBe(true);
    expect((await service.stop(job.id)).status).toBe('stopped');
  });

  it('recovers active jobs as paused', async () => {
    const { database, service } = createService();
    const activeJob: SearchJob = {
      id: 'recover-me',
      query: 'shop',
      city: 'Odesa',
      limit: 5,
      filters: defaultFilters,
      status: 'running',
      foundCount: 2,
      processedCount: 1,
      matchedCount: 1,
      duplicateCount: 0,
      errorCount: 0,
      createdAt: '2026-01-01T00:00:00.000Z',
      startedAt: '2026-01-01T00:00:01.000Z',
      finishedAt: null,
      lastProcessedReference: '/maps/place/one',
      tabId: 1,
      revision: 4,
      failureCode: null,
    };
    await database.searchJobs.add(activeJob);
    expect(await service.recoverActiveJobs()).toBe(1);
    expect((await database.searchJobs.get(activeJob.id))?.status).toBe('paused');
  });

  it('clears leads and completed search history independently', async () => {
    const { database, service } = createService();
    const job = await service.start({
      query: 'clinic',
      city: 'Kyiv',
      limit: 1,
      filters: { ...defaultFilters, excludePreviouslyCollected: false },
    });
    await service.contentReady(job.tabId as number, 'https://www.google.com/maps/search/clinic');
    await service.registerReferences(job.id, ['/maps/place/one']);
    await service.processResult(job.id, '/maps/place/one', { ok: true, value: parsedBusiness });

    await service.handle({ type: 'LEADS_CLEAR' }, null);
    expect(await database.leads.count()).toBe(0);
    expect(await database.searchJobs.count()).toBe(1);

    await service.handle({ type: 'HISTORY_CLEAR' }, null);
    expect(await database.searchJobs.count()).toBe(0);
    expect(await database.jobReferences.count()).toBe(0);
  });

  it('saves leads independently and updates their workflow status', async () => {
    const { database, service } = createService();
    const job = await service.start({
      query: 'clinic',
      city: 'Kyiv',
      limit: 1,
      filters: { ...defaultFilters, excludePreviouslyCollected: false },
    });
    await service.contentReady(job.tabId as number, 'https://www.google.com/maps/search/clinic');
    await service.registerReferences(job.id, ['/maps/place/one']);
    await service.processResult(job.id, '/maps/place/one', { ok: true, value: parsedBusiness });
    const lead = await database.leads.toCollection().first();
    expect(lead).toBeDefined();

    await service.handle({ type: 'SAVED_LEAD_SAVE', lead: lead! }, null);
    await service.handle(
      { type: 'SAVED_LEAD_STATUS_SET', leadId: lead!.id, status: 'processed' },
      null,
    );
    await service.handle({ type: 'LEADS_CLEAR' }, null);

    expect(await database.leads.count()).toBe(0);
    expect((await database.savedLeads.get(lead!.id))?.status).toBe('processed');
    await service.handle({ type: 'SAVED_LEADS_CLEAR' }, null);
    expect(await database.savedLeads.count()).toBe(0);
  });

  it('does not clear history while a search is active', async () => {
    const { database, service } = createService();
    await service.start({ query: 'cafe', city: 'Lviv', limit: 5, filters: defaultFilters });
    await expect(service.handle({ type: 'HISTORY_CLEAR' }, null)).rejects.toThrow(
      'Спочатку зупиніть поточне завдання пошуку',
    );
    expect(await database.searchJobs.count()).toBe(1);
  });
});
