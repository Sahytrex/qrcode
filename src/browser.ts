import { scanCamera, type QrCameraOptions } from './camera.js';
export type { QrCameraOptions };
import { QrCodeBuilder as BaseQrCodeBuilder } from './builder.js';
import {
  browserImageReader,
  rasterizeBrowserImage,
  type BrowserQrImage,
} from './browser-reader.js';
import type { QrImageSource, QrOptions } from './types.js';

export type * from './types.js';
export type { BrowserQrImage };

/** Browser-compatible QR code builder with native image input support. */
export class QrCodeBuilder extends BaseQrCodeBuilder {
  constructor(options: QrOptions = {}) {
    super(options, browserImageReader);
  }

  /**
   * Scan the first readable QR code when an output, metric or decode is awaited.
   * Releases the camera after success, cancellation, timeout or failure.
   * @example
   * const result = await qrCode().fromCamera().decode();
   */
  fromCamera(options: QrCameraOptions = {}): this {
    return this.setImageSource(() =>
      scanCamera(options, (pixels) => this.readImage(pixels)),
    );
  }

  /**
   * Assign encoded image data, RGBA pixels, SVG markup, a browser image,
   * a canvas, or an ImageBitmap. Browser image elements are sampled lazily.
   */
  override fromImage(image: QrImageSource | BrowserQrImage): this {
    if (typeof image === 'string' || image instanceof Blob || 'data' in image) {
      return super.fromImage(image);
    }
    return this.setImageSource(async () =>
      this.readImage(await rasterizeBrowserImage(image)),
    );
  }
}

/**
 * Create an independent fluent QR code builder for browsers.
 * Supports QR decoding, SVG, PNG, Blob and print metrics.
 * @param options - Default encoding, rendering and print calculation settings.
 * @returns A new browser-compatible QR code builder.
 * @example
 * const { text, metric } = await qrCode().fromImage(file).decode();
 */
export function qrCode(options: QrOptions = {}): QrCodeBuilder {
  return new QrCodeBuilder(options);
}
