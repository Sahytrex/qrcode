# Changelog

All notable changes to this package will be documented here by release version.

## [1.0.0-beta.0] - 2026-12-24

### Added

- Fluent `qrCode()` API with automatic, minimum and fixed QR version selection.
- Support for text, binary payloads and encoding segments.
- SVG, PNG and Blob generation with Promise and error-first callback support.
- QR metrics, including symbol version, module count, image dimensions, DPI-based physical dimensions and recommended print size.
- SVG and PNG filesystem saving on Node.js.
- Native Node.js ESM and CommonJS entry points, browser ESM and standalone browser bundles.
- TypeScript declarations with JSDoc for public methods, options, callbacks and metrics.
- Public usage documentation and a separate contributor guide.

### Reading and conversion

- Fluent QR image input through fromImage, fromBuffer, fromFile and fromURI.
- ZXing-C++ WebAssembly decoding with original version, error correction, mask, source bounds and exact payload bytes.
- Regeneration of decoded QR codes in different versions and formats, retaining source metrics.
- Precompiled local WebAssembly decoding and Node.js SVG rasterization, without native compilation during installation.
