import { mkdir } from 'node:fs/promises';
import sharp from 'sharp';

await mkdir('public/icons', { recursive: true });
for (const size of [16, 32, 48, 128]) {
  await sharp('public/icons/icon.svg')
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toFile(`public/icons/icon-${size}.png`);
}
