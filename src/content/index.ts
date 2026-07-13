import { GoogleMapsDomProvider } from '../provider/googleMapsDomProvider';
import { sendRuntime } from '../runtime/client';
import type { ContentCommand } from '../runtime/protocol';
import { CollectionRunner } from './collectionRunner';

const runner = new CollectionRunner(new GoogleMapsDomProvider());

function applyCommand(command: ContentCommand | null): void {
  if (!command) return;
  if (command.type === 'RUN_JOB') runner.start(command);
  if (command.type === 'PAUSE_JOB') runner.pause(command.jobId);
  if (command.type === 'STOP_JOB') runner.stop(command.jobId);
}

function isContentCommand(value: unknown): value is ContentCommand {
  if (!value || typeof value !== 'object') return false;
  const command = value as Record<string, unknown>;
  if (typeof command.jobId !== 'string') return false;
  if (command.type === 'PAUSE_JOB' || command.type === 'STOP_JOB') return true;
  if (command.type !== 'RUN_JOB') return false;
  return Boolean(
    command.input &&
      typeof command.input === 'object' &&
      Array.isArray(command.processedReferences),
  );
}

chrome.runtime.onMessage.addListener((rawCommand: unknown, sender, sendResponse) => {
  void sender;
  if (!isContentCommand(rawCommand)) {
    sendResponse({ ok: false });
    return false;
  }
  applyCommand(rawCommand);
  sendResponse({ ok: true });
  return false;
});

void sendRuntime<ContentCommand | null>({
  type: 'CONTENT_READY',
  currentUrl: window.location.href,
}).then(applyCommand);
