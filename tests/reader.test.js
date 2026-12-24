import assert from 'node:assert/strict';
import { mkdtemp, readFile, rmdir, unlink } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';
import QRCode from 'qrcode';
import { qrCode } from '@sahytrex/qrcode';

test('reads an existing QR image with its original version, correction level and metrics', async () => {
  const original = qrCode({
    errorCorrectionLevel: 'H',
    maskPattern: 3,
    scale: 5,
  })
    .setVersion(6, true)
    .payload('Hello 世界 🌍');
  const png = await original.png();
  const builder = qrCode().fromBuffer(png.output);
  const decoded = await builder.decode();
  assert.equal(decoded.text, 'Hello 世界 🌍');
  assert.deepEqual(decoded.bytes, new TextEncoder().encode(decoded.text));
  assert.equal(decoded.metric.version, 6);
  assert.equal(decoded.metric.modules, 41);
  assert.equal(decoded.metric.errorCorrectionLevel, 'H');
  assert.equal(decoded.metric.maskPattern, 3);
  assert.equal(decoded.metric.widthPx, png.metric.widthPx);
  assert.equal(decoded.metric.heightPx, png.metric.heightPx);
  assert.equal(decoded.metric.symbolWidthPx, 41 * 5);
  const metric = await builder.metric();
  assert.equal(metric.version, 6);
  assert.equal(metric.errorCorrectionLevel, 'H');
  assert.deepEqual(metric.source, decoded.metric);
});

test('converts the version while preserving the original payload and source metrics', async () => {
  const original = await qrCode({ errorCorrectionLevel: 'H' })
    .setVersion(8, true)
    .payload('Hello')
    .png();
  const converter = qrCode().fromBuffer(original.output).setVersion(2, true);
  const converted = await converter.png();
  assert.equal(converted.metric.version, 2);
  assert.equal(converted.metric.source.version, 8);
  const decoded = await qrCode().fromBuffer(converted.output).decode();
  assert.equal(decoded.text, 'Hello');
  assert.equal(decoded.metric.version, 2);
  assert.equal(decoded.metric.errorCorrectionLevel, 'H');
  const raised = await converter
    .setVersion(10)
    .svg({ errorCorrectionLevel: 'L' });
  assert.equal(raised.metric.version, 10);
  assert.equal(raised.metric.errorCorrectionLevel, 'L');
  assert.equal(raised.metric.source.errorCorrectionLevel, 'H');
});

test('preserves arbitrary binary payload bytes when re-encoding', async () => {
  const bytes = Uint8Array.of(0, 1, 128, 253, 254, 255, 65);
  const { output } = await qrCode().setVersion(4, true).payload(bytes).png();
  const converted = await qrCode().fromBuffer(output).setVersion(2, true).png();
  assert.deepEqual(
    (await qrCode().fromBuffer(converted.output).decode()).bytes,
    bytes,
  );
});

test('reads SVG markup and SVG bytes in Node.js', async () => {
  const { output: svg } = await qrCode().payload('Vector QR').svg();
  assert.equal((await qrCode().fromImage(svg).decode()).text, 'Vector QR');
  assert.equal(
    (await qrCode().fromBuffer(new TextEncoder().encode(svg)).decode()).text,
    'Vector QR',
  );
});

test('reads raw RGBA image data and does not retain mutable caller pixels', async () => {
  const symbol = QRCode.create('Raw pixels');
  const scale = 5;
  const margin = 4;
  const width = (symbol.modules.size + margin * 2) * scale;
  const data = new Uint8ClampedArray(width * width * 4).fill(255);
  for (let y = margin * scale; y < width - margin * scale; y++) {
    for (let x = margin * scale; x < width - margin * scale; x++) {
      const row = Math.floor(y / scale) - margin;
      const col = Math.floor(x / scale) - margin;
      if (symbol.modules.get(row, col)) {
        const offset = (y * width + x) * 4;
        data.fill(0, offset, offset + 3);
      }
    }
  }
  const builder = qrCode().fromImage({ data, width, height: width });
  data.fill(255);
  assert.equal((await builder.decode()).text, 'Raw pixels');
});

test('reads local files, file URIs, Blobs and data URIs', async (t) => {
  const folder = await mkdtemp(join(tmpdir(), 'sahytrex-reader-'));
  const file = join(folder, 'source.png');
  t.after(async () => {
    await Promise.allSettled([unlink(file)]);
    await rmdir(folder);
  });
  await qrCode().payload('File input').save(file);
  const bytes = await readFile(file);
  const blob = new Blob([bytes], { type: 'image/png' });
  assert.equal((await qrCode().fromFile(file).decode()).text, 'File input');
  assert.equal(
    (await qrCode().fromURI(pathToFileURL(file)).decode()).text,
    'File input',
  );
  assert.equal((await qrCode().fromImage(blob).decode()).text, 'File input');
  assert.equal((await qrCode().fromFile(blob).decode()).text, 'File input');
  assert.equal(
    (
      await qrCode()
        .fromURI('data:image/png;base64,' + bytes.toString('base64'))
        .decode()
    ).text,
    'File input',
  );
});

