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
  await expect(page.getByRole('link', { name: 'Ліди' })).toBeVisible();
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
  await page.getByRole('link', { name: 'Ліди' }).click();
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
