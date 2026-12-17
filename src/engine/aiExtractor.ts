import { buildBrief } from './analyze';
import type {
  AiSuggestion,
  BriefSection,
  Category,
  ChecklistItem,
  DecisionItem,
  DecisionKey,
  Item,
  QuestionItem,
} from './types';
import { findExactQuoteOffsets, validateAllEvidence, validateEvidence } from './validator';

export interface RawAiItem {
  category?: unknown;
  title?: unknown;
  label?: unknown;
  name?: unknown;
  status?: unknown;
  quote?: unknown;
  evidence?: unknown;
  text?: unknown;
  reason?: unknown;
  explanation?: unknown;
  note?: unknown;
  decisionKey?: unknown;
}

const VALID_CATEGORIES = new Set<Category>([
  'deliverables',
  'features',
  'constraints',
  'dates',
  'responsibilities',
  'vague',
  'open_decisions',
]);

const CATEGORY_ALIASES: Record<string, Category> = {
  deliverable: 'deliverables',
  deliverables: 'deliverables',
  feature: 'features',
  features: 'features',
  constraint: 'constraints',
  constraints: 'constraints',
  budget: 'constraints',
  platform: 'constraints',
  technology: 'constraints',
  date: 'dates',
  dates: 'dates',
  timeline: 'dates',
  deadline: 'dates',
  deadlines: 'dates',
  responsibility: 'responsibilities',
  responsibilities: 'responsibilities',
  vague: 'vague',
  'vague wording': 'vague',
  vague_wording: 'vague',
  ambiguity: 'vague',
  open_decision: 'open_decisions',
  'open decision': 'open_decisions',
  open_decisions: 'open_decisions',
  'open decisions': 'open_decisions',
  missing: 'open_decisions',
};

const VALID_DECISION_KEYS = new Set<DecisionKey>([
  'purpose_goal',
  'target_audience',
  'pages_scope',
  'key_features',
  'content_provider',
  'design_branding',
  'deadline',
  'budget',
  'technology_hosting',
  'definition_of_done',
  'revisions',
]);

function normalizeText(s: string): string {
  return s.toLowerCase().replace(/[^\w]+/g, ' ').trim();
}

function normalizeCategory(raw: unknown): Category {
  if (typeof raw !== 'string') return 'open_decisions';
  const lower = raw.trim().toLowerCase();
  if (VALID_CATEGORIES.has(lower as Category)) return lower as Category;
  return CATEGORY_ALIASES[lower] ?? 'open_decisions';
}

function normalizeStatus(raw: unknown): 'confirmed' | 'unclear' {
  if (typeof raw !== 'string') return 'confirmed';
  const lower = raw.trim().toLowerCase();
  if (lower === 'unclear' || lower === 'vague' || lower === 'ambiguous') {
    return 'unclear';
  }
  return 'confirmed';
}

function firstNonEmptyString(...values: unknown[]): string {
  for (const val of values) {
    if (typeof val === 'string' && val.trim().length > 0) {
      return val;
    }
  }
  return '';
}

function parseTolerantJsonString(rawText: string): unknown {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const firstObj = cleaned.indexOf('{');
    const lastObj = cleaned.lastIndexOf('}');
    const firstArr = cleaned.indexOf('[');
    const lastArr = cleaned.lastIndexOf(']');

    const candidates: string[] = [];
    if (firstObj !== -1 && lastObj > firstObj) {
      candidates.push(cleaned.slice(firstObj, lastObj + 1));
    }
    if (firstArr !== -1 && lastArr > firstArr) {
      candidates.push(cleaned.slice(firstArr, lastArr + 1));
    }
    candidates.sort((a, b) => cleaned.indexOf(a) - cleaned.indexOf(b));

    for (const candidate of candidates) {
      try {
        return JSON.parse(candidate);
      } catch {
        // continue
      }
    }
    throw new Error(AI_BAD_FORMAT_FRIENDLY_MESSAGE);
  }
}

export function unwrapAiItemsArray(payload: unknown): unknown[] | null {
  let parsed = payload;
  if (typeof payload === 'string') {
    parsed = parseTolerantJsonString(payload);
  }

  if (Array.isArray(parsed)) {
    return parsed;
  }
  if (!parsed || typeof parsed !== 'object') {
    return null;
  }
  const obj = parsed as Record<string, unknown>;
  for (const key of ['items', 'suggestions', 'results', 'findings']) {
    if (Array.isArray(obj[key])) {
      return obj[key] as unknown[];
    }
  }
  return null;
}

