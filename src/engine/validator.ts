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

/**
 * Finds exact substring offsets for a candidate quote (used by AI suggestion validation).
 * Returns null if the quote does not appear verbatim in sourceText.
 */
export function findExactQuoteOffsets(
  quote: string,
  sourceText: string,
): { start: number; end: number; quote: string } | null {
  if (typeof quote !== 'string' || quote.length === 0 || !sourceText) {
    return null;
  }
  const start = sourceText.indexOf(quote);
  if (start === -1) {
    return null;
  }
  const end = start + quote.length;
  if (sourceText.slice(start, end) !== quote) {
    return null;
  }
  return { start, end, quote };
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
