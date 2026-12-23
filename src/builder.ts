import QRCode, {
  type QRCodeRenderersOptions,
  type QRCodeSegment,
} from 'qrcode';
import { calculateMetric, resolveOptions } from './metrics.js';
import { normalizePayload } from './payload.js';
import type {
  QrFormat,
  QrMetric,
  QrMetricCallback,
  QrOptions,
  QrOutOptions,
  QrOutputCallback,
  QrPayload,
  QrResult,
} from './types.js';

function asError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}

/** @internal Attach an optional error-first callback to a result Promise. */
export function notifyOutput<T>(
  promise: Promise<QrResult<T>>,
  callback?: QrOutputCallback<T>,
): Promise<QrResult<T>> {
  if (callback) {
    void promise.then(
      ({ output, metric }) => callback(null, output, metric),
      (error: unknown) => callback(asError(error)),
    );
  }
  return promise;
}

/**
 * Configurable, fluent QR code generator shared by Node.js and browsers.
 * Create an independent builder with qrCode(), set the optional version and
 * payload, then call an asynchronous output or metric method. The builder
 * can be reused for multiple operations or a different payload.
 */
export class QrCodeBuilder {
  private content?: string | QRCodeSegment[];
  private version?: number;
  private explicitVersion = false;
  private readonly options: QrOptions;

  /**
   * Create a builder with persistent default options.
   * @param options - Encoding, rendering and print calculation defaults.
   */
  constructor(options: QrOptions = {}) {
    this.options = { ...options, color: options.color && { ...options.color } };
  }

  /**
   * Set a minimum or fixed QR code version. If omitted, the encoder chooses
   * a version automatically.
   * @param version - Integer QR version from 1 to 40.
   * @param explicit - When true, require this exact version. Defaults to false,
   * allowing the encoder to increase the version if the payload needs more space.
   * @returns This builder for further configuration.
   * @throws RangeError for a version outside the supported integer range.
   * @throws TypeError if explicit is not a boolean.
   * @remarks With a fixed version, output and metric Promises reject if the payload cannot fit.
   * @example
   * qrCode().setVersion(5, true).payload('Hello').svg();
   */
  setVersion(version: number, explicit = false): this {
    if (!Number.isInteger(version) || version < 1 || version > 40) {
      throw new RangeError('QR code version must be an integer from 1 to 40.');
    }
    if (typeof explicit !== 'boolean') {
      throw new TypeError('Explicit version must be a boolean.');
    }
    this.version = version;
    this.explicitVersion = explicit;
    return this;
  }

  /**
   * Assign the text, raw bytes or ordered encoding segments to encode.
   * @param content - A non-empty QR payload. Binary input is copied.
   * @returns This builder for further configuration.
   * @throws TypeError if the payload or a segment is empty or invalid.
   */
  payload(content: QrPayload): this {
    this.content = normalizePayload(content);
    return this;
  }

  /**
   * Calculate the required and actual QR versions, image dimensions and
   * recommended print size without rendering an image.
   * @param optionsOrCallback - Per-operation options or an error-first callback.
   * @param callback - Optional callback receiving (error, metric).
   * @returns A Promise resolving to the calculated metrics.
   * Rejects if the payload, version or options cannot be used.
   * @example
   * const metric = await qrCode().payload('Hello').metric({ dpi: 600 });
   */
  metric(
    optionsOrCallback: QrOptions | QrMetricCallback = {},
    callback?: QrMetricCallback,
  ): Promise<QrMetric> {
    const options =
      typeof optionsOrCallback === 'function' ? {} : optionsOrCallback;
    const done =
      typeof optionsOrCallback === 'function' ? optionsOrCallback : callback;
    const promise = this.calculate(options);

    if (done) {
      void promise.then(
        (metric) => done(null, metric),
        (error: unknown) => done(asError(error)),
      );
    }
    return promise;
  }