function isDuplicateOfExisting(
  candidate: { category: Category; quote: string; start: number; end: number },
  existingItems: Item[],
): boolean {
  const normQuote = normalizeText(candidate.quote);
  return existingItems.some((it) => {
    if (it.status === 'missing') return false;
    if (it.category !== candidate.category) return false;
    const existingQuote = normalizeText(it.quote ?? '');
    if (existingQuote && existingQuote === normQuote) {
      return true;
    }
    if (typeof it.start === 'number' && typeof it.end === 'number') {
      const overlap = Math.min(it.end, candidate.end) - Math.max(it.start, candidate.start);
      const maxLen = Math.max(it.end - it.start, candidate.end - candidate.start);
      if (overlap > 0 && maxLen > 0 && overlap >= maxLen * 0.8) {
        return true;
      }
    }
    return false;
  });
}

export interface AiDiagnostics {
  rawCount: number;
  parsedCount: number;
  skippedDuplicates: number;
  rejectedCount: number;
  rejectedReasons: string[];
  shownCount: number;
  summaryText: string;
}

export interface AiProcessingResult {
  suggestions: AiSuggestion[];
  rejectedCount: number;
  skippedDuplicates: number;
  emptyResult: boolean;
  diagnostics: AiDiagnostics;
}

function buildDiagnosticsSummary(d: Omit<AiDiagnostics, 'summaryText'>): string {
  const itemWord = d.rawCount === 1 ? 'item' : 'items';
  const dupWord = d.skippedDuplicates === 1 ? 'duplicate' : 'duplicates';
  const reasonNote =
    d.rejectedCount > 0 && d.rejectedReasons.length > 0
      ? ` (${d.rejectedReasons.join(', ')})`
      : '';
  return `AI returned ${d.rawCount} ${itemWord}: ${d.skippedDuplicates} ${dupWord} skipped, ${d.rejectedCount} rejected${reasonNote}, ${d.shownCount} shown.`;
}

/**
 * Parses raw AI JSON response tolerantly (bare arrays, fenced JSON, prose around JSON,
 * alternate keys items/suggestions/results/findings, alternate field names quote/evidence/text)
 * and runs every candidate through the Evidence Lock: exact match on original first,
 * falling back to whitespace/curly-quote/case-insensitive match mapped back to original offsets.
 */
