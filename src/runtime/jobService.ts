import { createDuplicateKey } from '../domain/duplicate';
import { evaluateFilters } from '../domain/filters';
import { normalizePhone, normalizeUrl } from '../domain/normalization';
import {
  diagnosticSnapshotSchema,
  parsedBusinessSchema,
  savedLeadSchema,
  searchInputSchema,
  type DiagnosticSnapshot,
  type JobReference,
  type Lead,
  type SearchInput,
  type SearchJob,
} from '../domain/schemas';
import { assertTransition, recoveryStatus } from '../domain/stateMachine';
import type { LeadRadarDatabase } from '../storage/database';
import type { ChromeAdapter } from './chromeAdapter';
import type { ContentCommand, ProviderResult, RuntimeRequest } from './protocol';

function now(): string {
  return new Date().toISOString();
}

function referenceId(jobId: string, sourceReference: string): string {
  return `${jobId}:${sourceReference}`;
}

export function buildGoogleMapsSearchUrl(input: SearchInput): string {
  return `https://www.google.com/maps/search/${encodeURIComponent(`${input.query} ${input.city}`)}`;
}

export class JobService {
  constructor(
    private readonly database: LeadRadarDatabase,
    private readonly browser: ChromeAdapter,
  ) {}

  async start(rawInput: SearchInput): Promise<SearchJob> {
    const input = searchInputSchema.parse(rawInput);
    const createdAt = now();
    const job: SearchJob = {
      id: crypto.randomUUID(),
      ...input,
      status: 'draft',
      foundCount: 0,
      processedCount: 0,
      matchedCount: 0,
      duplicateCount: 0,
      errorCount: 0,
      createdAt,
      startedAt: null,
      finishedAt: null,
      lastProcessedReference: null,
      tabId: null,
      revision: 0,
      failureCode: null,
    };
    await this.database.searchJobs.add(job);
    await this.transition(job.id, 'starting', { startedAt: createdAt });

    try {
      const tab = await this.browser.createTab(buildGoogleMapsSearchUrl(input));
      await this.database.searchJobs.update(job.id, { tabId: tab.id, revision: 2 });
      return (await this.database.searchJobs.get(job.id)) as SearchJob;
    } catch (error) {
      await this.transition(job.id, 'failed', {
        failureCode: 'tab_create_failed',
        finishedAt: now(),
      });
      throw error;
    }
  }

  async pause(jobId: string): Promise<SearchJob> {
    const job = await this.requireJob(jobId);
    if (job.status !== 'running' && job.status !== 'starting') return job;
    const updated = await this.transition(jobId, 'paused');
    await this.trySend(updated.tabId, { type: 'PAUSE_JOB', jobId });
    return updated;
  }

  async resume(jobId: string): Promise<SearchJob> {
    const job = await this.requireJob(jobId);
    if (job.status !== 'paused') return job;
    let updated = await this.transition(jobId, 'running', { failureCode: null });
    const tab = updated.tabId === null ? null : await this.browser.getTab(updated.tabId);
    if (!tab?.url?.startsWith('https://www.google.com/maps/')) {
      const created = await this.browser.createTab(buildGoogleMapsSearchUrl(updated));
      await this.database.searchJobs.update(jobId, {
        tabId: created.id,
        revision: updated.revision + 1,
      });
      updated = (await this.database.searchJobs.get(jobId)) as SearchJob;
      return updated;
    }
    await this.trySend(tab.id, await this.runCommand(updated));
    return updated;
  }

  async stop(jobId: string): Promise<SearchJob> {
    const job = await this.requireJob(jobId);
    if (['completed', 'stopped', 'failed'].includes(job.status)) return job;
    const updated = await this.transition(jobId, 'stopped', { finishedAt: now() });
    await this.trySend(updated.tabId, { type: 'STOP_JOB', jobId });
    return updated;
  }

  async contentReady(tabId: number, currentUrl: string): Promise<ContentCommand | null> {
    if (!currentUrl.startsWith('https://www.google.com/maps/')) return null;
    const job = await this.database.searchJobs.where('tabId').equals(tabId).last();
    if (!job) return null;
    if (job.status === 'starting') {
      return this.runCommand(await this.transition(job.id, 'running'));
    }
    if (job.status === 'running') return this.runCommand(job);
    return null;
  }