  /**
   * Render a QR code as an SVG document with pixel dimensions matching the metrics.
   * @param optionsOrCallback - Per-operation options or an error-first callback.
   * @param callback - Optional callback receiving (error, output, metric).
   * @returns A Promise resolving to the SVG string and corresponding metrics.
   * Rejects if encoding or rendering fails.
   * @example
   * const { output, metric } = await qrCode().payload('Hello').svg();
   */
  svg(
    optionsOrCallback: QrOptions | QrOutputCallback<string> = {},
    callback?: QrOutputCallback<string>,
  ): Promise<QrResult<string>> {
    const options =
      typeof optionsOrCallback === 'function' ? {} : optionsOrCallback;
    const done =
      typeof optionsOrCallback === 'function' ? optionsOrCallback : callback;
    return notifyOutput(this.render('svg', options), done);
  }

  /**
   * Render a QR code as PNG bytes. Browser rendering requires a canvas.
   * @param optionsOrCallback - Per-operation options or an error-first callback.
   * @param callback - Optional callback receiving (error, output, metric).
   * @returns A Promise resolving to a Uint8Array containing PNG bytes and
   * corresponding metrics. Rejects if encoding or rendering fails.
   */
  png(
    optionsOrCallback: QrOptions | QrOutputCallback<Uint8Array> = {},
    callback?: QrOutputCallback<Uint8Array>,
  ): Promise<QrResult<Uint8Array>> {
    const options =
      typeof optionsOrCallback === 'function' ? {} : optionsOrCallback;
    const done =
      typeof optionsOrCallback === 'function' ? optionsOrCallback : callback;
    return notifyOutput(this.render('png', options), done);
  }

  /**
   * Render PNG bytes using the builder defaults.
   * @param callback - Optional error-first callback receiving (error, output, metric).
   * @returns A Promise resolving to PNG bytes and corresponding metrics.
   * Rejects if encoding or rendering fails.
   */
  out(callback?: QrOutputCallback<Uint8Array>): Promise<QrResult<Uint8Array>>;
  /**
   * Render the configured payload as an SVG string.
   * @param options - Select SVG and optionally override builder options.
   * @param callback - Optional error-first callback receiving (error, output, metric).
   * @returns A Promise resolving to an SVG string and corresponding metrics.
   * Rejects if encoding or rendering fails.
   */
  out(
    options: QrOutOptions & { format: 'svg' },
    callback?: QrOutputCallback<string>,
  ): Promise<QrResult<string>>;
  /**
   * Render the configured payload as PNG bytes.
   * @param options - Select PNG (the default) and optionally override builder options.
   * @param callback - Optional error-first callback receiving (error, output, metric).
   * @returns A Promise resolving to PNG bytes and corresponding metrics.
   * Rejects if encoding or rendering fails.
   */
  out(
    options: QrOutOptions & { format?: 'png' },
    callback?: QrOutputCallback<Uint8Array>,
  ): Promise<QrResult<Uint8Array>>;
  /**
   * Render the configured payload in a dynamically selected image format.
   * @param options - Select SVG or PNG (the default) and override builder options.
   * @param callback - Optional error-first callback receiving (error, output, metric).
   * @returns A Promise resolving to an SVG string or PNG bytes and corresponding
   * metrics. Rejects if encoding or rendering fails.
   */
  out(
    options: QrOutOptions,
    callback?: QrOutputCallback<string | Uint8Array>,
  ): Promise<QrResult<string | Uint8Array>>;
  out(
    optionsOrCallback: QrOutOptions | QrOutputCallback<Uint8Array> = {},
    callback?:
      | QrOutputCallback<string>
      | QrOutputCallback<Uint8Array>
      | QrOutputCallback<string | Uint8Array>,
  ): Promise<QrResult<string | Uint8Array>> {
    if (typeof optionsOrCallback === 'function') {
      return this.png(optionsOrCallback);
    }
    const format = optionsOrCallback.format ?? 'png';
    return notifyOutput(
      this.render(format, optionsOrCallback),
      callback as QrOutputCallback<string | Uint8Array> | undefined,
    );
  }

