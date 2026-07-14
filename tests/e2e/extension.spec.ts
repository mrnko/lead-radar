import { expect, test, chromium, type BrowserContext } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

let context: BrowserContext;
let extensionId: string;

test.beforeAll(async () => {
  const extensionPath = resolve('dist');
  context = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    headless: true,
    args: [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`],
  });

  const fixture = await readFile(resolve('tests/fixtures/maps/en.html'), 'utf8');
  await context.route(/^https:\/\/www\.google\.com\/maps(?:\/.*)?$/u, async (route) => {
    await route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body: `${fixture}<script>document.addEventListener('click',event=>{const link=event.target.closest('a[href*="/maps/place/"]');if(link){event.preventDefault();history.pushState({},'',link.href);}});</script>`,
    });
  });

  let [worker] = context.serviceWorkers();
  worker ??= await context.waitForEvent('serviceworker');
  extensionId = new URL(worker.url()).host;
});

test.afterAll(async () => {
  await context.close();
});

test('loads both extension surfaces', async () => {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/app.html#/search`);
  await expect(page.getByRole('heading', { name: 'Новий пошук' })).toBeVisible();
  await expect(page.locator('a[href="#/leads"]')).toBeVisible();
  await expect(page.getByLabel('Ліміт')).toHaveValue('50');

  const sidepanel = await context.newPage();
  await sidepanel.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  await expect(sidepanel.getByRole('heading', { name: 'Новий пошук' })).toBeVisible();
  await page.close();
  await sidepanel.close();
});

test('keeps search form mounted during background refresh', async () => {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/app.html#/search`);
  await page.getByLabel('Запит').fill('stable query');

  await page.waitForTimeout(1_800);

  await expect(page.getByLabel('Запит')).toHaveValue('stable query');
  await page.close();
});

test('manages saved leads and their status', async () => {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/app.html#/leads`);
  await page.evaluate(async () => {
    await chrome.runtime.sendMessage({
      type: 'SAVED_LEAD_SAVE',
      lead: {
        id: 'saved-lead-e2e',
        searchJobId: 'job-e2e',
        source: 'google_maps',
        sourceReference: '/maps/place/saved-lead-e2e',
        name: 'Saved Clinic E2E',
        category: 'Clinic',
        rating: 4.8,
        reviewCount: 15,
        address: 'Kyiv',
        phone: '+380501234567',
        website: 'https://example.com',
        mapsUrl: 'https://www.google.com/maps/place/saved-lead-e2e',
        latitude: 50.4,
        longitude: 30.5,
        businessStatus: 'open',
        hasWebsite: true,
        hasPhone: true,
        matchedFilters: [],
        duplicateKey: 'v1:saved-lead-e2e',
        collectedAt: '2026-07-14T12:00:00.000Z',
      },
    });
  });

  await page.getByRole('link', { name: 'Збережені ліди' }).click();
  await expect(page.getByText('Saved Clinic E2E')).toBeVisible();
  await page.getByLabel('Статус Saved Clinic E2E').selectOption('processed');
  await expect(page.getByLabel('Статус Saved Clinic E2E')).toHaveValue('processed');
  await page.getByRole('button', { name: 'Видалити' }).click();
  await expect(page.getByText('Saved Clinic E2E')).toBeHidden();
  await page.close();
});

test('offers search and city autocomplete and opens release notes', async () => {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/app.html#/search`);

  await page.getByLabel('Запит').fill('стом');
  await page.getByRole('option', { name: 'Стоматології' }).click();
  await expect(page.getByLabel('Запит')).toHaveValue('Стоматології');

  await page.getByLabel('Місто').fill('киї');
  await page.getByRole('option', { name: 'Київ', exact: true }).click();
  await expect(page.getByLabel('Місто')).toHaveValue('Київ');

  await expect(page.getByText('Версія 0.3.1')).toBeVisible();
  await page.getByRole('link', { name: 'Що нового' }).click();
  await expect(page.getByRole('heading', { name: 'Що нового' })).toBeVisible();
  await expect(page.getByText('Швидший стабільний збір')).toBeVisible();
  await page.close();
});

test('starts, pauses, resumes and stops a job through MV3 messaging', async () => {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/app.html#/search`);
  await page.getByLabel('Запит').fill('clinic');
  await page.getByLabel('Місто').fill('Kyiv');
  await page.getByLabel('Ліміт').fill('10');
  await page.getByRole('button', { name: 'Почати збір' }).click();

  await expect(page.getByText('Поточне завдання')).toBeVisible();
  await page.locator('a[href="#/leads"]').click();
  await expect(page.getByLabel('Стан поточного пошуку')).toBeVisible();
  await page.getByRole('button', { name: 'Закрити віджет' }).click();
  await expect(page.getByLabel('Стан поточного пошуку')).toBeHidden();
  await page.getByRole('link', { name: 'Новий пошук' }).click();
  await page.getByRole('button', { name: 'Пауза' }).click();
  await expect(page.getByRole('button', { name: 'Продовжити' })).toBeVisible();
  await page.getByRole('button', { name: 'Продовжити' }).click();
  // The fixture may immediately finish or safely pause after resume; stop remains deterministic.
  await page.getByRole('button', { name: 'Зупинити' }).click();
  await expect(page.getByText('Зупинено')).toBeVisible();

  await page.getByRole('link', { name: 'Історія' }).click();
  await expect(page.getByRole('heading', { name: 'Історія' })).toBeVisible();
  await expect(page.getByText('clinic')).toBeVisible();
  await page.close();
});
