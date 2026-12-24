import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const require = createRequire(import.meta.url);

test('loads the ESM entry point', async () => {
  assert.match(
    import.meta.resolve('@sahytrex/qrcode'),
    /dist\/esm\/index\.js$/,
  );
  await import('@sahytrex/qrcode');
});

test('loads the CommonJS entry point', () => {
  assert.match(
    require.resolve('@sahytrex/qrcode'),
    /dist[\\/]cjs[\\/]index\.cjs$/,
  );
  require('@sahytrex/qrcode');
});

test('loads the browser ESM entry point', async () => {
  assert.match(
    import.meta.resolve('@sahytrex/qrcode/browser'),
    /dist\/browser\/index\.js$/,
  );
  await import('@sahytrex/qrcode/browser');
});

test('loads the browser global bundle without Node globals', () => {
  const source = readFileSync(
    new URL('../dist/browser/index.global.js', import.meta.url),
    'utf8',
  );
  const context = { TextEncoder, TextDecoder, atob, Blob, URL };
  runInNewContext(source, context);
  assert.equal(typeof context.SahytrexQRCode, 'object');
});

test('runs the branded CLI', () => {
  const output = execFileSync(process.execPath, ['dist/esm/cli.js', '--help'], {
    encoding: 'utf8',
  });
  assert.match(output, /Usage:/);
});
