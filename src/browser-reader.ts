import readerWasm from 'zxing-wasm/reader/zxing_reader.wasm';
import { createImageReader } from './image-reader.js';
import type { QrImageData } from './types.js';

/** Browser image sources that can be sampled using a canvas. */
export type BrowserQrImage =
  HTMLImageElement | HTMLCanvasElement | ImageBitmap | OffscreenCanvas;

export async function rasterizeBrowserImage(
  image: BrowserQrImage,
): Promise<QrImageData> {
  if (
    typeof HTMLImageElement !== 'undefined' &&
    image instanceof HTMLImageElement
  ) {
    await image.decode();
  }
  const width = 'naturalWidth' in image ? image.naturalWidth : image.width;
  const height = 'naturalHeight' in image ? image.naturalHeight : image.height;
  if (!width || !height) {
    throw new Error('The browser image has no readable dimensions.');
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('A 2D canvas context is required to read this image.');
  }
  context.fillStyle = 'white';
  context.fillRect(0, 0, width, height);
  context.drawImage(image, 0, 0);
  return context.getImageData(0, 0, width, height);
}

async function rasterizeEncoded(
  input: Uint8Array,
  type?: string,
): Promise<QrImageData> {
  const isSvg =
    type === 'svg' ||
    /<svg[\s>]/i.test(new TextDecoder().decode(input.subarray(0, 4096)));
  const blob = new Blob([new Uint8Array(input)], {
    type: isSvg ? 'image/svg+xml' : '',
  });
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    return await rasterizeBrowserImage(image);
  } finally {
    URL.revokeObjectURL(url);
  }
}

// esbuild embeds the binary loader's Uint8Array in both browser distributions.
export const browserImageReader = createImageReader(
  async () => readerWasm as unknown as Uint8Array,
  rasterizeEncoded,
  true,
);
