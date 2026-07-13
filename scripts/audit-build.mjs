import { readdir, readFile } from 'node:fs/promises';

const [manifestRaw, contentScript, appHtml, sidepanelHtml] = await Promise.all([
  readFile('dist/manifest.json', 'utf8'),
  readFile('dist/assets/content.js', 'utf8'),
  readFile('dist/app.html', 'utf8'),
  readFile('dist/sidepanel.html', 'utf8'),
]);
const manifest = JSON.parse(manifestRaw);

if (manifest.manifest_version !== 3) throw new Error('Manifest V3 is required');
if (/^\s*import\s/mu.test(contentScript))
  throw new Error('Content script must not contain ESM imports');
const assetNames = await readdir('dist/assets');
const scripts = await Promise.all(
  assetNames
    .filter((name) => name.endsWith('.js'))
    .map((name) => readFile(`dist/assets/${name}`, 'utf8')),
);
for (const script of scripts) {
  if (/\beval\s*\(|\bnew\s+Function\s*\(|allowsEval/u.test(script)) {
    throw new Error('Unsafe code execution found');
  }
}
for (const html of [appHtml, sidepanelHtml]) {
  if (/<script[^>]+src=["']https?:\/\//iu.test(html)) throw new Error('Remote JavaScript found');
}
if (JSON.stringify(manifest.permissions) !== JSON.stringify(['sidePanel'])) {
  throw new Error('Unexpected extension permissions');
}
if (
  JSON.stringify(manifest.host_permissions) !== JSON.stringify(['https://www.google.com/maps/*'])
) {
  throw new Error('Unexpected host permissions');
}

console.log('MV3 build audit passed');