test('fetches an HTTP image lazily and shares the decoded result', async (t) => {
  const { output } = await qrCode().payload('Fetched QR').png();
  let requests = 0;
  const server = createServer((request, response) => {
    requests++;
    if (request.url !== '/code.png') {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { 'content-type': 'image/png' });
    response.end(output);
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const builder = qrCode().fromURI(origin + '/code.png');
  assert.equal(requests, 0);
  const [first, second] = await Promise.all([
    builder.decode(),
    builder.metric(),
  ]);
  assert.equal(first.text, 'Fetched QR');
  assert.equal(second.source.version, first.metric.version);
  assert.equal(requests, 1);
  await assert.rejects(
    qrCode()
      .fromURI(origin + '/missing')
      .decode(),
    /HTTP 404/,
  );
});

test('invalid or unreadable sources reject and decoding callbacks receive errors', async () => {
  await assert.rejects(qrCode().decode(), /source/);
  await assert.rejects(
    qrCode()
      .fromBuffer(Uint8Array.of(1, 2, 3))
      .decode(),
    /image/i,
  );
  const blank = {
    width: 40,
    height: 40,
    data: new Uint8Array(40 * 40 * 4).fill(255),
  };
  let called = false;
  await assert.rejects(
    qrCode()
      .fromImage(blank)
      .decode((error, result) => {
        assert.ok(error instanceof Error);
        assert.equal(result, undefined);
        called = true;
      }),
    /No readable standard QR code/,
  );
  assert.equal(called, true);
});

test('snapshots decoding results and source changes do not affect in-flight operations', async () => {
  const { output } = await qrCode().payload('Original QR').png();
  const builder = qrCode().fromBuffer(output);
  const first = await builder.decode();
  first.bytes.fill(0);
  first.metric.position.topLeft.x = -1;
  const second = await builder.decode();
  assert.equal(second.text, 'Original QR');
  assert.ok(second.bytes.some((byte) => byte !== 0));
  assert.ok(second.metric.position.topLeft.x >= 0);
  const pending = builder.png();
  builder.payload('Replacement QR');
  assert.ok((await pending).metric.source);
  assert.equal((await builder.metric()).source, undefined);
});

test('browser ESM decodes a PNG using embedded WebAssembly without fetching it', async (t) => {
  t.mock.method(globalThis, 'fetch', () => {
    throw new Error('Unexpected network fetch');
  });
  const { qrCode: browserQrCode } = await import('@sahytrex/qrcode/browser');
  const { output } = await qrCode().payload('Offline browser').png();
  const result = await browserQrCode().fromBuffer(output).decode();
  assert.equal(result.text, 'Offline browser');
});

test('camera scanning retries blank frames, caches the result and stops tracks', async (t) => {
  const { qrCode: browser } = await import('@sahytrex/qrcode/browser');
  const symbol = QRCode.create('Raw pixels');
  const width = (symbol.modules.size + 8) * 5;
  const data = new Uint8ClampedArray(width * width * 4).fill(255);
  for (let y = 20; y < width - 20; y++) {
    for (let x = 20; x < width - 20; x++) {
      if (symbol.modules.get(Math.floor(y / 5) - 4, Math.floor(x / 5) - 4)) {
        const offset = (y * width + x) * 4;
        data.fill(0, offset, offset + 3);
      }
    }
  }
  let frames = 0;
  let stops = 0;
  const stream = { active: true, getTracks: () => [{ stop: () => stops++ }] };
  const getUserMedia = t.mock.fn(async () => stream);
  const globals = {
    navigator: { mediaDevices: { getUserMedia } },
    document: {
      createElement: (tag) =>
        tag === 'video'
          ? { play: async () => {}, videoWidth: width, videoHeight: width }
          : {
              getContext: () => ({
                drawImage() {},
                getImageData: () => ({
                  width,
                  height: width,
                  data: frames++
                    ? data
                    : new Uint8ClampedArray(data.length).fill(255),
                }),
              }),
            },
    },
  };
  for (const [key, value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true });
    t.after(() =>
      previous
        ? Object.defineProperty(globalThis, key, previous)
        : Reflect.deleteProperty(globalThis, key),
    );
  }
  const source = browser().fromCamera({ timeoutMs: 2000 });
  assert.equal(getUserMedia.mock.callCount(), 0);
  assert.equal((await source.decode()).text, 'Raw pixels');
  assert.equal((await source.setVersion(4).svg()).metric.version, 4);
  assert.equal(getUserMedia.mock.callCount(), 1);
  assert.equal(stops, 1);
  assert.equal(typeof qrCode().fromCamera, 'undefined');
  frames = 0;
  await assert.rejects(browser().fromCamera({ timeoutMs: 30 }).decode(), {
    name: 'TimeoutError',
  });
  assert.equal(stops, 2);
});
