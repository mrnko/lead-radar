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
  await expect(page.getByRole('heading', { name: 'Новый поиск' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Лиды' })).toBeVisible();

  const sidepanel = await context.newPage();
  await sidepanel.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  await expect(sidepanel.getByRole('heading', { name: 'Новый поиск' })).toBeVisible();
  await page.close();
  await sidepanel.close();
});

test('keeps search form mounted during background refresh', async () => {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/app.html#/search`);
  await page.getByLabel('Запрос').fill('stable query');

  await page.waitForTimeout(1_800);

  await expect(page.getByLabel('Запрос')).toHaveValue('stable query');
  await page.close();
});

test('starts, pauses, resumes and stops a job through MV3 messaging', async () => {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/app.html#/search`);
  await page.getByLabel('Запрос').fill('clinic');
  await page.getByLabel('Город').fill('Kyiv');
  await page.getByLabel('Лимит').fill('10');
  await page.getByRole('button', { name: 'Начать сбор' }).click();

  await expect(page.getByText('Текущая задача')).toBeVisible();
  await page.getByRole('button', { name: 'Пауза' }).click();
  await expect(page.getByRole('button', { name: 'Продолжить' })).toBeVisible();
  await page.getByRole('button', { name: 'Продолжить' }).click();
  // The fixture may immediately finish or safely pause after resume; stop remains deterministic.
  await page.getByRole('button', { name: 'Стоп' }).click();
  await expect(page.getByText('Остановлена')).toBeVisible();

  await page.getByRole('link', { name: 'История' }).click();
  await expect(page.getByRole('heading', { name: 'История' })).toBeVisible();
  await expect(page.getByText('clinic')).toBeVisible();
  await page.close();
});
