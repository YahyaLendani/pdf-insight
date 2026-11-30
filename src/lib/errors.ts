import type { ApiErrorCode } from '../../shared/schema';

/** Errors detected in the browser, before or after talking to the API. */
export const CLIENT_ERROR_CODES = [
  'EMPTY_FILE',
  'FILE_TOO_LARGE',
  'NOT_PDF',
  'PASSWORD_PROTECTED',
  'INVALID_PDF',
  'UNREADABLE_PDF',
  'DOCUMENT_TOO_LONG',
  'OCR_REQUIRED',
  'EMPTY_DOCUMENT',
  'NETWORK_ERROR',
  'CLIENT_TIMEOUT',
  'INVALID_RESPONSE',
  'HTTP_ERROR',
  'CONFIG_MISSING',
] as const;
export type ClientErrorCode = (typeof CLIENT_ERROR_CODES)[number];
export type ErrorCode = ClientErrorCode | ApiErrorCode;

/** An error that carries a user-facing code; the UI localizes the message. */
export class AppError extends Error {
  readonly code: ErrorCode;
  constructor(code: ErrorCode) {
    super(code);
    this.name = 'AppError';
    this.code = code;
  }
}

/** File-level problems: the remedy is choosing another file, not retrying. */
const FILE_ERRORS = new Set<ErrorCode>([
  'EMPTY_FILE',
  'FILE_TOO_LARGE',
  'NOT_PDF',
  'PASSWORD_PROTECTED',
  'INVALID_PDF',
  'UNREADABLE_PDF',
  'DOCUMENT_TOO_LONG',
  'OCR_REQUIRED',
  'EMPTY_DOCUMENT',
  'INSUFFICIENT_CONTENT',
]);

export function isFileError(code: ErrorCode): boolean {
  return FILE_ERRORS.has(code);
}
