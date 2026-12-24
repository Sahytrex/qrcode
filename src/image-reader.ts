import { imageSize } from 'image-size';
import {
  prepareZXingModule,
  readBarcodes,
  type ZXingModuleOverrides,
} from 'zxing-wasm/reader';
import type {
  QrBinary,
  QrDecoded,
  QrImageBuffer,
  QrImageData,
  QrMaskPattern,
  QrPoint,
  QrErrorCorrectionLevel,
} from './types.js';

export type ReaderInput = Uint8Array | QrImageData;
export type ImageReader = (input: ReaderInput) => Promise<QrDecoded>;

export function copyImageBuffer(input: QrImageBuffer): Uint8Array {
  const tag = Object.prototype.toString.call(input);
  if (tag === '[object ArrayBuffer]') {
    return new Uint8Array(new Uint8Array(input as ArrayBuffer));
  }
  if (
    ArrayBuffer.isView(input) &&
    (tag === '[object Uint8Array]' || tag === '[object Uint8ClampedArray]')
  ) {
    return new Uint8Array(input as QrBinary);
  }
  throw new TypeError('Expected encoded image bytes.');
}

export function copyImageData(image: QrImageData): QrImageData {
  const { data, width, height } = image;
  if (
    !Number.isSafeInteger(width) ||
    width < 1 ||
    !Number.isSafeInteger(height) ||
    height < 1 ||
    !Number.isSafeInteger(width * height * 4) ||
    !data ||
    data.length !== width * height * 4
  ) {
    throw new TypeError(
      'Image data must contain exactly four RGBA bytes per pixel.',
    );
  }
  return { width, height, data: copyImageBuffer(data) };
}

function correctionLevel(value: unknown): QrErrorCorrectionLevel | undefined {
  return value === 'L' || value === 'M' || value === 'Q' || value === 'H'
    ? value
    : undefined;
}

function maskPattern(value: unknown): QrMaskPattern | undefined {
  return typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= 7
    ? (value as QrMaskPattern)
    : undefined;
}

function distance(a: QrPoint, b: QrPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Create a lazy decoder using the packaged, precompiled WebAssembly binary. */
export function createImageReader(
  loadWasm: () => Promise<Uint8Array>,
  rasterize: (input: Uint8Array, type?: string) => Promise<QrImageData>,
  rasterizeOtherFormats = false,
): ImageReader {
  let initialized: Promise<void> | undefined;
  function initialize(): Promise<void> {
    initialized ??= loadWasm()
      .then(async (wasmBinary) => {
        const overrides: ZXingModuleOverrides = {
          wasmBinary: new Uint8Array(wasmBinary).buffer,
        };
        await prepareZXingModule({ overrides, fireImmediately: true });
      })
      .catch((error: unknown) => {
        initialized = undefined;
        throw error;
      });
    return initialized;
  }

  return async (input) => {
    let pixels: QrImageData | undefined;
    let width: number;
    let height: number;
    if (input instanceof Uint8Array) {
      let dimensions: ReturnType<typeof imageSize> | undefined;
      try {
        dimensions = imageSize(input);
      } catch {
        // SVGs without explicit dimensions and other browser image types can
        // still be decoded by the platform rasterizer.
      }
      const type = dimensions?.type;
      if (
        !dimensions ||
        type === 'svg' ||
        (rasterizeOtherFormats &&
          !['png', 'jpg', 'jpeg', 'gif', 'bmp'].includes(type ?? ''))
      ) {
        pixels = await rasterize(input, type);
        ({ width, height } = pixels);
      } else {
        ({ width, height } = dimensions);
      }
    } else {
      pixels = input;
      ({ width, height } = input);
    }

    await initialize();
    const source = pixels
      ? {
          width,
          height,
          data: new Uint8ClampedArray(pixels.data),
          colorSpace: 'srgb' as const,
        }
      : (input as Uint8Array);
    const results = await readBarcodes(source, {
      formats: ['QRCode'],
      textMode: 'Plain',
    });
    const result = results.find(
      (item) => item.isValid && item.format === 'QRCode',
    );
    if (!result) {
      throw new NoQrCodeError(
        'No readable standard QR code was found in the image.',
      );
    }

    let extra: Record<string, unknown> = {};
    try {
      extra = JSON.parse(result.extra) as Record<string, unknown>;
    } catch {
      // Older decoder results expose version and error correction separately.
    }
    const version = Number(extra?.Version ?? result.version);
    if (!Number.isInteger(version) || version < 1 || version > 40) {
      throw new Error('The detected QR code version could not be determined.');
    }
    const { position } = result;
    return {
      text: result.text,
      bytes: new Uint8Array(result.bytes),
      metric: {
        version,
        modules: 17 + 4 * version,
        errorCorrectionLevel: correctionLevel(extra?.ECLevel ?? result.ecLevel),
        maskPattern: maskPattern(extra?.DataMask),
        widthPx: width,
        heightPx: height,
        symbolWidthPx:
          (distance(position.topLeft, position.topRight) +
            distance(position.bottomLeft, position.bottomRight)) /
          2,
        symbolHeightPx:
          (distance(position.topLeft, position.bottomLeft) +
            distance(position.topRight, position.bottomRight)) /
          2,
        position,
        rotation: result.rotation,
        isMirrored: result.isMirrored,
        isInverted: result.isInverted,
        payloadBytes: result.bytes.length,
        contentType: result.contentType,
        hasECI: result.hasECI,
        symbologyIdentifier: result.symbologyIdentifier,
        ...(result.sequenceSize >= 0
          ? {
              sequenceSize: result.sequenceSize,
              sequenceIndex: result.sequenceIndex,
              sequenceId: result.sequenceId,
            }
          : {}),
      },
    };
  };
}

export class NoQrCodeError extends Error {}
