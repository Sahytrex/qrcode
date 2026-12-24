import { NoQrCodeError } from './image-reader.js';
import type { QrDecoded, QrImageData } from './types.js';

/** Options for scanning one QR code from a browser camera. */
export interface QrCameraOptions {
  /** Video constraints. Defaults to a preference for the rear camera. */
  video?: MediaTrackConstraints;
  /** Maximum time in milliseconds including permission and startup. Defaults to 30000. */
  timeoutMs?: number;
  /** Cancel the scan and release camera tracks. */
  signal?: AbortSignal;
}

export async function scanCamera(
  options: QrCameraOptions,
  read: (pixels: QrImageData) => Promise<QrDecoded>,
): Promise<QrDecoded> {
  const {
    video = { facingMode: 'environment' },
    timeoutMs = 30000,
    signal,
  } = options;
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 2147483647) {
    throw new RangeError('Invalid camera timeout.');
  }
  if (!globalThis.navigator?.mediaDevices?.getUserMedia) {
    throw new Error(
      'Camera access requires a supported browser on HTTPS or localhost.',
    );
  }
  const deadline = AbortSignal.timeout(timeoutMs);
  const stop = signal ? AbortSignal.any([signal, deadline]) : deadline;
  stop.throwIfAborted();
  const frame = document.createElement('video');
  frame.muted = true;
  frame.playsInline = true;
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Camera scanning requires a 2D canvas.');
  let stream: MediaStream | undefined;
  let cancel!: () => void;
  const cancelled = new Promise<never>((_, reject) => {
    cancel = () => reject(stop.reason);
    stop.addEventListener('abort', cancel, { once: true });
  });
  try {
    const opening = navigator.mediaDevices.getUserMedia({
      video,
      audio: false,
    });
    // A permission prompt can resolve after the caller has cancelled.
    stream = await Promise.race([
      opening.then((target) => {
        if (stop.aborted) target.getTracks().forEach((track) => track.stop());
        return target;
      }),
      cancelled,
    ]);
    frame.srcObject = stream;
    await Promise.race([frame.play(), cancelled]);
    while (true) {
      stop.throwIfAborted();
      if (!stream.active) throw new Error('Camera stream ended.');
      if (frame.videoWidth && frame.videoHeight) {
        if (
          canvas.width !== frame.videoWidth ||
          canvas.height !== frame.videoHeight
        ) {
          canvas.width = frame.videoWidth;
          canvas.height = frame.videoHeight;
        }
        context.drawImage(frame, 0, 0);
        try {
          return await Promise.race([
            read(context.getImageData(0, 0, canvas.width, canvas.height)),
            cancelled,
          ]);
        } catch (error) {
          if (!(error instanceof NoQrCodeError)) throw error;
        }
      }
      await Promise.race([
        new Promise((resolve) => setTimeout(resolve, 150)),
        cancelled,
      ]);
    }
  } finally {
    stop.removeEventListener('abort', cancel);
    stream?.getTracks().forEach((track) => track.stop());
    frame.srcObject = null;
  }
}
