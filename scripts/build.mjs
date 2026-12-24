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
    define: { 'import.meta.url': '__filename' },
    outfile: 'dist/cjs/index.cjs',
  }),
  build({
    ...common,
    entryPoints: ['src/browser.ts'],
    platform: 'browser',
    loader: { '.wasm': 'binary' },
    format: 'esm',
    outfile: 'dist/browser/index.js',
  }),
  build({
    ...common,
    entryPoints: ['src/browser.ts'],
    platform: 'browser',
    loader: { '.wasm': 'binary' },
    format: 'iife',
    globalName: 'SahytrexQRCode',
    outfile: 'dist/browser/index.global.js',
  }),
]);

await writeFile(
  'dist/cjs/package.json',
  JSON.stringify({ type: 'commonjs' }) + '\n',
);
