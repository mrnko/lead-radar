import { db } from '../storage/database';
import { chromeAdapter } from '../runtime/chromeAdapter';
import { JobService } from '../runtime/jobService';
import { dispatchRuntimeMessage } from '../runtime/router';

const service = new JobService(db, chromeAdapter);

chrome.runtime.onInstalled.addListener(() => {
  void chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
  void service.recoverActiveJobs();
});

chrome.runtime.onStartup.addListener(() => {
  void service.recoverActiveJobs();
});

chrome.runtime.onMessage.addListener((request: unknown, sender, sendResponse) => {
  void dispatchRuntimeMessage(service, request, sender.tab?.id ?? null).then(sendResponse);
  return true;
});