  async registerReferences(jobId: string, references: string[]): Promise<SearchJob> {
    const uniqueReferences = [...new Set(references.filter(Boolean))];
    await this.database.transaction(
      'rw',
      this.database.searchJobs,
      this.database.jobReferences,
      async () => {
        const job = await this.requireJob(jobId);
        if (job.status !== 'running') return;
        let added = 0;
        for (const sourceReference of uniqueReferences) {
          const id = referenceId(jobId, sourceReference);
          if (await this.database.jobReferences.get(id)) continue;
          const record: JobReference = {
            id,
            searchJobId: jobId,
            sourceReference,
            status: 'discovered',
            errorCode: null,
            createdAt: now(),
            processedAt: null,
          };
          await this.database.jobReferences.add(record);
          added += 1;
        }
        if (added > 0) {
          await this.database.searchJobs.update(jobId, {
            foundCount: job.foundCount + added,
            revision: job.revision + 1,
          });
        }
      },
    );
    return this.requireJob(jobId);
  }

  async processResult(
    jobId: string,
    sourceReference: string,
    result: ProviderResult,
  ): Promise<SearchJob> {
    await this.registerReferences(jobId, [sourceReference]);
    const reference = await this.database.jobReferences.get(referenceId(jobId, sourceReference));
    const initialJob = await this.requireJob(jobId);
    if (!reference || reference.status !== 'discovered' || initialJob.status !== 'running') {
      return initialJob;
    }

    if (!result.ok) {
      const shouldPause = ['blocked_interaction', 'navigation_changed'].includes(result.error.code);
      await this.database.transaction(
        'rw',
        this.database.searchJobs,
        this.database.jobReferences,
        async () => {
          const job = await this.requireJob(jobId);
          await this.database.jobReferences.update(reference.id, {
            status: 'error',
            errorCode: result.error.code,
            processedAt: now(),
          });
          await this.database.searchJobs.update(jobId, {
            processedCount: job.processedCount + 1,
            errorCount: job.errorCount + 1,
            lastProcessedReference: sourceReference,
            status: shouldPause ? 'paused' : job.status,
            failureCode: shouldPause ? result.error.code : job.failureCode,
            revision: job.revision + 1,
          });
        },
      );
      return this.requireJob(jobId);
    }

    const business = parsedBusinessSchema.parse({
      ...result.value,
      phone: normalizePhone(result.value.phone),
      website: normalizeUrl(result.value.website),
      hasPhone: normalizePhone(result.value.phone) !== null,
      hasWebsite: normalizeUrl(result.value.website) !== null,
    });
    const duplicateKey = await createDuplicateKey(business);
    const sameJobDuplicate = await this.database.leads
      .where('[searchJobId+duplicateKey]')
      .equals([jobId, duplicateKey])
      .first();
    const priorLead = await this.database.leads
      .where('duplicateKey')
      .equals(duplicateKey)
      .and((lead) => lead.searchJobId !== jobId)
      .first();
    const excludedAsPrevious = Boolean(priorLead && initialJob.filters.excludePreviouslyCollected);
    const decision = evaluateFilters(business, initialJob.filters, Boolean(priorLead));
    const isDuplicate = Boolean(sameJobDuplicate) || excludedAsPrevious;
    const collectedAt = now();

    await this.database.transaction(
      'rw',
      this.database.searchJobs,
      this.database.leads,
      this.database.jobReferences,
      async () => {
        const job = await this.requireJob(jobId);
        let matchedCount = job.matchedCount;
        let duplicateCount = job.duplicateCount;
        let referenceStatus: JobReference['status'] = 'filtered';

        if (isDuplicate) {
          duplicateCount += 1;
          referenceStatus = 'duplicate';
        } else if (decision.matched) {
          const lead: Lead = {
            id: crypto.randomUUID(),
            searchJobId: jobId,
            ...business,
            matchedFilters: decision.matchedFilters,
            duplicateKey,
            collectedAt,
          };
          await this.database.leads.add(lead);
          matchedCount += 1;
          referenceStatus = 'processed';
        }

        const reachedLimit = matchedCount >= job.limit;
        await this.database.jobReferences.update(reference.id, {
          status: referenceStatus,
          errorCode: null,
          processedAt: collectedAt,
        });
        await this.database.searchJobs.update(jobId, {
          processedCount: job.processedCount + 1,
          matchedCount,
          duplicateCount,
          lastProcessedReference: sourceReference,
          status: reachedLimit ? 'completed' : job.status,
          finishedAt: reachedLimit ? collectedAt : job.finishedAt,
          revision: job.revision + 1,
        });
      },
    );

    const updated = await this.requireJob(jobId);
    if (updated.status === 'completed') {
      await this.trySend(updated.tabId, { type: 'STOP_JOB', jobId });
    }
    return updated;
  }

