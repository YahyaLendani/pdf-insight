import { MIN_TEXT_CHARS_PER_PAGE } from '../../shared/limits';

/**
 * Pure layout reconstruction from PDF.js text items. Kept free of PDF.js imports so it can be
 * unit-tested with plain objects.
 */

export interface PositionedText {
  str: string;
  /** Left edge in PDF user space. */
  x: number;
  /** Baseline in PDF user space (grows upwards). */
  y: number;
  width: number;
  /** Approximate font size. */
  height: number;
}

interface Segment {
  x: number;
  endX: number;
  text: string;
}

interface Line {
  y: number;
  fontSize: number;
  segments: Segment[];
}

/**
 * Groups items into visual lines (top to bottom), joins items with sensible spacing, separates
 * table-like columns with " | ", and reads two-column blocks column by column.
 */
export function buildPageLines(items: PositionedText[], pageWidth: number): string[] {
  const lines = groupIntoLines(items.filter((item) => item.str.trim() !== ''));
  return reorderTwoColumnBlocks(lines, pageWidth).map((line) =>
    line.segments.map((segment) => segment.text.trim()).join(' | '),
  );
}

function groupIntoLines(items: PositionedText[]): Line[] {
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x);
  const lines: { y: number; fontSize: number; items: PositionedText[] }[] = [];
  for (const item of sorted) {
    const size = Math.max(item.height, 1);
    const current = lines.at(-1);
    if (
      current &&
      Math.abs(current.y - item.y) <= Math.max(2, 0.45 * Math.min(size, current.fontSize))
    ) {
      current.items.push(item);
      current.fontSize = Math.max(current.fontSize, size);
    } else {
      lines.push({ y: item.y, fontSize: size, items: [item] });
    }
  }
  return lines.map((line) => ({
    y: line.y,
    fontSize: line.fontSize,
    segments: toSegments([...line.items].sort((a, b) => a.x - b.x)),
  }));
}

function toSegments(items: PositionedText[]): Segment[] {
  const segments: Segment[] = [];
  for (const item of items) {
    const previous = segments.at(-1);
    const size = Math.max(item.height, 1);
    if (!previous) {
      segments.push({ x: item.x, endX: item.x + item.width, text: item.str });
      continue;
    }
    const gap = item.x - previous.endX;
    if (gap > 1.5 * size) {
      segments.push({ x: item.x, endX: item.x + item.width, text: item.str });
      continue;
    }
    const needsSpace = gap > 0.15 * size && !/\s$/.test(previous.text) && !/^\s/.test(item.str);
    previous.text += (needsSpace ? ' ' : '') + item.str;
    previous.endX = Math.max(previous.endX, item.x + item.width);
  }
  return segments;
}

/**
 * Two-column text (and side-by-side boxes) shares baselines across columns, so naive line
 * grouping would interleave them. A block is a run of lines that split into exactly a left part
 * and a right part starting near the same x around the page middle; such blocks are emitted
 * left column first. Tables (3+ columns) and full-width lines end a block.
 */
function reorderTwoColumnBlocks(lines: Line[], pageWidth: number): Line[] {
  const output: Line[] = [];
  let index = 0;
  while (index < lines.length) {
    const block = collectBlock(lines, index, pageWidth);
    if (block.twoPartLines >= 3) {
      const left: Line[] = [];
      const right: Line[] = [];
      for (const line of block.lines) {
        for (const segment of line.segments) {
          (segment.x >= block.rightX - 0.03 * pageWidth ? right : left).push({
            ...line,
            segments: [segment],
          });
        }
      }
      output.push(...left, ...right);
      index += block.lines.length;
    } else {
      const line = lines[index];
      if (line) output.push(line);
      index += 1;
    }
  }
  return output;
}

