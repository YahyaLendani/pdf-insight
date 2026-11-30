/**
 * Source-grounding check for monetary values: does the number appear verbatim (in any common
 * Polish or English formatting) in the text of the page the model cited? A miss does not prove
 * the value is wrong (it may be written out in words or be on a scanned page), so the result is
 * surfaced as a warning rather than silently dropping data.
 */
export function amountAppearsInText(value: number, text: string): boolean {
  // NBSP, narrow NBSP and thin space are common thousands separators in Polish documents.
  const normalized = text.replace(/[\u00a0\u202f\u2009]/g, ' ');
  // PDF line wrapping can split a grouped number ("295\n200,00 zł"). The joined variant is
  // checked in addition to the original, so a value at the start of a line that follows a
  // number still matches.
  const variants = [normalized, normalized.replace(/(\d)\n(?=\d)/g, '$1 ')];
  return formatCandidates(value).some((candidate) =>
    variants.some((variant) => containsNumber(variant, candidate)),
  );
}

/** All spellings we accept for a value: 68080.5 -> "68 080,50", "68080.50", "68,080.50", ... */
export function formatCandidates(value: number): string[] {
  const absolute = Math.abs(value);
  const cents = Math.round(absolute * 100);
  const integerPart = Math.floor(cents / 100).toString();
  const fraction = (cents % 100).toString().padStart(2, '0');
  const hasFraction = fraction !== '00';

  const groupings = [
    integerPart,
    groupThousands(integerPart, ' '),
    groupThousands(integerPart, ','),
    groupThousands(integerPart, '.'),
    groupThousands(integerPart, "'"),
  ];
  const candidates = new Set<string>();
  for (const grouped of groupings) {
    const separators = grouped.includes(',') ? ['.'] : grouped.includes('.') ? [','] : [',', '.'];
    for (const decimalSeparator of separators) {
      candidates.add(`${grouped}${decimalSeparator}${fraction}`);
      if (hasFraction && fraction.endsWith('0')) {
        candidates.add(`${grouped}${decimalSeparator}${fraction[0]}`);
      }
    }
    if (!hasFraction) candidates.add(grouped);
  }
  return [...candidates];
}

function groupThousands(integerPart: string, separator: string): string {
  return integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, separator);
}

/** Substring match that refuses to match inside a longer number (e.g. "1 PLN" inside "11 PLN"). */
function containsNumber(text: string, candidate: string): boolean {
  let index = text.indexOf(candidate);
  while (index !== -1) {
    const before = text[index - 1] ?? '';
    const after = text.slice(index + candidate.length, index + candidate.length + 2);
    const digitBefore =
      /\d/.test(before) || /\d[ .,']$/.test(text.slice(Math.max(0, index - 2), index));
    const digitAfter =
      /^\d/.test(after) ||
      /^[.,']\d/.test(after) ||
      /^ \d{3}/.test(text.slice(index + candidate.length, index + candidate.length + 4));
    if (!digitBefore && !digitAfter) return true;
    index = text.indexOf(candidate, index + 1);
  }
  return false;
}
