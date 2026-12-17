import type { Item } from './types';

function isValidSpan(
  sourceText: string,
  quote: string | undefined,
  start: number | undefined,
  end: number | undefined,
): boolean {
  if (typeof quote !== 'string' || typeof start !== 'number' || typeof end !== 'number') {
    return false;
  }
  if (!Number.isInteger(start) || !Number.isInteger(end)) {
    return false;
  }
  if (start < 0 || end > sourceText.length || start >= end) {
    return false;
  }
  return sourceText.slice(start, end) === quote;
}

function normalizeChar(ch: string): string {
  if (ch === '\u2018' || ch === '\u2019' || ch === '\u02BC') return "'";
  if (ch === '\u201C' || ch === '\u201D') return '"';
  if (ch === '\u2013' || ch === '\u2014') return '-';
  return ch.toLowerCase();
}

function normalizeForQuoteMatch(input: string): {
  norm: string;
  origStart: number[];
  origEnd: number[];
} {
  const chars: string[] = [];
  const origStart: number[] = [];
  const origEnd: number[] = [];
  let inWhitespace = true; // skip leading whitespace

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      if (!inWhitespace) {
        chars.push(' ');
        origStart.push(i);
        origEnd.push(i + 1);
        inWhitespace = true;
      } else if (chars.length > 0 && chars[chars.length - 1] === ' ') {
        origEnd[origEnd.length - 1] = i + 1;
      }
      continue;
    }

    inWhitespace = false;
    chars.push(normalizeChar(ch));
    origStart.push(i);
    origEnd.push(i + 1);
  }

  // Strip trailing single space if present
  if (chars.length > 0 && chars[chars.length - 1] === ' ') {
    chars.pop();
    origStart.pop();
    origEnd.pop();
  }

  return {
    norm: chars.join(''),
    origStart,
    origEnd,
  };
}

/**
 * Finds exact substring offsets for a candidate quote (used by AI suggestion validation).
 * Matches strictly on original text first; if not found, falls back to whitespace-normalised,
 * curly/straight-quote normalised, and case-insensitive matching that maps back to the
 * exact original span and offsets in sourceText (so the displayed quote is always original text).
 * Returns null if no match exists.
 */
export function findExactQuoteOffsets(
  quote: string,
  sourceText: string,
): { start: number; end: number; quote: string } | null {
  if (typeof quote !== 'string' || quote.length === 0 || !sourceText) {
    return null;
  }

  // 1. Exact match on original text
  const exactStart = sourceText.indexOf(quote);
  if (exactStart !== -1) {
    const exactEnd = exactStart + quote.length;
    if (sourceText.slice(exactStart, exactEnd) === quote) {
      return { start: exactStart, end: exactEnd, quote };
    }
  }

  // 2. Fallback: whitespace-normalised, curly-quote-normalised, case-insensitive match
  const { norm: normQuote } = normalizeForQuoteMatch(quote);
  if (normQuote.length === 0) {
    return null;
  }

  const { norm: normSource, origStart, origEnd } = normalizeForQuoteMatch(sourceText);
  const matchIdx = normSource.indexOf(normQuote);
  if (matchIdx === -1) {
    return null;
  }

  const start = origStart[matchIdx];
  const end = origEnd[matchIdx + normQuote.length - 1];
  if (typeof start !== 'number' || typeof end !== 'number' || start >= end) {
    return null;
  }

  const originalQuote = sourceText.slice(start, end);
  if (!originalQuote) {
    return null;
  }

  return { start, end, quote: originalQuote };
}

/**
 * EVIDENCE LOCK:
 * Every item with a quote must carry valid start/end offsets such that
 * sourceText.slice(start, end) === quote exactly (where sourceText is the original
 * request or the specific client reply identified by sourceId).
 * If validation fails, the item is downgraded to 'unclear' and flagged.
 * Missing items must have no quote or offsets.
 */
export function validateEvidence(
  item: Item,
  originalRequest: string,
  sourcesMap?: Record<string, string>,
): Item {
  if (item.source === 'user') {
    return item;
  }

  if (item.status === 'missing') {
    if (
      item.quote !== undefined ||
      item.start !== undefined ||
      item.end !== undefined ||
      item.secondaryQuote !== undefined
    ) {
      const {
        quote: _q,
        start: _s,
        end: _e,
        secondaryQuote: _sq,
        secondaryStart: _ss,
        secondaryEnd: _se,
        ...rest
      } = item;
      return rest;
    }
    return item;
  }

  const primarySourceText =
    (sourcesMap && item.sourceId ? sourcesMap[item.sourceId] : undefined) ?? originalRequest;
  const secondarySourceKey = item.secondarySourceId ?? item.sourceId;
  const secondarySourceText =
    (sourcesMap && secondarySourceKey ? sourcesMap[secondarySourceKey] : undefined) ??
    originalRequest;

  const hasQuote = item.quote !== undefined;
  const primaryValid =
    hasQuote && isValidSpan(primarySourceText, item.quote, item.start, item.end);
  const hasSecondary = item.secondaryQuote !== undefined;
  const secondaryValid =
    !hasSecondary ||
    isValidSpan(
      secondarySourceText,
      item.secondaryQuote,
      item.secondaryStart,
      item.secondaryEnd,
    );

  if (!hasQuote || !primaryValid || !secondaryValid) {
    return {
      ...item,
      status: 'unclear',
      evidenceFlag: true,
      reason: `${item.reason} [Evidence lock warning: quoted span did not match exact source text.]`,
    };
  }

  return item;
}

export function validateAllEvidence(
  items: Item[],
  originalRequest: string,
  sourcesMap?: Record<string, string>,
): Item[] {
  return items.map((item) => validateEvidence(item, originalRequest, sourcesMap));
}
