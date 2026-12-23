import assert from 'node:assert/strict';
import { mkdtemp, readFile, rmdir, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { qrCode } from '@sahytrex/qrcode';

const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];

test('selects the smallest version and respects a minimum version', async () => {
  const automatic = await qrCode().payload('Hello').metric();
  assert.equal(automatic.minVersion, 1);
  const raised = await qrCode().setVersion(5).payload('Hello').metric();
  assert.equal(raised.minVersion, 1);
  assert.equal(raised.version, 5);
  const text = 'x'.repeat(500);
  const metric = await qrCode().setVersion(1).payload(text).metric();
  assert.ok(metric.version > 1);
  assert.equal(metric.version, metric.minVersion);
});

test('rejects an explicit version that cannot fit the payload', async () => {
  await assert.rejects(
    qrCode().setVersion(1, true).payload('x'.repeat(100)).svg(),
    /version cannot contain/i,
  );
  const result = await qrCode().setVersion(5, true).payload('Hello').metric();
  assert.equal(result.version, 5);
  assert.throws(() => qrCode().setVersion(41), RangeError);
});

test('calculates actual and recommended print dimensions', async () => {
  const metric = await qrCode({
    dpi: 300,
    scale: 2,
    margin: 2,
    minModuleSizeMm: 0.5,
  })
    .setVersion(2)
    .payload('Hello')
    .metric();
  assert.equal(metric.modules, 25);
  assert.equal(metric.widthPx, 58);
  assert.equal(metric.heightPx, 58);
  assert.ok(Math.abs(metric.widthMm - (58 * 25.4) / 300) < 0.000001);
  assert.equal(metric.recommendedPrintSize.quietZone, 4);
  assert.equal(metric.recommendedPrintSize.dotsPerModule, 6);
  assert.equal(metric.recommendedPrintSize.widthPx, 198);
});

test('renders SVG and PNG with dimensions matching metrics', async () => {
  const builder = qrCode({ scale: 3 }).payload('Hello');
  const svg = await builder.svg();
  assert.match(svg.output, /^<svg /);
  assert.match(
    svg.output,
    new RegExp(
      'width="' + svg.metric.widthPx + '" height="' + svg.metric.heightPx + '"',
    ),
  );
  const png = await builder.png();
  assert.deepEqual([...png.output.slice(0, 8)], pngSignature);
  const header = new DataView(
    png.output.buffer,
    png.output.byteOffset,
    png.output.byteLength,
  );
  assert.equal(header.getUint32(16), png.metric.widthPx);
  assert.equal(header.getUint32(20), png.metric.heightPx);
  assert.deepEqual(svg.metric, png.metric);
  assert.equal((await builder.out({ format: 'svg' })).output, svg.output);
  assert.ok((await builder.out()).output instanceof Uint8Array);
});

test('accepts binary and mixed segments and snapshots binary payloads', async () => {
  const bytes = Uint8Array.from([0, 253, 255]);
  const builder = qrCode().payload(bytes);
  const first = await builder.svg();
  bytes.fill(0);
  assert.equal((await builder.svg()).output, first.output);
  const mixed = await qrCode()
    .payload([
      { mode: 'numeric', data: 0 },
      { mode: 'byte', data: 'Hello' },
      'WORLD',
    ])
    .svg();
  assert.match(mixed.output, /^<svg /);
  assert.throws(() => qrCode().payload(''), TypeError);
  assert.throws(() => qrCode().payload([]), TypeError);
  await assert.rejects(qrCode().metric(), /payload/);
  await assert.rejects(
    qrCode({ dpi: 0 }).payload('Hello').metric(),
    RangeError,
  );
});

test('supports callbacks and promises for successful and failed operations', async () => {
  const builder = qrCode().payload('Hello');
  let calls = 0;
  const result = await builder.svg((error, output, metric) => {
    assert.equal(error, null);
    assert.match(output, /^<svg /);
    assert.equal(metric.version, 1);
    calls++;
  });
  assert.match(result.output, /^<svg /);
  const metric = await builder.metric((error, value) => {
    assert.equal(error, null);
    assert.equal(value.version, 1);
    calls++;
  });
  assert.equal(metric.version, 1);
  await assert.rejects(
    qrCode().png((error, output, value) => {
      assert.ok(error instanceof Error);
      assert.equal(output, undefined);
      assert.equal(value, undefined);
      calls++;
    }),
    /payload/,
  );
  assert.equal(calls, 3);
});

test('saves image files using the Node.js entry point', async (t) => {
  const folder = await mkdtemp(join(tmpdir(), 'sahytrex-qrcode-'));
  const svgPath = join(folder, 'test.svg');
  const pngPath = join(folder, 'test.png');
  t.after(async () => {
    await Promise.allSettled([unlink(svgPath), unlink(pngPath)]);
    await rmdir(folder);
  });
  const builder = qrCode().payload('Hello');
  const saved = await builder.save(svgPath);
  assert.equal(saved.output, svgPath);
  assert.equal(await readFile(svgPath, 'utf8'), (await builder.svg()).output);
  await builder.save({ path: pngPath, format: 'png' });
  assert.deepEqual([...(await readFile(pngPath)).subarray(0, 8)], pngSignature);
  await assert.rejects(builder.save(join(folder, 'test.txt')), RangeError);
});

test('browser import exposes rendering and metrics without filesystem saving', async () => {
  const { qrCode: browserQrCode } = await import('@sahytrex/qrcode/browser');
  const builder = browserQrCode().payload('Hello');
  assert.equal(typeof builder.save, 'undefined');
  assert.equal((await builder.metric()).version, 1);
  assert.match((await builder.svg()).output, /^<svg /);
});

test('returns native Blob output with the correct MIME type', async () => {
  const builder = qrCode().payload('Hello');
  const png = await builder.blob();
  assert.equal(png.output.type, 'image/png');
  assert.deepEqual(
    [...new Uint8Array(await png.output.arrayBuffer()).slice(0, 8)],
    pngSignature,
  );
  const svg = await builder.blob({ format: 'svg' });
  assert.equal(svg.output.type, 'image/svg+xml');
  assert.equal(await svg.output.text(), (await builder.svg()).output);
  assert.deepEqual(svg.metric, png.metric);
});

test('rejects dimensions that cannot be represented safely', async () => {
  const builder = qrCode({ scale: Number.MAX_SAFE_INTEGER }).payload('Hello');
  await assert.rejects(builder.metric(), /numeric range/);
});
