import { build } from 'esbuild';

await build({
  entryPoints: ['src/content/index.ts'],
  outfile: 'dist/assets/content.js',
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: ['chrome114'],
  minify: true,
  sourcemap: false,
  legalComments: 'none',
});
