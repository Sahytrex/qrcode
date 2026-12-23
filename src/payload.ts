import type { QRCodeSegment } from 'qrcode';
import type { QrBinary, QrPayload, QrSegment } from './types.js';

function isBinary(value: unknown): value is QrBinary {
  if (!ArrayBuffer.isView(value)) return false;
  const type = Object.prototype.toString.call(value);
  return (
    type === '[object Uint8Array]' || type === '[object Uint8ClampedArray]'
  );
}

function binarySegment(data: QrBinary): QRCodeSegment {
  if (data.length === 0) {
    throw new TypeError('QR code payload must not be empty.');
  }
  // Copy the bytes so later changes to the caller's buffer cannot change the payload.
  return { mode: 'byte', data: new Uint8Array(data) };
}

function normalizeSegment(segment: QrSegment): QRCodeSegment {
  if (typeof segment === 'string') {
    return { data: requireText(segment) };
  }
  if (!segment || typeof segment !== 'object') {
    throw new TypeError('Invalid QR code segment.');
  }
  switch (segment.mode) {
    case 'byte':
      if (typeof segment.data === 'string') {
        return binarySegment(new TextEncoder().encode(segment.data));
      }
      if (isBinary(segment.data)) {
        return binarySegment(segment.data);
      }
      break;
    case 'numeric': {
      const data =
        typeof segment.data === 'number' && Number.isSafeInteger(segment.data)
          ? String(segment.data)
          : segment.data;
      if (typeof data !== 'string' || !/^\d+$/.test(data)) {
        throw new TypeError(
          'Numeric QR code segments must contain decimal digits.',
        );
      }
      return { mode: 'numeric', data };
    }
    case 'alphanumeric':
    case 'kanji':
      return { mode: segment.mode, data: requireText(segment.data) };
    case undefined:
      if (isBinary(segment.data)) {
        return binarySegment(segment.data);
      }
      return { data: requireText(segment.data) };
  }
  throw new TypeError('Invalid QR code segment.');
}

function requireText(value: unknown): string {
  if (typeof value !== 'string' || value.length === 0) {
    throw new TypeError(
      'QR code payload must be non-empty text or binary data.',
    );
  }
  return value;
}

/** @internal Validate the public payload and convert it to encoder-compatible text or segments. */
export function normalizePayload(payload: QrPayload): string | QRCodeSegment[] {
  if (typeof payload === 'string') {
    return requireText(payload);
  }
  if (isBinary(payload)) {
    return [binarySegment(payload)];
  }
  if (Array.isArray(payload) && payload.length > 0) {
    return payload.map(normalizeSegment);
  }
  throw new TypeError(
    'QR code payload must be non-empty text, binary data, or segments.',
  );
}
