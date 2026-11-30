export function formatBytes(bytes: number, locale: string): string {
  if (bytes < 1_000) return `${bytes} B`;
  const units = ['kB', 'MB'];
  let value = bytes / 1_000;
  let unit = units[0];
  if (value >= 1_000) {
    value /= 1_000;
    unit = units[1];
  }
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value)} ${unit}`;
}

/** Shows the exact number; adds the currency code when known (never guessed). */
export function formatAmount(value: number, currency: string | null, locale: string): string {
  const fractionDigits = Number.isInteger(value) ? 0 : 2;
  const number = new Intl.NumberFormat(locale, {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: 6,
  }).format(value);
  return currency ? `${number} ${currency}` : number;
}

/** Formats an ISO date for display without timezone shifts. */
export function formatIsoDate(iso: string, locale: string): string {
  const [year, month, day] = iso.split('-').map(Number);
  if (!year || !month || !day) return iso;
  return new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(
    new Date(Date.UTC(year, month - 1, day)),
  );
}

export function languageName(code: string, locale: string): string {
  try {
    const name = new Intl.DisplayNames([locale], { type: 'language' }).of(code);
    return name && name !== code ? `${name} (${code})` : code;
  } catch {
    return code;
  }
}

export function formatSeconds(ms: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: 1,
    minimumFractionDigits: 1,
  }).format(ms / 1_000);
}