  async complete(jobId: string): Promise<SearchJob> {
    const job = await this.requireJob(jobId);
    if (job.status !== 'running') return job;
    return this.transition(jobId, 'completed', { finishedAt: now() });
  }

  async providerFailure(
    jobId: string,
    error: { code: string; message: string },
  ): Promise<SearchJob> {
    const job = await this.requireJob(jobId);
    if (job.status !== 'running' && job.status !== 'starting') return job;
    await this.database.searchJobs.update(jobId, {
      status: 'paused',
      errorCount: job.errorCount + 1,
      failureCode: error.code,
      revision: job.revision + 1,
    });
    return this.requireJob(jobId);
  }

  async saveDiagnostics(
    snapshot: Omit<DiagnosticSnapshot, 'id' | 'tabId' | 'updatedAt'>,
    tabId: number | null,
  ): Promise<DiagnosticSnapshot> {
    const value = diagnosticSnapshotSchema.parse({
      ...snapshot,
      id: snapshot.searchJobId ?? `tab:${tabId ?? 'unknown'}`,
      tabId,
      updatedAt: now(),
    });
    await this.database.diagnostics.put(value);
    return value;
  }

  async recoverActiveJobs(): Promise<number> {
    const active = await this.database.searchJobs
      .where('status')
      .anyOf('starting', 'running')
      .toArray();
    await this.database.transaction('rw', this.database.searchJobs, async () => {
      for (const job of active) {
        await this.database.searchJobs.update(job.id, {
          status: recoveryStatus(job.status),
          revision: job.revision + 1,
          failureCode: 'browser_restarted',
        });
      }
    });
    return active.length;
  }

  async handle(request: RuntimeRequest, senderTabId: number | null): Promise<unknown> {
    switch (request.type) {
      case 'JOB_START':
        return this.start(request.input);
      case 'JOB_PAUSE':
        return this.pause(request.jobId);
      case 'JOB_RESUME':
        return this.resume(request.jobId);
      case 'JOB_STOP':
        return this.stop(request.jobId);
      case 'JOB_GET_ACTIVE':
        return this.getActiveJob();
      case 'JOB_LIST':
        return this.database.searchJobs.orderBy('createdAt').reverse().toArray();
      case 'LEAD_LIST':
        return request.searchJobId
          ? this.database.leads.where('searchJobId').equals(request.searchJobId).toArray()
          : this.database.leads.orderBy('collectedAt').reverse().toArray();
      case 'LEADS_CLEAR':
        await this.database.leads.clear();
        return true;
      case 'SAVED_LEAD_LIST':
        return this.database.savedLeads.orderBy('savedAt').reverse().toArray();
      case 'SAVED_LEAD_SAVE': {
        const existing = await this.database.savedLeads.get(request.lead.id);
        if (existing) return existing;
        const timestamp = now();
        const savedLead = savedLeadSchema.parse({
          ...request.lead,
          savedAt: timestamp,
          status: 'pending',
          statusUpdatedAt: timestamp,
        });
        await this.database.savedLeads.add(savedLead);
        return savedLead;
      }
      case 'SAVED_LEAD_DELETE':
        await this.database.savedLeads.delete(request.leadId);
        return true;
      case 'SAVED_LEAD_STATUS_SET': {
        const savedLead = await this.database.savedLeads.get(request.leadId);
        if (!savedLead) throw new Error('Збережений лід не знайдено');
        await this.database.savedLeads.update(request.leadId, {
          status: request.status,
          statusUpdatedAt: now(),
        });
        return this.database.savedLeads.get(request.leadId);
      }
      case 'SAVED_LEADS_CLEAR':
        await this.database.savedLeads.clear();
        return true;
      case 'HISTORY_CLEAR':
        return this.clearHistory();
      case 'PRESET_LIST':
        return this.database.presets.orderBy('updatedAt').reverse().toArray();
      case 'PRESET_SAVE': {
        const existing = await this.database.presets
          .where('name')
          .equals(request.preset.name)
          .first();
        const preset = existing
          ? { ...request.preset, id: existing.id, createdAt: existing.createdAt }
          : request.preset;
        await this.database.presets.put(preset);
        return preset;
      }
      case 'PRESET_DELETE':
        await this.database.presets.delete(request.presetId);
        return true;
      case 'DIAGNOSTICS_LIST':
        return this.database.diagnostics.orderBy('updatedAt').reverse().toArray();
      case 'SETTINGS_LIST':
        return this.database.settings.toArray();
      case 'SETTINGS_SET':
        await this.database.settings.put(request.setting);
        return request.setting;
      case 'DATA_CLEAR':
        return this.clearData();
      case 'OPEN_APP':
        await this.browser.openExtensionPage(`app.html#${request.route ?? '/search'}`);
        return true;
      case 'CONTENT_READY':
        return senderTabId === null ? null : this.contentReady(senderTabId, request.currentUrl);
      case 'CONTENT_DISCOVERED':
        return this.registerReferences(request.jobId, request.references);
      case 'CONTENT_RESULT':
        return this.processResult(request.jobId, request.sourceReference, request.result);
      case 'CONTENT_COMPLETE':
        return this.complete(request.jobId);
      case 'CONTENT_FAILURE':
        return this.providerFailure(request.jobId, request.error);
      case 'CONTENT_DIAGNOSTICS':
        return this.saveDiagnostics(request.snapshot, senderTabId);
    }
  }

