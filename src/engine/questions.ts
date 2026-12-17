import { DECISION_DEFINITIONS } from './dictionaries';
import type { DecisionItem, DecisionKey, Item, Priority, QuestionItem } from './types';

const PRIORITY_ORDER: Record<Priority, number> = { P1: 1, P2: 2, P3: 3 };

function buildUnclearQuestion(item: Item): string {
  const quoteText = item.quote ? `"${item.quote}"` : 'this requirement';

  if (item.secondaryQuote) {
    return `You mentioned both ${quoteText} and "${item.secondaryQuote}" — could you clarify which direction we should follow for the project?`;
  }

  switch (item.decisionKey) {
    case 'deadline':
      return `You mentioned ${quoteText} for the timeline — do you have a specific target launch date or number of weeks in mind?`;
    case 'design_branding':
      return `You asked for a ${quoteText} style — do you have brand guidelines, colours, or 2–3 reference sites we should use as direction?`;
    case 'pages_scope':
      return `You mentioned ${quoteText} — could you share the exact list of pages or sections you want included?`;
    case 'budget':
      return `Regarding your note on ${quoteText}, what target budget range have you allocated for this build?`;
    case 'key_features':
      return `You mentioned ${quoteText} — which concrete user actions or features are essential for launch?`;
    case 'definition_of_done':
      return `You mentioned ${quoteText} — what specific launch or acceptance criteria must be met before sign-off?`;
    case 'revisions':
      return `You mentioned ${quoteText} — could we agree on a specific number of feedback rounds before launch?`;
    default:
      return `Could you clarify what you have in mind for ${quoteText}?`;
  }
}

function getDecisionQuestion(key: DecisionKey): string {
  const found = DECISION_DEFINITIONS.find((d) => d.key === key);
  return found?.missingQuestion ?? 'Could you clarify this requirement?';
}

/**
 * Generates deterministic, prioritized questions for all Unclear and Missing items.
 * Order: P1 (scope: deliverables, pages, features, definition of done) ->
 *        P2 (deadline, content provider, budget, responsibilities, purpose, audience) ->
 *        P3 (design style, technology/hosting, revisions).
 */
export function generateQuestions(items: Item[], decisions: DecisionItem[]): QuestionItem[] {
  const questions: QuestionItem[] = [];
  const coveredDecisionKeys = new Set<DecisionKey>();

  // 1. Questions for explicit Unclear items extracted from text (contradictions, vague terms, ambiguous dates)
  const unclearExtracted = items.filter(
    (it) => it.status === 'unclear' && it.category !== 'open_decisions',
  );
  const contradictions = items.filter(
    (it) => it.category === 'open_decisions' && it.status === 'unclear',
  );

  for (const item of [...contradictions, ...unclearExtracted]) {
    if (item.decisionKey) {
      coveredDecisionKeys.add(item.decisionKey);
    }
    const defPriority =
      item.priority ??
      (item.decisionKey ? DECISION_DEFINITIONS.find((d) => d.key === item.decisionKey)?.priority : undefined) ??
      'P3';

    questions.push({
      id: `q-${item.id}`,
      priority: defPriority,
      topic: item.title,
      question: buildUnclearQuestion(item),
      reason: item.reason,
      source: 'request',
      relatedItemId: item.id,
      decisionKey: item.decisionKey,
      quote: item.quote,
    });
  }

  // 2. Questions for Missing (or Unclear) decisions not already covered by an extracted unclear item
  for (const dec of decisions) {
    if (dec.status === 'confirmed') continue;
    if (coveredDecisionKeys.has(dec.key)) continue;

    questions.push({
      id: `q-dec-${dec.key}`,
      priority: dec.priority,
      topic: dec.label,
      question: getDecisionQuestion(dec.key),
      reason: dec.reason,
      source: 'request',
      relatedItemId: `dec-${dec.key}`,
      decisionKey: dec.key,
      quote: dec.quote,
    });
  }

  // Sort deterministically by Priority (P1 -> P2 -> P3), preserving original definition order within same priority
  const decOrder = new Map(DECISION_DEFINITIONS.map((d, idx) => [d.key, idx]));
  questions.sort((a, b) => {
    const pDiff = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
    if (pDiff !== 0) return pDiff;
    const aKey = a.relatedItemId?.replace(/^dec-/, '') as DecisionKey | undefined;
    const bKey = b.relatedItemId?.replace(/^dec-/, '') as DecisionKey | undefined;
    const aOrder = aKey && decOrder.has(aKey) ? decOrder.get(aKey)! : 99;
    const bOrder = bKey && decOrder.has(bKey) ? decOrder.get(bKey)! : 99;
    return aOrder - bOrder;
  });

  return questions;
}
