import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const extensionPath = resolve('dist');
const context = await chromium.launchPersistentContext('', {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`],
});

try {
  let [worker] = context.serviceWorkers();
  worker ??= await context.waitForEvent('serviceworker');
  const extensionId = new URL(worker.url()).host;
  await mkdir('store/assets', { recursive: true });

  const app = await context.newPage();
  await app.setViewportSize({ width: 1280, height: 800 });
  await app.goto(`chrome-extension://${extensionId}/app.html#/search`);
  await app.getByRole('heading', { name: 'Новый поиск' }).waitFor();
  await app.screenshot({ path: 'store/assets/screenshot-search.png' });

  const sidepanel = await context.newPage();
  await sidepanel.setViewportSize({ width: 400, height: 800 });
  await sidepanel.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  await sidepanel.getByRole('heading', { name: 'Новый поиск' }).waitFor();
  await sidepanel.screenshot({ path: 'store/assets/screenshot-sidepanel.png' });
} finally {
  await context.close();
}
