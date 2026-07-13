import { readFile } from 'node:fs/promises';

const [manifestRaw, contentScript, appHtml, sidepanelHtml] = await Promise.all([
  readFile('dist/manifest.json', 'utf8'),
  readFile('dist/assets/content.js', 'utf8'),
  readFile('dist/app.html', 'utf8'),
  readFile('dist/sidepanel.html', 'utf8'),
]);
const manifest = JSON.parse(manifestRaw);

if (manifest.manifest_version !== 3) throw new Error('Manifest V3 is required');
if (/^\s*import\s/mu.test(contentScript)) throw new Error('Content script must not contain ESM imports');
if (/\beval\s*\(|\bnew\s+Function\s*\(|allowsEval/u.test(contentScript)) {
  throw new Error('Unsafe code execution found');
}
for (const html of [appHtml, sidepanelHtml]) {
  if (/<script[^>]+src=["']https?:\/\//iu.test(html)) throw new Error('Remote JavaScript found');
}

console.log('MV3 build audit passed');
