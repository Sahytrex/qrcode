import { readFile, writeFile } from 'node:fs/promises';
import { nodeImageReader } from './node-reader.js';
import { extname } from 'node:path';
import { QrCodeBuilder, notifyOutput } from './builder.js';
import type {
  QrFormat,
  QrOptions,
  QrOutputCallback,
  QrResult,
} from './types.js';

export type * from './types.js';

/** Node.js filesystem output options, including per-operation QR settings. */
export interface QrSaveOptions extends QrOptions {
  /** Destination file path, absolute or relative to the current working directory. */
  path: string;
  /** Image format. Defaults to the destination's .png or .svg extension. */
  format?: QrFormat;
}

/** Node.js QR code builder with asynchronous filesystem saving. */
export class NodeQrCodeBuilder extends QrCodeBuilder {
  /** Create a Node.js builder with default encoding and rendering options. */
  constructor(options: QrOptions = {}) {
    super(options, nodeImageReader);
  }

  /**
   * Assign a local image file path, file URL, or Blob. The file is read
   * when decoding, metric calculation or rendering is requested.
   */
  override fromFile(file: string | URL | Blob): this {
    if (file instanceof Blob) {
      return super.fromFile(file);
    }
    const path = typeof file === 'string' ? file : new URL(file.href);
    return this.setImageSource(async () =>
      this.readImage(await readFile(path)),
    );
  }

  /** Assign an image URI, including local file URLs and HTTP(S) or data URIs. */
  override fromURI(uri: string | URL): this {
    const value = String(uri);
    if (/^file:/i.test(value)) {
      return this.fromFile(new URL(value));
    }
    return super.fromURI(value);
  }
  /**
   * Generate an SVG or PNG and write it to a file on the Node.js filesystem.
   * An existing destination file is overwritten.
   * @param options - Destination path or save options, including an optional
   * explicit image format and rendering overrides.
   * @param callback - Optional error-first callback receiving (error, output, metric).
   * @returns A Promise resolving to the destination path and corresponding metrics.
   * Rejects if encoding, rendering or file writing fails.
   * @example
   * await qrCode().payload('Hello').save({ path: 'code.png', scale: 8 });
   */
  save(
    options: string | QrSaveOptions,
    callback?: QrOutputCallback<string>,
  ): Promise<QrResult<string>> {
    return notifyOutput(this.saveFile(options), callback);
  }

  private async saveFile(
    options: string | QrSaveOptions,
  ): Promise<QrResult<string>> {
    const { path, format, ...renderOptions } =
      typeof options === 'string' ? { path: options } : options;
    const extension = extname(path).toLowerCase();
    const selectedFormat =
      format ??
      (extension === '.svg' ? 'svg' : extension === '.png' ? 'png' : undefined);
    if (!selectedFormat) {
      throw new RangeError(
        'Specify svg or png as the output format or file extension.',
      );
    }
    const { output, metric } = await this.out({
      ...renderOptions,
      format: selectedFormat,
    });
    await writeFile(path, output);
    return { output: path, metric };
  }
}

/**
 * Create an independent fluent QR code builder for Node.js.
 * Supports QR decoding, SVG, PNG, Blob, print metrics and filesystem saving.
 * @param options - Default encoding, rendering and print calculation settings.
 * @returns A new Node.js QR code builder.
 * @example
 * const { output, metric } = await qrCode({ dpi: 300 })
 *   .setVersion(2)
 *   .payload('Hello')
 *   .svg();
 */
export function qrCode(options: QrOptions = {}): NodeQrCodeBuilder {
  return new NodeQrCodeBuilder(options);
}
