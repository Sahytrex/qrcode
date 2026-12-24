/**
 * QR error correction level. L, M, Q and H represent low, medium, quartile
 * and high correction respectively. Higher correction improves recovery at
 * the cost of available payload capacity.
 */
export type QrErrorCorrectionLevel = 'L' | 'M' | 'Q' | 'H';

/** One of the eight QR mask patterns. Omit the option for automatic selection. */
export type QrMaskPattern = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** Supported image formats. SVG is vector-based; PNG is a raster image. */
export type QrFormat = 'svg' | 'png';

/**
 * Raw bytes to encode in byte mode. Node.js Buffer is supported because it
 * extends Uint8Array.
 */
export type QrBinary = Uint8Array | Uint8ClampedArray;

/**
 * A payload segment with an optional explicit encoding mode. A plain string
 * or a segment with an omitted mode lets the encoder select the mode.
 * Numeric data must contain decimal digits; numeric values must be safe integers.
 * Byte-mode strings are encoded as UTF-8, while binary data preserves each byte.
 *
 * @example
 * [{ mode: 'numeric', data: '12345' }, { mode: 'byte', data: 'Hello' }]
 */
export type QrSegment =
  | string
  | {
      /** Let the encoder choose the mode. */
      mode?: undefined;
      /** Non-empty text or raw bytes. */
      data: string | QrBinary;
    }
  | {
      /** Encode decimal digits. */
      mode: 'numeric';
      /** A digit string or a non-negative safe integer. */
      data: string | number;
    }
  | {
      /** Encode text using the specified mode; Kanji may fall back to byte mode. */
      mode: 'alphanumeric' | 'kanji';
      /** Non-empty text compatible with the selected mode. */
      data: string;
    }
  | {
      /** Encode UTF-8 text or raw binary bytes. */
      mode: 'byte';
      /** Non-empty text or raw bytes. */
      data: string | QrBinary;
    };

/**
 * Data to store in the QR code. Supply non-empty text, raw bytes or an ordered
 * list of non-empty encoding segments. Binary data is copied when the payload
 * is assigned.
 */
export type QrPayload = string | QrBinary | readonly QrSegment[];

/**
 * Encoding, rendering and print calculation options.
 * Factory options persist for the builder; operation options override them
 * for that operation only.
 */
export interface QrOptions {
  /**
   * Error correction level used to calculate the required version and encode data.
   * @default 'M'
   */
  errorCorrectionLevel?: QrErrorCorrectionLevel;
  /** Mask pattern from 0 to 7. Defaults to automatic selection by the encoder. */
  maskPattern?: QrMaskPattern;
  /**
   * Quiet zone on each side of the symbol, in modules. A non-negative integer.
   * Four modules are recommended for reliable scanning.
   * @default 4
   */
  margin?: number;
  /**
   * Positive integer number of pixels per module in the output image.
   * Determines pixel dimensions together with the version and margin.
   * @default 4
   */
  scale?: number;
  /**
   * Positive printer resolution in dots per inch. Used to calculate physical
   * dimensions and printing recommendations.
   * @remarks This is a calculation setting; it does not embed DPI metadata in the image.
   * @default 300
   */
  dpi?: number;
  /**
   * Minimum readable module size in millimeters for the intended scanner.
   * Increases the recommended print size when needed.
   * @default 0
   */
  minModuleSizeMm?: number;
  /** Dark and light module colors in hexadecimal RGB or RGBA notation. */
  color?: {
    /**
     * QR foreground color. Should be darker than the background.
     * @default '#000000ff'
     */
    dark?: string;
    /**
     * QR background and quiet zone color.
     * @default '#ffffffff'
     */
    light?: string;
  };
}

/**
 * Recommended printed-image dimensions at the selected DPI, including a
 * quiet zone of at least four modules and at least four printer dots per module.
 * The scanner's configured minimum module size may increase these dimensions.
 */
export interface QrPrintSize {
  /** Recommended width in printer dots (pixel width at the selected DPI). */
  widthPx: number;
  /** Recommended height in printer dots (pixel height at the selected DPI). */
  heightPx: number;
  /** Recommended physical width, including quiet zone, in millimeters. */
  widthMm: number;
  /** Recommended physical height, including quiet zone, in millimeters. */
  heightMm: number;
  /** Recommended integer number of printer dots per QR module. */
  dotsPerModule: number;
  /** Recommended quiet-zone width on each side, measured in modules. */
  quietZone: number;
}

/**
 * Encoding and image-size information for a configured QR code.
 * Includes both the generated image dimensions and a print-size recommendation.
 * All width and height measurements include the applicable quiet zone.
 */
export interface QrMetric {
  /** Smallest version selected by the encoder for the payload and correction level. */
  minVersion: number;
  /** Actual version used for generation, from 1 to 40. */
  version: number;
  /** Number of modules on each side of the symbol, excluding the quiet zone. */
  modules: number;
  /** Configured quiet-zone width on each side, measured in modules. */
  quietZone: number;
  /** Number of output pixels per module. */
  pixelsPerModule: number;
  /** Configured print resolution in dots per inch for the physical size calculation. */
  dpi: number;
  /** Generated image width in pixels, including the configured quiet zone. */
  widthPx: number;
  /** Generated image height in pixels, including the configured quiet zone. */
  heightPx: number;
  /** Physical image width in millimeters at the configured DPI. */
  widthMm: number;
  /** Physical image height in millimeters at the configured DPI. */
  heightMm: number;
  /** Physical size of one generated QR module in millimeters at the configured DPI. */
  moduleSizeMm: number;
  /** Error correction level used to encode the payload. */
  errorCorrectionLevel: QrErrorCorrectionLevel;
  /** Mask pattern chosen by the encoder or explicitly requested. */
  maskPattern: QrMaskPattern | undefined;
  /** Print dimensions recommended for the selected version, DPI and scanner module size. */
  recommendedPrintSize: QrPrintSize;
  /** Original symbol metrics when the builder was initialized from an image. */
  source?: QrSourceMetric;
}