  /**
   * Render an image as a native Blob with its MIME type. Useful for object URLs,
   * uploads and downloads in browsers and Node.js.
   * @param optionsOrCallback - Per-operation options, including format (PNG by
   * default), or an error-first callback.
   * @param callback - Optional callback receiving (error, output, metric).
   * @returns A Promise resolving to a Blob (image/png or image/svg+xml) and
   * corresponding metrics. Rejects if encoding or rendering fails.
   */
  blob(
    optionsOrCallback: QrOutOptions | QrOutputCallback<Blob> = {},
    callback?: QrOutputCallback<Blob>,
  ): Promise<QrResult<Blob>> {
    const options =
      typeof optionsOrCallback === 'function' ? {} : optionsOrCallback;
    const done =
      typeof optionsOrCallback === 'function' ? optionsOrCallback : callback;
    return notifyOutput(this.renderBlob(options), done);
  }

  private async renderBlob(options: QrOutOptions): Promise<QrResult<Blob>> {
    const format = options.format ?? 'png';
    const { output, metric } = await this.render(format, options);
    const content =
      typeof output === 'string' ? output : new Uint8Array(output);
    const type = format === 'svg' ? 'image/svg+xml' : 'image/png';
    return { output: new Blob([content], { type }), metric };
  }
  private prepare(overrides: QrOptions) {
    if (this.content === undefined) {
      throw new Error(
        'Set a QR code payload before requesting output or metrics.',
      );
    }
    const content = this.content;
    const options = resolveOptions({
      ...this.options,
      ...overrides,
      color: { ...this.options.color, ...overrides.color },
    });
    const encoding = {
      errorCorrectionLevel: options.errorCorrectionLevel,
      maskPattern: options.maskPattern,
    };
    const minimum = QRCode.create(content, encoding);
    const requested = this.explicitVersion
      ? this.version
      : Math.max(this.version ?? minimum.version, minimum.version);
    // Preserve automatic segmentation when the minimum version already fits.
    const version =
      this.explicitVersion || requested !== minimum.version
        ? requested
        : undefined;
    const symbol =
      version === undefined
        ? minimum
        : QRCode.create(content, { ...encoding, version });
    const metric = calculateMetric(
      symbol,
      Math.min(minimum.version, symbol.version),
      options,
    );
    const renderOptions: QRCodeRenderersOptions = {
      ...encoding,
      version,
      maskPattern: symbol.maskPattern,
      margin: options.margin,
      scale: options.scale,
      color: options.color,
    };
    return { content, metric, renderOptions };
  }

  private async calculate(options: QrOptions): Promise<QrMetric> {
    return this.prepare(options).metric;
  }

  private render(format: 'svg', options: QrOptions): Promise<QrResult<string>>;
  private render(
    format: 'png',
    options: QrOptions,
  ): Promise<QrResult<Uint8Array>>;
  private render(
    format: QrFormat,
    options: QrOptions,
  ): Promise<QrResult<string | Uint8Array>>;
  private async render(
    format: QrFormat,
    options: QrOptions,
  ): Promise<QrResult<string | Uint8Array>> {
    const { content, metric, renderOptions } = this.prepare(options);
    switch (format) {
      case 'svg': {
        const output = await QRCode.toString(content, {
          ...renderOptions,
          type: 'svg',
          width: metric.widthPx,
        });
        return { output, metric };
      }
      case 'png': {
        const dataUrl = await QRCode.toDataURL(content, renderOptions);
        const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
        const output = Uint8Array.from(atob(base64), (char) =>
          char.charCodeAt(0),
        );
        return { output, metric };
      }
      default:
        throw new RangeError('QR code output format must be svg or png.');
    }
  }
}
