import type { QRCode } from 'qrcode';
import type { QrMetric, QrOptions } from './types.js';

/** @internal Validated encoding, rendering and print settings with defaults applied. */
export interface ResolvedOptions {
  errorCorrectionLevel: NonNullable<QrOptions['errorCorrectionLevel']>;
  maskPattern: QrOptions['maskPattern'];
  margin: number;
  scale: number;
  dpi: number;
  minModuleSizeMm: number;
  color: QrOptions['color'];
}

/** @internal Apply defaults and validate numeric and encoding options. */
export function resolveOptions(options: QrOptions): ResolvedOptions {
  const resolved: ResolvedOptions = {
    errorCorrectionLevel: options.errorCorrectionLevel ?? 'M',
    maskPattern: options.maskPattern,
    margin: options.margin ?? 4,
    scale: options.scale ?? 4,
    dpi: options.dpi ?? 300,
    minModuleSizeMm: options.minModuleSizeMm ?? 0,
    color: options.color,
  };

  if (!['L', 'M', 'Q', 'H'].includes(resolved.errorCorrectionLevel)) {
    throw new RangeError('Error correction level must be L, M, Q, or H.');
  }
  if (
    resolved.maskPattern !== undefined &&
    (!Number.isInteger(resolved.maskPattern) ||
      resolved.maskPattern < 0 ||
      resolved.maskPattern > 7)
  ) {
    throw new RangeError('Mask pattern must be an integer from 0 to 7.');
  }
  if (!Number.isSafeInteger(resolved.margin) || resolved.margin < 0) {
    throw new RangeError('Margin must be a non-negative integer.');
  }
  if (!Number.isSafeInteger(resolved.scale) || resolved.scale < 1) {
    throw new RangeError('Scale must be a positive integer.');
  }
  if (!Number.isFinite(resolved.dpi) || resolved.dpi <= 0) {
    throw new RangeError('DPI must be a positive finite number.');
  }
  if (
    !Number.isFinite(resolved.minModuleSizeMm) ||
    resolved.minModuleSizeMm < 0
  ) {
    throw new RangeError(
      'Minimum module size must be non-negative and finite.',
    );
  }

  return resolved;
}

/** @internal Calculate image and recommended print dimensions for the encoded symbol. */
export function calculateMetric(
  symbol: QRCode,
  minVersion: number,
  options: ResolvedOptions,
): QrMetric {
  const { margin, scale, dpi, errorCorrectionLevel, minModuleSizeMm } = options;
  const modules = symbol.modules.size;
  const widthPx = (modules + 2 * margin) * scale;
  const mmPerDot = 25.4 / dpi;

  // DENSO WAVE recommends at least four printer dots per module and a
  // four-module quiet zone. Increase the dot count for a scanner size limit.
  const dotsPerModule = Math.max(4, Math.ceil(minModuleSizeMm / mmPerDot));
  const quietZone = Math.max(4, margin);
  const printWidthPx = (modules + 2 * quietZone) * dotsPerModule;
  const printWidthMm = printWidthPx * mmPerDot;
  const widthMm = widthPx * mmPerDot;
  if (
    !Number.isSafeInteger(widthPx) ||
    !Number.isSafeInteger(printWidthPx) ||
    !Number.isFinite(widthMm) ||
    !Number.isFinite(printWidthMm)
  ) {
    throw new RangeError(
      'QR code dimensions exceed the supported numeric range.',
    );
  }

  return {
    minVersion,
    version: symbol.version,
    modules,
    quietZone: margin,
    pixelsPerModule: scale,
    dpi,
    widthPx,
    heightPx: widthPx,
    widthMm,
    heightMm: widthMm,
    moduleSizeMm: scale * mmPerDot,
    errorCorrectionLevel,
    maskPattern: symbol.maskPattern,
    recommendedPrintSize: {
      widthPx: printWidthPx,
      heightPx: printWidthPx,
      widthMm: printWidthMm,
      heightMm: printWidthMm,
      dotsPerModule,
      quietZone,
    },
  };
}
