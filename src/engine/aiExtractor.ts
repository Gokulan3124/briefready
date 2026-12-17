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
  status?: unknown;
  quote?: unknown;
  reason?: unknown;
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

function isDuplicateOfExisting(
  candidate: { category: Category; title: string; quote: string },
  existingItems: Item[],
): boolean {
  const normQuote = normalizeText(candidate.quote);
  const normTitle = normalizeText(candidate.title);
  return existingItems.some((it) => {
    if (it.status === 'missing') return false;
    const sameCategory = it.category === candidate.category;
    const existingQuote = normalizeText(it.quote ?? '');
    const existingTitle = normalizeText(it.title);
    if (sameCategory && existingQuote && (existingQuote === normQuote || existingQuote.includes(normQuote) || normQuote.includes(existingQuote))) {
      return true;
    }
    if (sameCategory && existingTitle === normTitle) {
      return true;
    }
    return false;
  });
}

export interface AiProcessingResult {
  suggestions: AiSuggestion[];
  rejectedCount: number;
  skippedDuplicates: number;
}

/**
 * Parses raw AI JSON response safely and runs every candidate through the
 * Evidence Lock: quote must exist verbatim in sourceText with valid offsets,
 * otherwise it is DISCARDED and counted in rejectedCount.
 * Duplicates of already extracted items are skipped.
 */
export function processAiResponse(
  rawPayload: unknown,
  sourceText: string,
  sourceId: string,
  existingItems: Item[],
): AiProcessingResult {
  let parsedObj: unknown = rawPayload;
  if (typeof rawPayload === 'string') {
    const cleaned = rawPayload
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '');
    parsedObj = JSON.parse(cleaned);
  }

  if (!parsedObj || typeof parsedObj !== 'object' || !Array.isArray((parsedObj as { items?: unknown }).items)) {
    throw new Error('Invalid AI response format: expected JSON object with an "items" array.');
  }

  const rawItems = (parsedObj as { items: RawAiItem[] }).items;
  const suggestions: AiSuggestion[] = [];
  let rejectedCount = 0;
  let skippedDuplicates = 0;

  rawItems.forEach((raw, idx) => {
    if (!raw || typeof raw !== 'object') {
      rejectedCount++;
      return;
    }

    const category = typeof raw.category === 'string' && VALID_CATEGORIES.has(raw.category as Category)
      ? (raw.category as Category)
      : 'open_decisions';
    const title = typeof raw.title === 'string' ? raw.title.trim() : '';
    const quote = typeof raw.quote === 'string' ? raw.quote : '';
    const reason = typeof raw.reason === 'string' && raw.reason.trim().length > 0
      ? raw.reason.trim()
      : 'Suggested by AI assistant.';
    const status: 'confirmed' | 'unclear' = raw.status === 'unclear' ? 'unclear' : 'confirmed';
    const decisionKey =
      typeof raw.decisionKey === 'string' && VALID_DECISION_KEYS.has(raw.decisionKey as DecisionKey)
        ? (raw.decisionKey as DecisionKey)
        : undefined;

    if (!title || !quote) {
      rejectedCount++;
      return;
    }

    // EVIDENCE LOCK: exact match inside sourceText
    const span = findExactQuoteOffsets(quote, sourceText);
    if (!span) {
      rejectedCount++;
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
      return;
    }

    if (isDuplicateOfExisting({ category, title, quote: span.quote }, existingItems)) {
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

  return { suggestions, rejectedCount, skippedDuplicates };
}

export const AI_TIMEOUT_FRIENDLY_MESSAGE =
  'The AI service is taking too long. Your rules-based results are unchanged. Try again.';

export type AiFetchResult =
  | { ok: true; payload: { items: unknown[]; model?: string } }
  | { ok: false; error: string };

/**
 * Calls /api/extract and retries automatically once on timeout (HTTP 504 or AbortError).
 * Returns a friendly error message if both attempts time out or fail.
 */
export async function fetchAiExtractionWithRetry(
  text: string,
  fetchFn: typeof fetch = fetch,
): Promise<AiFetchResult> {
  const maxAttempts = 2;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const resp = await fetchFn('/api/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });

      const payload = (await resp.json().catch(() => null)) as
        | { error?: string; items?: unknown[]; model?: string }
        | null;

      if (resp.status === 504) {
        if (attempt < maxAttempts) {
          continue;
        }
        return { ok: false, error: AI_TIMEOUT_FRIENDLY_MESSAGE };
      }

      if (!resp.ok) {
        return {
          ok: false,
          error:
            payload?.error ??
            `AI extraction failed (HTTP ${resp.status}). Rules-based analysis remains active.`,
        };
      }

      if (!payload || !Array.isArray(payload.items)) {
        return {
          ok: false,
          error: 'AI endpoint returned malformed JSON. Rules-based results were kept untouched.',
        };
      }

      return { ok: true, payload: { items: payload.items, model: payload.model } };
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        if (attempt < maxAttempts) {
          continue;
        }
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
        !((it.status === 'missing' || it.status === 'unclear') && it.decisionKey === suggestion.decisionKey),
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
    if (suggestion.decisionKey && chk.decisionKey === suggestion.decisionKey && chk.kind === 'decision') {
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