  private async getActiveJob(): Promise<SearchJob | null> {
    const jobs = await this.database.searchJobs
      .where('status')
      .anyOf('draft', 'starting', 'running', 'paused')
      .toArray();
    return jobs.sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null;
  }

  private async runCommand(job: SearchJob): Promise<ContentCommand> {
    const references = await this.database.jobReferences
      .where('searchJobId')
      .equals(job.id)
      .toArray();
    return {
      type: 'RUN_JOB',
      jobId: job.id,
      input: { query: job.query, city: job.city, filters: job.filters, limit: job.limit },
      processedReferences: references
        .filter((reference) => reference.status !== 'discovered')
        .map((reference) => reference.sourceReference),
    };
  }

  private async transition(
    jobId: string,
    status: SearchJob['status'],
    changes: Partial<SearchJob> = {},
  ): Promise<SearchJob> {
    const job = await this.requireJob(jobId);
    assertTransition(job.status, status);
    await this.database.searchJobs.update(jobId, {
      ...changes,
      status,
      revision: job.revision + 1,
    });
    return this.requireJob(jobId);
  }

  private async requireJob(jobId: string): Promise<SearchJob> {
    const job = await this.database.searchJobs.get(jobId);
    if (!job) throw new Error(`Завдання ${jobId} не знайдено`);
    return job;
  }

  private async trySend(tabId: number | null, command: ContentCommand): Promise<void> {
    if (tabId === null) return;
    try {
      await this.browser.sendToTab(tabId, command);
    } catch {
      // A loading or closed tab will reconnect through CONTENT_READY.
    }
  }

  private async clearData(): Promise<boolean> {
    const activeJobs = await this.database.searchJobs
      .where('status')
      .anyOf('draft', 'starting', 'running', 'paused')
      .toArray();
    await Promise.all(
      activeJobs.map((job) => this.trySend(job.tabId, { type: 'STOP_JOB', jobId: job.id })),
    );
    await this.database.transaction('rw', this.database.tables, async () => {
      await Promise.all(this.database.tables.map((table) => table.clear()));
    });
    return true;
  }

  private async clearHistory(): Promise<boolean> {
    if (await this.getActiveJob()) {
      throw new Error('Спочатку зупиніть поточне завдання пошуку');
    }
    await this.database.transaction(
      'rw',
      [this.database.searchJobs, this.database.jobReferences, this.database.diagnostics],
      async () => {
        await Promise.all([
          this.database.searchJobs.clear(),
          this.database.jobReferences.clear(),
          this.database.diagnostics.clear(),
        ]);
      },
    );
    return true;
  }
}
