# @sahytrex/qrcode

Generate, read and convert QR codes in Node.js and browsers, and calculate print dimensions at a chosen DPI. Built by [Sahytrex Technologies](https://sahytrex.github.io/) using the qrcode encoding engine.

[Try the playground](https://sahytrex-demos.vercel.app/modules/qrcode) · [View on npm](https://www.npmjs.com/package/@sahytrex/qrcode)

## Installation

Install the beta for Node.js or browser projects. The API may change before the stable release.

```sh
npm install @sahytrex/qrcode@beta
```

Node.js 22.13 or newer is supported. The browser distribution supports modern browsers with the Canvas, Blob and TextEncoder APIs. TypeScript declarations are included.

## Fluent API

```typescript
import { qrCode } from '@sahytrex/qrcode';

const qr = qrCode({ errorCorrectionLevel: 'M', dpi: 300 })
  .setVersion(2)
  .payload('Hello');

const { output: svg, metric } = await qr.svg();
const { output: png } = await qr.png();
const printMetrics = await qr.metric();
await qr.save({ path: 'code.png' }); // Node.js
```

- `qrCode(options?)` creates an independent builder.
- `setVersion(version, explicit = false)` sets the minimum version (1–40). Pass `true` for a fixed version that rejects when the payload cannot fit. Omitting this call selects a version automatically.
- `payload(content)` accepts text, Uint8Array, Uint8ClampedArray, Node.js Buffer, or an array of encoding segments.
- `svg(options?, callback?)` returns a Promise resolving to `{ output: string, metric }`.
- `png(options?, callback?)` returns a Promise resolving to `{ output: Uint8Array, metric }`.
- `out({ format: 'svg' | 'png' }, callback?)` selects a format; PNG is the default.
- `blob({ format: 'svg' | 'png' }, callback?)` returns a native Blob with the associated MIME type and metrics; PNG is the default.
- `metric(options?, callback?)` calculates metrics without rendering an image.
- `save(pathOrOptions, callback?)` writes SVG or PNG on Node.js. The file extension determines the format unless an explicit format is supplied. Its output is the file path.

The `svg()`, `png()`, `out()`, `blob()` and `metric()` methods accept a callback as their first argument. For `save()`, supply the path or options first. Output callbacks receive `(error, output, metric)`; metric callbacks receive `(error, metric)`. Every operation returns a Promise.

```typescript
qrCode()
  .payload('Hello')
  .svg((error, output, metric) => {
    if (error) throw error;
    console.log(output, metric);
  });
```

### Options and metrics

Factory options apply to subsequent operations. Per-operation options override the factory options.

| Option                 | Default     | Purpose                                                        |
| ---------------------- | ----------- | -------------------------------------------------------------- |
| `errorCorrectionLevel` | M           | Error correction level (L, M, Q, H)                            |
| `maskPattern`          | Automatic   | QR mask pattern (0–7)                                          |
| `margin`               | 4           | Quiet zone in modules                                          |
| `scale`                | 4           | Integer pixels per module                                      |
| `dpi`                  | 300         | Print resolution for physical size calculations                |
| `minModuleSizeMm`      | 0           | Optional scanner minimum module size for print recommendations |
| `color`                | Black/white | Dark and light hexadecimal colors                              |

Metrics contain the minimum and selected version, module count, mask, error correction, pixel and millimeter dimensions, DPI, and a recommended print size. Physical size is calculated as pixels × 25.4 / DPI. The print recommendation uses at least four printer dots per module and a four-module quiet zone, and can account for a scanner's minimum module size.

DPI describes the physical size when the image is printed at that resolution. Browser PNG output uses the browser canvas.

## Reading and converting QR codes

The same builder can read an existing standard QR Code image and render it in another format or version.

```typescript
import { qrCode } from '@sahytrex/qrcode';

// Node.js filesystem input
const source = qrCode().fromFile('original.png');
const { text, bytes, metric: original } = await source.decode();

// Regenerate using version 3, if the original payload fits.
const { output, metric } = await source.setVersion(3, true).svg();
console.log(original.version, metric.version, metric.source?.version);
await source.save('converted.svg');
```

| Input method        | Supported input                                                                          |
| ------------------- | ---------------------------------------------------------------------------------------- |
| `fromImage(image)`  | RGBA image data, Blob, SVG markup; browser image, canvas and ImageBitmap                 |
| `fromBuffer(bytes)` | Uint8Array, Uint8ClampedArray, ArrayBuffer or Node.js Buffer containing an encoded image |
| `fromFile(file)`    | Node.js filesystem path or file URL; browser File or Blob                                |
| `fromURI(uri)`      | HTTP(S), data URI, blob URI where supported, and Node.js file URLs                       |
| `decode(callback?)` | Decoded text, exact raw payload bytes and observed source metrics                        |

Source decoding is lazy and reused for subsequent operations. Assigning a new payload or image replaces the previous source. The original version and error correction level are retained when possible unless overridden. Calling `setVersion()` chooses the new minimum or fixed version. Re-encoding preserves the payload bytes and may change encoding modes; special ECI, GS1 and structured-append metadata is available from the reader but is not reproduced by the QR encoding engine.

In `decode()`, the returned metric describes the detected source symbol, including its version, mask, correction level, source pixel dimensions, symbol corners and rotation. In `metric()` and rendering results, the primary metric describes the new output; `metric.source` retains the observed original image information. Original DPI and physical print size cannot be inferred from the QR symbol. The configured DPI is used for output print calculations.

Node.js reads PNG, JPEG, BMP, GIF and SVG images. Browser image inputs also support formats the browser can rasterize. Fetching remote images in a browser is subject to the source server's CORS policy.

The decoder uses the [ZXing-C++ WebAssembly reader](https://github.com/Sec-ant/zxing-wasm) and the [resvg WebAssembly SVG renderer](https://github.com/thx/resvg-js) on Node.js. Both ship precompiled WebAssembly. No native compilation or external decoder CDN is required at installation or use.

## Distribution formats

- Node.js ESM: `import { qrCode } from '@sahytrex/qrcode'`
- Node.js CommonJS: `const { qrCode } = require('@sahytrex/qrcode')`
- Browser bundlers: import from `@sahytrex/qrcode`; the browser export is selected automatically.
- Native browser modules: serve `dist/browser/index.js` and load it using a module script.
- Plain browser scripts: serve `dist/browser/index.global.js`; the namespace is `SahytrexQRCode`.

The Node.js builds include TypeScript declarations. The browser builds bundle browser-compatible dependencies.

## Release history

See [CHANGELOG.md](CHANGELOG.md) for versioned release notes.

## Camera scanning

On HTTPS or localhost, start a one-shot scan from a user action.

```ts
import { qrCode } from '@sahytrex/qrcode/browser';

const controller = new AbortController();
const source = qrCode().fromCamera({
  signal: controller.signal,
  timeoutMs: 30000,
});
const { text, metric } = await source.decode();
const { output } = await source.setVersion(3).svg();
```

The first operation requests video and scans until it finds a QR code. Later operations reuse the decoded result. Call `controller.abort()` to cancel. Set `video: { facingMode: 'user' }` for the front camera or supply a device ID. The browser releases the stream when scanning ends.
