import { LIMITS } from '../../shared/limits';

export type ImageCheck =
  { ok: true; width: number; height: number; bytes: number } | { ok: false; reason: string };

/** Enough base64 to cover the first ~48 KB, where PNG IHDR / JPEG SOF headers live. */
const HEADER_BASE64_CHARS = 65_536;

/**
 * Verifies that a page image really is the declared PNG/JPEG, and checks its decoded size and
 * pixel dimensions without decoding the whole image.
 */
export function inspectImage(base64: string, mimeType: 'image/jpeg' | 'image/png'): ImageCheck {
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  const bytes = (base64.length / 4) * 3 - padding;
  if (base64.length % 4 !== 0) return { ok: false, reason: 'invalid base64 length' };
  if (bytes > LIMITS.maxImageBytes) return { ok: false, reason: 'image too large' };

  const head = decodeBase64(base64.slice(0, HEADER_BASE64_CHARS));
  const size = mimeType === 'image/png' ? readPngSize(head) : readJpegSize(head);
  if (!size) return { ok: false, reason: 'image content does not match its type' };
  if (
    size.width < 1 ||
    size.height < 1 ||
    size.width > LIMITS.maxImageDimension ||
    size.height > LIMITS.maxImageDimension
  ) {
    return { ok: false, reason: 'image dimensions out of range' };
  }
  return { ok: true, ...size, bytes };
}

function decodeBase64(chunk: string): Uint8Array {
  const usable = chunk.slice(0, chunk.length - (chunk.length % 4));
  const binary = atob(usable);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

/**
 * Reads width and height from a PNG's mandatory leading IHDR chunk. This is a header structure
 * check only; it does not decode the image data or prove that the rest of the PNG stream is valid.
 */
function readPngSize(b: Uint8Array): { width: number; height: number } | null {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  // 8-byte signature + 4-byte length (13) + 4-byte "IHDR" type + 13-byte IHDR data + 4-byte CRC.
  if (b.length < 33 || signature.some((byte, i) => b[i] !== byte)) return null;
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (view.getUint32(8) !== 13) return null;
  if (b[12] !== 0x49 || b[13] !== 0x48 || b[14] !== 0x44 || b[15] !== 0x52) return null;
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

function readJpegSize(b: Uint8Array): { width: number; height: number } | null {
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let offset = 2;
  while (offset + 9 < b.length) {
    if (b[offset] !== 0xff) return null;
    const marker = b[offset + 1] ?? 0;
    if (marker === 0xff) {
      offset += 1; // fill byte
      continue;
    }
    const length = view.getUint16(offset + 2);
    const isStartOfFrame =
      marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isStartOfFrame) {
      return { height: view.getUint16(offset + 5), width: view.getUint16(offset + 7) };
    }
    offset += 2 + length;
  }
  return null;
}
