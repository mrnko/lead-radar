import { createWriteStream } from 'node:fs';
import { mkdir, readFile } from 'node:fs/promises';
import { ZipArchive } from 'archiver';

const manifest = JSON.parse(await readFile('dist/manifest.json', 'utf8'));
await mkdir('release', { recursive: true });
const outputPath = `release/localscout-${manifest.version}.zip`;
const output = createWriteStream(outputPath);
const archive = new ZipArchive({ zlib: { level: 9 } });

const completed = new Promise((resolve, reject) => {
  output.on('close', resolve);
  archive.on('error', reject);
});
archive.pipe(output);
archive.directory('dist', false);
await archive.finalize();
await completed;
console.log(outputPath);
