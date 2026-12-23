import { writeFile } from 'node:fs/promises';
import { build } from 'esbuild';

const common = {
  entryPoints: ['src/index.ts'],
  bundle: true,
  target: 'es2022',
  sourcemap: true,
};

await Promise.all([
  build({
    ...common,
    platform: 'node',
    format: 'cjs',
    packages: 'external',
    outfile: 'dist/cjs/index.cjs',
  }),
  build({
    ...common,
    entryPoints: ['src/browser.ts'],
    platform: 'browser',
    format: 'esm',
    outfile: 'dist/browser/index.js',
  }),
  build({
    ...common,
    entryPoints: ['src/browser.ts'],
    platform: 'browser',
    format: 'iife',
    globalName: 'SahytrexQRCode',
    outfile: 'dist/browser/index.global.js',
  }),
]);

await writeFile(
  'dist/cjs/package.json',
  JSON.stringify({ type: 'commonjs' }) + '\n',
);
