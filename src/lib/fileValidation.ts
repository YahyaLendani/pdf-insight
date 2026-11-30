import { MAX_FILE_BYTES } from '../../shared/limits';

export type FileValidationError = 'EMPTY_FILE' | 'FILE_TOO_LARGE' | 'NOT_PDF';

/**
 * Cheap checks before any parsing: size, then the "%PDF-" signature near the start of the file.
 * MIME type can be empty and an extension can lie, so neither is trusted on its own.
 */
export async function validatePdfFile(
  file: Blob & { name: string },
): Promise<FileValidationError | null> {
  if (file.size === 0) return 'EMPTY_FILE';
  if (file.size > MAX_FILE_BYTES) return 'FILE_TOO_LARGE';

  const looksLikePdfByName = /\.pdf$/i.test(file.name);
  const looksLikePdfByType = file.type === '' || file.type === 'application/pdf';
  if (!looksLikePdfByName && file.type !== 'application/pdf') return 'NOT_PDF';
  if (!looksLikePdfByType) return 'NOT_PDF';

  const head = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
  return hasPdfSignature(head) ? null : 'NOT_PDF';
}

/** The PDF spec allows junk before the header; readers accept it within the first 1024 bytes. */
export function hasPdfSignature(bytes: Uint8Array): boolean {
  const signature = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-
  for (let i = 0; i + signature.length <= bytes.length; i += 1) {
    if (signature.every((byte, j) => bytes[i + j] === byte)) return true;
  }
  return false;
}
