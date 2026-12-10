import type { TextClause, TextSegment } from './types';

function trimRange(source: string, start: number, end: number): { start: number; end: number } {
  let s = start;
  let e = end;
  while (s < e && /\s/.test(source[s])) s++;
  while (e > s && /\s/.test(source[e - 1])) e--;
  return { start: s, end: e };
}

function splitClauses(source: string, sentStart: number, sentEnd: number): TextClause[] {
  const clauses: TextClause[] = [];
  let cursor = sentStart;

  for (let i = sentStart; i < sentEnd; i++) {
    const ch = source[i];
    const isSemicolonOrDash = ch === ';' || ch === '—' || ch === '–';
    const isClauseComma =
      ch === ',' &&
      i > sentStart &&
      i + 1 < sentEnd &&
      /\s/.test(source[i + 1]) &&
      !(/\d/.test(source[i - 1]) && /\d/.test(source[i + 1]));

    // Do not split short comma-separated noun lists like "Home, About, Contact"
    // unless the clause before or after looks multi-word with a verb/preposition or long.
    if (isSemicolonOrDash || (isClauseComma && shouldSplitOnComma(source, cursor, i, sentEnd))) {
      const trimmed = trimRange(source, cursor, i);
      if (trimmed.end > trimmed.start) {
        clauses.push({
          text: source.slice(trimmed.start, trimmed.end),
          start: trimmed.start,
          end: trimmed.end,
        });
      }
      cursor = i + 1;
    }
  }

  const tail = trimRange(source, cursor, sentEnd);
  if (tail.end > tail.start) {
    clauses.push({
      text: source.slice(tail.start, tail.end),
      start: tail.start,
      end: tail.end,
    });
  }

  return clauses;
}

function shouldSplitOnComma(source: string, start: number, commaIdx: number, sentEnd: number): boolean {
  const left = source.slice(start, commaIdx).trim();
  const rightSlice = source.slice(commaIdx + 1, sentEnd).trim();
  const leftWords = left.split(/\s+/).filter(Boolean);
  // If left side is 1-2 words and right side starts with another short noun or "and ", keep together as a list.
  if (leftWords.length <= 2 && /^(?:and\s+)?[a-z0-9-]+(?:\s*,|\s+and\s+|\s+pages?|$)/i.test(rightSlice)) {
    return false;
  }
  return leftWords.length >= 3 || /^(?:but|also|however|and\s+(?:we|i|you|need|want|add|no|don't)|plus|with|no\s+)/i.test(rightSlice);
}

/**
 * Segments the original request text into sentences and clauses while keeping exact
 * character offsets (start, end) into the unmodified original string.
 */
export function segmentText(original: string): TextSegment[] {
  if (!original) return [];

  const segments: TextSegment[] = [];
  let cursor = 0;

  for (let i = 0; i < original.length; i++) {
    const ch = original[i];
    const next = original[i + 1];

    const isNewline = ch === '\n' || ch === '\r';
    const isSentencePunct =
      (ch === '.' || ch === '!' || ch === '?') &&
      // Keep decimals like "2.5" or abbreviations like "Rs. 500" intact
      !(ch === '.' && i > 0 && /\d/.test(original[i - 1]) && next !== undefined && /\d/.test(next)) &&
      !(ch === '.' && /(?:Rs|Mr|Mrs|Dr|vs|etc|e\.g|i\.e)$/i.test(original.slice(Math.max(0, i - 4), i + 1).replace(/\.$/, ''))) &&
      (next === undefined || /\s/.test(next) || next === '"' || next === "'");

    if (isNewline) {
      const trimmed = trimRange(original, cursor, i);
      if (trimmed.end > trimmed.start) {
        segments.push({
          text: original.slice(trimmed.start, trimmed.end),
          start: trimmed.start,
          end: trimmed.end,
          clauses: splitClauses(original, trimmed.start, trimmed.end),
        });
      }
      cursor = i + 1;
    } else if (isSentencePunct) {
      let endIdx = i + 1;
      while (endIdx < original.length && (original[endIdx] === '.' || original[endIdx] === '!' || original[endIdx] === '?')) {
        endIdx++;
      }
      const trimmed = trimRange(original, cursor, endIdx);
      if (trimmed.end > trimmed.start) {
        segments.push({
          text: original.slice(trimmed.start, trimmed.end),
          start: trimmed.start,
          end: trimmed.end,
          clauses: splitClauses(original, trimmed.start, trimmed.end),
        });
      }
      cursor = endIdx;
      i = endIdx - 1;
    }
  }

  const tail = trimRange(original, cursor, original.length);
  if (tail.end > tail.start) {
    segments.push({
      text: original.slice(tail.start, tail.end),
      start: tail.start,
      end: tail.end,
      clauses: splitClauses(original, tail.start, tail.end),
    });
  }

  return segments;
}
