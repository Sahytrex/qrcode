import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { initWasm, Resvg } from '@resvg/resvg-wasm';
import { createImageReader } from './image-reader.js';
import type { QrImageData } from './types.js';

const require = createRequire(import.meta.url);
let svgReady: Promise<void> | undefined;

async function rasterizeSvg(
  input: Uint8Array,
  type?: string,
): Promise<QrImageData> {
  const text = new TextDecoder().decode(input.subarray(0, 4096));
  if (type !== 'svg' && !/<svg[\s>]/i.test(text)) {
    throw new Error('Unsupported or invalid encoded image.');
  }

  svgReady ??= readFile(require.resolve('@resvg/resvg-wasm/index_bg.wasm'))
    .then((bytes) => initWasm(new Uint8Array(bytes)))
    .catch((error: unknown) => {
      svgReady = undefined;
      throw error;
    });
  await svgReady;
  const renderer = new Resvg(input, { background: 'white' });
  try {
    const rendered = renderer.render();
    try {
      return {
        width: rendered.width,
        height: rendered.height,
        data: new Uint8Array(rendered.pixels),
      };
    } finally {
      rendered.free();
    }
  } finally {
    renderer.free();
  }
}

export const nodeImageReader = createImageReader(
  () => readFile(require.resolve('zxing-wasm/reader/zxing_reader.wasm')),
  rasterizeSvg,
);
