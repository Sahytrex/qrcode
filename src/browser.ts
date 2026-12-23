import { QrCodeBuilder } from './builder.js';
import type { QrOptions } from './types.js';

export type * from './types.js';
export { QrCodeBuilder };

/**
 * Create an independent fluent QR code builder for browsers.
 * Supports SVG, PNG, Blob and print metrics. PNG rendering requires a canvas.
 * @param options - Default encoding, rendering and print calculation settings.
 * @returns A new browser-compatible QR code builder.
 * @example
 * const { output, metric } = await qrCode({ dpi: 300 })
 *   .payload('Hello')
 *   .blob({ format: 'svg' });
 */
export function qrCode(options: QrOptions = {}): QrCodeBuilder {
  return new QrCodeBuilder(options);
}