function collectBlock(lines: Line[], start: number, pageWidth: number) {
  const tolerance = 0.03 * pageWidth;
  const isTwoPart = (line: Line) => {
    const [first, second] = line.segments;
    return (
      line.segments.length === 2 &&
      first !== undefined &&
      second !== undefined &&
      first.x < 0.35 * pageWidth &&
      second.x >= 0.35 * pageWidth &&
      second.x <= 0.65 * pageWidth
    );
  };

  const firstLine = lines[start];
  if (!firstLine || !isTwoPart(firstLine))
    return { lines: [] as Line[], twoPartLines: 0, rightX: 0 };
  const rightX = firstLine.segments[1]?.x ?? 0;

  const block: Line[] = [firstLine];
  let twoPartLines = 1;
  for (let i = start + 1; i < lines.length; i += 1) {
    const line = lines[i];
    const previous = block.at(-1);
    if (!line || !previous) break;
    if (previous.y - line.y > 3 * Math.max(line.fontSize, previous.fontSize)) break;
    if (isTwoPart(line) && Math.abs((line.segments[1]?.x ?? 0) - rightX) <= tolerance) {
      block.push(line);
      twoPartLines += 1;
      continue;
    }
    const only = line.segments.length === 1 ? line.segments[0] : undefined;
    const fitsLeft = only !== undefined && only.endX < rightX - tolerance / 2;
    const fitsRight = only !== undefined && Math.abs(only.x - rightX) <= tolerance;
    if (fitsLeft || fitsRight) {
      block.push(line);
      continue;
    }
    break;
  }
  return { lines: block, twoPartLines, rightX };
}

/** Number of non-whitespace characters, used to judge text-layer coverage. */
export function countTextChars(items: PositionedText[]): number {
  return items.reduce((sum, item) => sum + item.str.replace(/\s/g, '').length, 0);
}

export type PageKind = 'text' | 'scanned' | 'blank';

/**
 * Sparse text + images = a scanned page that needs visual reading. Sparse text and no images is
 * either a genuinely blank page or a page with only a few words (sent as text).
 */
export function classifyPage(textChars: number, hasImages: boolean): PageKind {
  if (textChars >= MIN_TEXT_CHARS_PER_PAGE) return 'text';
  if (hasImages) return 'scanned';
  return textChars > 0 ? 'text' : 'blank';
}

/**
 * Conservative header/footer removal. A line among the first/last two lines of a page counts as
 * repeated when it appears on at least 60% of pages (and at least 3) once the page's own number
 * is masked, e.g. "ACME Sp. z o.o." or "Umowa 14/2026 - strona 3 z 11". Every other digit must
 * match exactly, so lines with varying totals, dates or amounts are never treated as repeated.
 * The first occurrence of each repeated line is kept, so only duplicates are removed.
 * `pages[i]` must hold the lines of page i + 1.
 */
export function removeRepeatedEdgeLines(pages: string[][]): string[][] {
  if (pages.length < 3) return pages;
  const keyOf = (line: string, pageNumber: number) =>
    line
      .replace(/\s+/g, ' ')
      .trim()
      .replace(new RegExp('(?<![\\d.,])' + String(pageNumber) + '(?!\\d|[.,]\\d)'), '#P');
  const edgeIndexes = (count: number) => {
    const indexes = new Set<number>();
    for (let i = 0; i < Math.min(2, count); i += 1) indexes.add(i);
    for (let i = Math.max(0, count - 2); i < count; i += 1) indexes.add(i);
    return indexes;
  };

  const counts = new Map<string, number>();
  pages.forEach((lines, index) => {
    const keys = new Set(
      [...edgeIndexes(lines.length)].map((i) => keyOf(lines[i] ?? '', index + 1)),
    );
    for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1);
  });
  const threshold = Math.max(3, Math.ceil(0.6 * pages.length));
  const repeated = new Set(
    [...counts].filter(([key, n]) => key !== '' && n >= threshold).map(([key]) => key),
  );

  const firstSeen = new Set<string>();
  return pages.map((lines, index) => {
    const edges = edgeIndexes(lines.length);
    return lines.filter((line, i) => {
      const key = keyOf(line, index + 1);
      if (!edges.has(i) || !repeated.has(key)) return true;
      if (!firstSeen.has(key)) {
        firstSeen.add(key);
        return true;
      }
      return false;
    });
  });
}
