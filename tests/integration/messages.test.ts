import { afterEach, describe, expect, it } from 'vitest';

import type { BrowserTab, ChromeAdapter } from '../../src/runtime/chromeAdapter';
import { JobService } from '../../src/runtime/jobService';
import { dispatchRuntimeMessage } from '../../src/runtime/router';
import { LeadRadarDatabase } from '../../src/storage/database';

const databases: LeadRadarDatabase[] = [];
afterEach(async () => {
  await Promise.all(databases.map((database) => database.delete()));
  databases.length = 0;
});

const browser: ChromeAdapter = {
  async createTab(url): Promise<BrowserTab> {
    return { id: 42, url };
  },
  async getTab(): Promise<BrowserTab | null> {
    return null;
  },
  async sendToTab(): Promise<void> {},
  async openExtensionPage(): Promise<void> {},
};

describe('runtime message router', () => {
  it('rejects malformed messages', async () => {
    const database = new LeadRadarDatabase(`messages-${crypto.randomUUID()}`);
    databases.push(database);
    const response = await dispatchRuntimeMessage(
      new JobService(database, browser),
      { type: 'NOPE' },
      null,
    );
    expect(response).toEqual({
      ok: false,
      error: { code: 'invalid_message', message: 'Отримано некоректне повідомлення' },
    });
  });

  it('routes a valid settings message', async () => {
    const database = new LeadRadarDatabase(`messages-${crypto.randomUUID()}`);
    databases.push(database);
    const response = await dispatchRuntimeMessage(
      new JobService(database, browser),
      {
        type: 'SETTINGS_SET',
        setting: {
          key: 'diagnosticMode',
          value: true,
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      },
      null,
    );
    expect(response.ok).toBe(true);
    expect(await database.settings.get('diagnosticMode')).toBeDefined();
  });
});
