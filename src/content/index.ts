import { GoogleMapsDomProvider } from '../provider/googleMapsDomProvider';
import { sendRuntime } from '../runtime/client';
import { contentCommandSchema, type ContentCommand } from '../runtime/protocol';
import { CollectionRunner } from './collectionRunner';

const runner = new CollectionRunner(new GoogleMapsDomProvider());

function applyCommand(command: ContentCommand | null): void {
  if (!command) return;
  if (command.type === 'RUN_JOB') runner.start(command);
  if (command.type === 'PAUSE_JOB') runner.pause(command.jobId);
  if (command.type === 'STOP_JOB') runner.stop(command.jobId);
}

chrome.runtime.onMessage.addListener((rawCommand: unknown, sender, sendResponse) => {
  void sender;
  const command = contentCommandSchema.safeParse(rawCommand);
  if (!command.success) {
    sendResponse({ ok: false });
    return false;
  }
  applyCommand(command.data);
  sendResponse({ ok: true });
  return false;
});

void sendRuntime<ContentCommand | null>({
  type: 'CONTENT_READY',
  currentUrl: window.location.href,
}).then(applyCommand);