export function processAiResponse(
  rawPayload: unknown,
  sourceText: string,
  sourceId: string,
  existingItems: Item[],
): AiProcessingResult {
  const serverDiag =
    rawPayload && typeof rawPayload === 'object' && !Array.isArray(rawPayload)
      ? (rawPayload as { diagnostics?: { rawCount?: unknown } }).diagnostics
      : undefined;
  const rawItems = unwrapAiItemsArray(rawPayload);
  if (!rawItems) {
    throw new Error(AI_BAD_FORMAT_FRIENDLY_MESSAGE);
  }

  const rawCount =
    serverDiag && typeof serverDiag.rawCount === 'number' ? serverDiag.rawCount : rawItems.length;

  if (rawItems.length === 0) {
    const baseDiag = {
      rawCount,
      parsedCount: 0,
      skippedDuplicates: 0,
      rejectedCount: 0,
      rejectedReasons: [],
      shownCount: 0,
    };
    return {
      suggestions: [],
      rejectedCount: 0,
      skippedDuplicates: 0,
      emptyResult: true,
      diagnostics: { ...baseDiag, summaryText: buildDiagnosticsSummary(baseDiag) },
    };
  }

  const suggestions: AiSuggestion[] = [];
  let parsedCount = 0;
  let rejectedCount = 0;
  let skippedDuplicates = 0;
  const reasonSet = new Set<string>();

  (rawItems as RawAiItem[]).forEach((raw, idx) => {
    if (!raw || typeof raw !== 'object') {
      rejectedCount++;
      reasonSet.add('invalid item');
      return;
    }
    parsedCount++;

    const category = normalizeCategory(raw.category);
    const title = firstNonEmptyString(raw.title, raw.label, raw.name).trim();
    const quote = firstNonEmptyString(raw.quote, raw.evidence, raw.text);
    const reasonText = firstNonEmptyString(raw.reason, raw.explanation, raw.note).trim();
    const reason = reasonText.length > 0 ? reasonText : 'Suggested by AI assistant.';
    const status = normalizeStatus(raw.status);
    const decisionKey =
      typeof raw.decisionKey === 'string' && VALID_DECISION_KEYS.has(raw.decisionKey as DecisionKey)
        ? (raw.decisionKey as DecisionKey)
        : undefined;

    if (!title || !quote) {
      rejectedCount++;
      reasonSet.add('missing title or quote');
      return;
    }

    // EVIDENCE LOCK: exact match on original first, then normalized fallback mapped to original offsets
    const span = findExactQuoteOffsets(quote, sourceText);
    if (!span) {
      rejectedCount++;
      reasonSet.add('quote not found');
      return;
    }

    const candidateItem: Item = {
      id: `ai-check-${idx}`,
      category,
      status,
      title,
      quote: span.quote,
      start: span.start,
      end: span.end,
      reason,
      source: 'ai',
      sourceId,
      decisionKey,
    };

    const validated = validateEvidence(candidateItem, sourceText, { [sourceId]: sourceText });
    if (validated.evidenceFlag) {
      rejectedCount++;
      reasonSet.add('offset check failed');
      return;
    }

    if (
      isDuplicateOfExisting(
        { category, quote: span.quote, start: span.start, end: span.end },
        existingItems,
      )
    ) {
      skippedDuplicates++;
      return;
    }

    suggestions.push({
      id: `ai-${sourceId}-${idx}-${span.start}`,
      category,
      title,
      status,
      quote: span.quote,
      start: span.start,
      end: span.end,
      reason,
      sourceId,
      decisionKey,
      resolution: 'pending',
    });
  });

  const diagBase = {
    rawCount,
    parsedCount,
    skippedDuplicates,
    rejectedCount,
    rejectedReasons: Array.from(reasonSet),
    shownCount: suggestions.length,
  };

  return {
    suggestions,
    rejectedCount,
    skippedDuplicates,
    emptyResult: suggestions.length === 0 && rejectedCount === 0 && skippedDuplicates === 0,
    diagnostics: {
      ...diagBase,
      summaryText: buildDiagnosticsSummary(diagBase),
    },
  };
}

export const AI_TIMEOUT_FRIENDLY_MESSAGE =
  'The AI service is taking too long. Your rules-based results are unchanged. Try again.';
export const AI_BAD_FORMAT_FRIENDLY_MESSAGE =
  'The AI replied in an unexpected format. Your rules-based results are unchanged. Try again.';
export const AI_EMPTY_RESULT_MESSAGE =
  'AI reviewed the request and found no extra suggestions beyond your rules-based brief.';

export type AiFetchResult =
  | { ok: true; payload: unknown }
  | { ok: false; error: string };

export interface ExistingRuleItemSummary {
  title: string;
  quote?: string;
}

/**
 * Calls /api/extract with the request text plus rule-found items (title & quote only)
 * and retries automatically once on timeout (504/AbortError)
 * or unexpected format (AI_BAD_FORMAT / malformed JSON).
 */
export async function fetchAiExtractionWithRetry(
  text: string,
  fetchFn: typeof fetch = fetch,
  existingItems: ExistingRuleItemSummary[] = [],
): Promise<AiFetchResult> {
  const maxAttempts = 2;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const resp = await fetchFn('/api/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, existingItems }),
      });

      const rawBody = await resp.text().catch(() => '');
      let payload: Record<string, unknown> | unknown[] | null = null;
      if (rawBody) {
        try {
          payload = parseTolerantJsonString(rawBody) as Record<string, unknown> | unknown[];
        } catch {
          payload = null;
        }
      }

      if (resp.status === 504) {
        if (attempt < maxAttempts) continue;
        return { ok: false, error: AI_TIMEOUT_FRIENDLY_MESSAGE };
      }

      const payloadObj =
        payload && !Array.isArray(payload) && typeof payload === 'object' ? payload : null;

      if (
        !resp.ok &&
        (payloadObj?.code === 'AI_BAD_FORMAT' ||
          (resp.status === 502 &&
            typeof payloadObj?.error === 'string' &&
            payloadObj.error.toLowerCase().includes('format')))
      ) {
        if (attempt < maxAttempts) continue;
        return { ok: false, error: AI_BAD_FORMAT_FRIENDLY_MESSAGE };
      }

      if (!resp.ok) {
        return {
          ok: false,
          error:
            (typeof payloadObj?.error === 'string' && payloadObj.error) ||
            `AI extraction failed (HTTP ${resp.status}). Rules-based analysis remains active.`,
        };
      }

      if (!payload || unwrapAiItemsArray(payload) === null) {
        if (attempt < maxAttempts) continue;
        return { ok: false, error: AI_BAD_FORMAT_FRIENDLY_MESSAGE };
      }

      return { ok: true, payload };
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        if (attempt < maxAttempts) continue;
        return { ok: false, error: AI_TIMEOUT_FRIENDLY_MESSAGE };
      }
      return {
        ok: false,
        error:
          'Could not reach /api/extract (network error or offline). Rules-based extraction remains active.',
      };
    }
  }

  return { ok: false, error: AI_TIMEOUT_FRIENDLY_MESSAGE };
}

