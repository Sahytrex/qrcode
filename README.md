# @sahytrex/qrcode

A fluent QR code generator and print-size calculator for Node.js and browsers, built by Sahytrex Technologies on top of the qrcode encoding engine.

## Installation

Once the package is published to npm:

```sh
npm install @sahytrex/qrcode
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

## Distribution formats

- Node.js ESM: `import { qrCode } from '@sahytrex/qrcode'`
- Node.js CommonJS: `const { qrCode } = require('@sahytrex/qrcode')`
- Browser bundlers: import from `@sahytrex/qrcode`; the browser export is selected automatically.
- Native browser modules: serve `dist/browser/index.js` and load it using a module script.
- Plain browser scripts: serve `dist/browser/index.global.js`; the namespace is `SahytrexQRCode`.

The Node.js builds include TypeScript declarations. The browser builds bundle browser-compatible dependencies.

## Release history

See [CHANGELOG.md](CHANGELOG.md) for versioned release notes.