/**
 * Result of an output operation, containing its generated value and metrics.
 * @template T - Output representation, such as an SVG string, PNG bytes,
 * a Blob, or the saved file path.
 */
export interface QrResult<T> {
  /** The generated output or saved file path, depending on the operation. */
  output: T;
  /** Metrics calculated using the same options as the output. */
  metric: QrMetric;
}

/** Per-operation encoding, rendering and format options for out() and blob(). */
export interface QrOutOptions extends QrOptions {
  /**
   * Image format to generate.
   * @default 'png'
   */
  format?: QrFormat;
}

/**
 * Optional Node-style callback for output operations. The operation also
 * returns a Promise.
 * @template T - Output representation delivered on success.
 * @param error - Error if generation or saving fails, otherwise null.
 * @param output - Generated value on success; undefined on failure.
 * @param metric - Corresponding QR metrics on success; undefined on failure.
 */
export type QrOutputCallback<T> = (
  error: Error | null,
  output?: T,
  metric?: QrMetric,
) => void;

/**
 * Optional callback for a metric calculation. The operation also returns a Promise.
 * @param error - Error if calculation fails, otherwise null.
 * @param metric - Calculated metrics on success; undefined on failure.
 */
export type QrMetricCallback = (error: Error | null, metric?: QrMetric) => void;

/** RGBA image pixels, with exactly four bytes per pixel in row-major order. */
export interface QrImageData {
  /** Source image width in pixels. */
  width: number;
  /** Source image height in pixels. */
  height: number;
  /** RGBA pixels, including alpha. */
  data: QrBinary;
}

/** Encoded image bytes, including Node.js Buffer and ArrayBuffer. */
export type QrImageBuffer = QrBinary | ArrayBuffer;

/** Image input supported in both Node.js and browsers, including SVG markup. */
export type QrImageSource = QrImageData | Blob | string;

/** Pixel coordinates of a detected symbol corner in the source image. */
export interface QrPoint {
  /** Horizontal coordinate. */
  x: number;
  /** Vertical coordinate. */
  y: number;
}

/** Detected corners of the QR symbol, excluding its quiet zone. */
export interface QrPosition {
  /** Top-left symbol corner. */
  topLeft: QrPoint;
  /** Top-right symbol corner. */
  topRight: QrPoint;
  /** Bottom-right symbol corner. */
  bottomRight: QrPoint;
  /** Bottom-left symbol corner. */
  bottomLeft: QrPoint;
}

/** Original QR symbol information recovered from an input image. */
export interface QrSourceMetric {
  /** Version of the detected standard QR Code, from 1 to 40. */
  version: number;
  /** Module count on each side of the detected symbol. */
  modules: number;
  /** Error correction level of the detected symbol, if available. */
  errorCorrectionLevel?: QrErrorCorrectionLevel;
  /** Mask pattern of the detected symbol, if available. */
  maskPattern?: QrMaskPattern;
  /** Input image width in pixels; SVG uses rasterized dimensions. */
  widthPx: number;
  /** Input image height in pixels; SVG uses rasterized dimensions. */
  heightPx: number;
  /** Estimated symbol width in pixels (average of opposite detected edges). */
  symbolWidthPx: number;
  /** Estimated symbol height in pixels (average of opposite detected edges). */
  symbolHeightPx: number;
  /** Detected QR symbol corners, in source image coordinates. */
  position: QrPosition;
  /** Rotation of the detected symbol, in degrees. */
  rotation: number;
  /** Whether the detected symbol was mirrored. */
  isMirrored: boolean;
  /** Whether the detected symbol has reversed light and dark modules. */
  isInverted: boolean;
  /** Number of decoded raw payload bytes. */
  payloadBytes: number;
  /** Content classification reported by the decoder. */
  contentType: 'Text' | 'Binary' | 'Mixed' | 'GS1' | 'ISO15434' | 'UnknownECI';
  /** Whether the original symbol contains an Extended Channel Interpretation tag. */
  hasECI: boolean;
  /** Symbology identifier reported by the decoder. */
  symbologyIdentifier: string;
  /** Number of symbols in a structured-append sequence, if applicable. */
  sequenceSize?: number;
  /** Zero-based symbol index in a structured-append sequence, if applicable. */
  sequenceIndex?: number;
  /** Identifier associated with the structured-append sequence. */
  sequenceId?: string;
}

/** Payload and original symbol information returned by decode(). */
export interface QrDecoded {
  /** Decoded human-readable text, using the character interpretation of the decoder. */
  text: string;
  /** Original decoded payload bytes, without character-set conversion. */
  bytes: Uint8Array;
  /** Observed metrics for the original symbol and image. */
  metric: QrSourceMetric;
}

/**
 * Error-first callback for decoding an existing QR code.
 * @param error - Error if the source could not be read, otherwise null.
 * @param result - Decoded text, bytes and original metrics on success.
 */
export type QrDecodeCallback = (
  error: Error | null,
  result?: QrDecoded,
) => void;
