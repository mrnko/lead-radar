import type { ParsedBusiness, SearchJob } from '../domain/schemas';
import type { DataProvider, ProviderResult as DataProviderResult } from '../provider/types';
import { sendRuntime } from '../runtime/client';
import type { ContentCommand, ProviderError } from '../runtime/protocol';

function wait(milliseconds: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const timeout = setTimeout(resolve, milliseconds);
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timeout);
        resolve();
      },
      { once: true },
    );
  });
}

export const collectionPacing = {
  successfulCardDelayMs: 450,
  scrollDelayMs: 900,
  feedRetryDelayMs: 500,
  diagnosticBatchSize: 5,
  errorBaseDelayMs: 1_200,
  errorStepDelayMs: 400,
  errorMaxDelayMs: 3_000,
} as const;

export function nextCardDelay(resultOk: boolean, consecutiveErrors: number): number {
  if (resultOk) return collectionPacing.successfulCardDelayMs;
  return Math.min(
    collectionPacing.errorMaxDelayMs,
    collectionPacing.errorBaseDelayMs +
      Math.max(0, consecutiveErrors - 1) * collectionPacing.errorStepDelayMs,
  );
}

export class CollectionRunner {
  private activeJobId: string | null = null;
  private controller: AbortController | null = null;

  constructor(private readonly provider: DataProvider) {}

  start(command: Extract<ContentCommand, { type: 'RUN_JOB' }>): void {
    this.controller?.abort();
    this.activeJobId = command.jobId;
    this.controller = new AbortController();
    void this.run(command, this.controller.signal);
  }

  pause(jobId: string): void {
    if (this.activeJobId !== jobId) return;
    this.controller?.abort();
    this.activeJobId = null;
  }

  stop(jobId: string): void {
    this.pause(jobId);
  }

  private async run(
    command: Extract<ContentCommand, { type: 'RUN_JOB' }>,
    signal: AbortSignal,
  ): Promise<void> {
    const processed = new Set(command.processedReferences);
    let noGrowthCycles = 0;
    let feedWaitAttempts = 0;
    let consecutiveErrors = 0;
    let cardsSinceDiagnostics = 0;
    const detection = this.provider.detectPage();
    if (!detection.ok) {
      await this.reportFailure(command.jobId, detection.error);
      return;
    }

    while (!signal.aborted && this.activeJobId === command.jobId) {
      const listed = this.provider.listCardReferences();
      if (!listed.ok) {
        if (listed.error.code === 'feed_not_found' && feedWaitAttempts < 20) {
          feedWaitAttempts += 1;
          await wait(collectionPacing.feedRetryDelayMs, signal);
          continue;
        }
        await this.reportFailure(command.jobId, listed.error);
        return;
      }
      feedWaitAttempts = 0;
      const pending = listed.value.filter((reference) => !processed.has(reference.sourceReference));
      if (pending.length === 0) {
        noGrowthCycles += 1;
        if (noGrowthCycles >= 3) {
          await this.reportDiagnostics(command.jobId);
          await sendRuntime<SearchJob>({ type: 'CONTENT_COMPLETE', jobId: command.jobId });
          this.activeJobId = null;
          return;
        }
        const scroll = this.provider.scrollFeed();
        if (!scroll.ok) {
          await this.reportFailure(command.jobId, scroll.error);
          return;
        }
        await wait(collectionPacing.scrollDelayMs, signal);
        continue;
      }

      noGrowthCycles = 0;
      await sendRuntime<SearchJob>({
        type: 'CONTENT_DISCOVERED',
        jobId: command.jobId,
        references: pending.map((reference) => reference.sourceReference),
      });

      for (const reference of pending) {
        if (signal.aborted || this.activeJobId !== command.jobId) return;
        const opened = await this.provider.openCard(reference, signal);
        if (signal.aborted || (!opened.ok && opened.error.code === 'stopped')) return;

        let result: DataProviderResult<ParsedBusiness>;
        if (opened.ok) result = await this.provider.parseCurrentCard(reference);
        else result = opened;

        const job = await sendRuntime<SearchJob>({
          type: 'CONTENT_RESULT',
          jobId: command.jobId,
          sourceReference: reference.sourceReference,
          result,
        });
        processed.add(reference.sourceReference);
        consecutiveErrors = result.ok ? 0 : consecutiveErrors + 1;
        cardsSinceDiagnostics += 1;
        if (
          !result.ok ||
          cardsSinceDiagnostics >= collectionPacing.diagnosticBatchSize ||
          job.status !== 'running'
        ) {
          await this.reportDiagnostics(command.jobId);
          cardsSinceDiagnostics = 0;
        }
        if (job.status !== 'running') {
          this.activeJobId = null;
          return;
        }
        await wait(nextCardDelay(result.ok, consecutiveErrors), signal);
      }

      const scroll = this.provider.scrollFeed();
      if (!scroll.ok) {
        await this.reportFailure(command.jobId, scroll.error);
        return;
      }
      await wait(collectionPacing.scrollDelayMs, signal);
    }
  }

  private async reportFailure(jobId: string, error: ProviderError): Promise<void> {
    await sendRuntime<SearchJob>({ type: 'CONTENT_FAILURE', jobId, error });
    await this.reportDiagnostics(jobId);
    this.activeJobId = null;
  }

  private async reportDiagnostics(jobId: string): Promise<void> {
    const diagnostics = this.provider.getDiagnostics();
    await sendRuntime({
      type: 'CONTENT_DIAGNOSTICS',
      snapshot: { ...diagnostics, searchJobId: jobId },
    });
  }
}
