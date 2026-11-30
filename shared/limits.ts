/**
 * Limits shared by the browser and the Worker.
 *
 * The 10 MB original-file limit is a browser-side check (the PDF itself never leaves the
 * browser). The Worker independently enforces its own limits on what it actually receives:
 * extracted text and, for scanned pages, bounded JPEG/PNG renders.
 */
export const MAX_FILE_BYTES = 10_000_000; // 10 MB, decimal: 10,000,000 bytes

export const LIMITS = {
  maxPages: 300,
  maxCharsPerPage: 30_000,
  maxTotalChars: 160_000,
  maxImages: 4,
  maxImageBytes: 1_000_000, // decoded bytes per rendered page image
  maxImageDimension: 2_000, // pixels, longest side
  maxBodyBytes: 6_000_000, // raw HTTP body bytes accepted by the Worker
  maxFileNameLength: 255,
} as const;

/** Minimum non-whitespace characters for a page to count as having a usable text layer. */
export const MIN_TEXT_CHARS_PER_PAGE = 40;