export function acceptAiSuggestion(params: {
  suggestion: AiSuggestion;
  items: Item[];
  decisions: DecisionItem[];
  brief: BriefSection[];
  checklist: ChecklistItem[];
  questions: QuestionItem[];
  sourcesMap: Record<string, string>;
}): {
  items: Item[];
  decisions: DecisionItem[];
  brief: BriefSection[];
  checklist: ChecklistItem[];
  questions: QuestionItem[];
} {
  const { suggestion, items, decisions, brief, checklist, questions, sourcesMap } = params;

  const acceptedItem: Item = {
    id: suggestion.id,
    category: suggestion.category,
    status: 'confirmed',
    title: suggestion.title,
    quote: suggestion.quote,
    start: suggestion.start,
    end: suggestion.end,
    reason: suggestion.reason,
    source: 'ai',
    sourceId: suggestion.sourceId,
    decisionKey: suggestion.decisionKey,
  };

  let nextItems = [...items];
  if (suggestion.decisionKey) {
    nextItems = nextItems.filter(
      (it) =>
        !(
          (it.status === 'missing' || it.status === 'unclear') &&
          it.decisionKey === suggestion.decisionKey
        ),
    );
  }
  nextItems.push(acceptedItem);
  nextItems = validateAllEvidence(nextItems, sourcesMap.request ?? '', sourcesMap);

  const nextDecisions = decisions.map((dec) => {
    if (dec.key !== suggestion.decisionKey) return dec;
    return {
      ...dec,
      status: 'confirmed' as const,
      quote: suggestion.quote,
      start: suggestion.start,
      end: suggestion.end,
      source: 'ai' as const,
      sourceId: suggestion.sourceId,
      reason: `Confirmed via accepted AI suggestion ("${suggestion.quote}").`,
    };
  });

  const rebuiltBrief = buildBrief(nextItems, nextDecisions);
  const nextBrief = rebuiltBrief.map((freshSec) => {
    const prevSec = brief.find((s) => s.key === freshSec.key);
    if (prevSec && prevSec.source === 'user') {
      const underlyingChanged =
        prevSec.previousExtractedContent !== undefined
          ? freshSec.content !== prevSec.previousExtractedContent
          : freshSec.content !== prevSec.content;
      return {
        ...prevSec,
        sourceChanged: underlyingChanged,
        previousExtractedContent: freshSec.content,
      };
    }
    return freshSec;
  });

  const nextChecklist = checklist.map((chk) => {
    if (
      suggestion.decisionKey &&
      chk.decisionKey === suggestion.decisionKey &&
      chk.kind === 'decision'
    ) {
      return {
        ...chk,
        checked: true,
        status: 'confirmed' as const,
      };
    }
    return chk;
  });

  if (
    suggestion.category === 'deliverables' &&
    !nextChecklist.some((c) => c.id === `chk-${suggestion.id}`)
  ) {
    nextChecklist.push({
      id: `chk-${suggestion.id}`,
      text: `Deliverable: ${suggestion.title} ("${suggestion.quote}")`,
      checked: false,
      kind: 'deliverable',
      status: 'confirmed',
      source: 'ai',
      quote: suggestion.quote,
      decisionKey: suggestion.decisionKey,
    });
  }

  const nextQuestions = questions.map((q) => {
    if (suggestion.decisionKey && q.decisionKey === suggestion.decisionKey) {
      return {
        ...q,
        answered: true,
        answerQuote: suggestion.quote,
      };
    }
    return q;
  });

  return {
    items: nextItems,
    decisions: nextDecisions,
    brief: nextBrief,
    checklist: nextChecklist,
    questions: nextQuestions,
  };
}
