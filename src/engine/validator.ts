import type { Item } from './types';

function isValidSpan(originalRequest: string, quote: string | undefined, start: number | undefined, end: number | undefined): boolean {
  if (typeof quote !== 'string' || typeof start !== 'number' || typeof end !== 'number') {
    return false;
  }
  if (!Number.isInteger(start) || !Number.isInteger(end)) {
    return false;
  }
  if (start < 0 || end > originalRequest.length || start >= end) {
    return false;
  }
  return originalRequest.slice(start, end) === quote;
}

/**
 * EVIDENCE LOCK:
 * Every item with a quote must carry valid start/end offsets such that
 * originalRequest.slice(start, end) === quote exactly.
 * If validation fails, the item is downgraded to 'unclear' and flagged.
 * Missing items must have no quote or offsets.
 */
export function validateEvidence(item: Item, originalRequest: string): Item {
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
      const { quote: _q, start: _s, end: _e, secondaryQuote: _sq, secondaryStart: _ss, secondaryEnd: _se, ...rest } = item;
      return rest;
    }
    return item;
  }

  const hasQuote = item.quote !== undefined;
  const primaryValid = hasQuote && isValidSpan(originalRequest, item.quote, item.start, item.end);
  const hasSecondary = item.secondaryQuote !== undefined;
  const secondaryValid = !hasSecondary || isValidSpan(originalRequest, item.secondaryQuote, item.secondaryStart, item.secondaryEnd);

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

export function validateAllEvidence(items: Item[], originalRequest: string): Item[] {
  return items.map((item) => validateEvidence(item, originalRequest));
}
