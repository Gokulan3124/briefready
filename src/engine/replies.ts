import { analyzeRequest, buildBrief } from './analyze';
import type {
  BriefSection,
  ChecklistItem,
  ClientReply,
  DecisionItem,
  DecisionKey,
  Item,
  ProposalResolution,
  ProposedChange,
  QuestionItem,
  VersionEntry,
  VersionEventType,
  VersionSnapshot,
} from './types';
import { validateAllEvidence } from './validator';

function normalizeStr(s: string | undefined): string {
  return (s ?? '')
    .toLowerCase()
    .replace(/^(?:by|on|in|within|before|until|about|around)\s+/i, '')
    .replace(/[^\w₹$€£]+/g, ' ')
    .trim();
}

function baseFeatureTitle(title: string): string {
  return title.replace(/^Not required:\s*/i, '').trim().toLowerCase();
}

function extractPageNumber(text: string): string | null {
  const wordMap: Record<string, string> = {
    one: '1',
    single: '1',
    two: '2',
    three: '3',
    four: '4',
    five: '5',
    six: '6',
    seven: '7',
    eight: '8',
    nine: '9',
    ten: '10',
  };
  const m = /\b(\d+|one|single|two|three|four|five|six|seven|eight|nine|ten)\s*[-\s]?pages?\b/i.exec(text);
  if (!m) return null;
  const raw = m[1].toLowerCase();
  return wordMap[raw] ?? raw;
}

function findConflictAgainstExisting(
  replyItem: Item,
  currentItems: Item[],
): Item | null {
  const confirmed = currentItems.filter((it) => it.status === 'confirmed' && it.quote);

  for (const existing of confirmed) {
    // 1. Excluded vs requested feature or deliverable
    if (
      (replyItem.category === 'features' || replyItem.category === 'deliverables') &&
      existing.category === replyItem.category &&
      baseFeatureTitle(existing.title) === baseFeatureTitle(replyItem.title) &&
      Boolean(existing.isExclusion) !== Boolean(replyItem.isExclusion)
    ) {
      return existing;
    }

    // 2. Different deadline (explicit dates / durations)
    if (
      replyItem.category === 'dates' &&
      existing.category === 'dates' &&
      normalizeStr(replyItem.quote) !== normalizeStr(existing.quote)
    ) {
      return existing;
    }

    // 3. Different budget
    if (
      replyItem.decisionKey === 'budget' &&
      existing.decisionKey === 'budget' &&
      normalizeStr(replyItem.quote) !== normalizeStr(existing.quote)
    ) {
      return existing;
    }

    // 4. Different page count / conflicting page scope
    if (
      replyItem.decisionKey === 'pages_scope' &&
      existing.decisionKey === 'pages_scope' &&
      replyItem.category === 'constraints' &&
      existing.category === 'constraints'
    ) {
      const p1 = extractPageNumber(existing.quote ?? '');
      const p2 = extractPageNumber(replyItem.quote ?? '');
      if (p1 && p2 && p1 !== p2) {
        return existing;
      }
      if (!p1 && !p2 && normalizeStr(existing.quote) !== normalizeStr(replyItem.quote)) {
        return existing;
      }
    }

    // 5. Different platform / tech constraint (same category constraints & technology_hosting)
    if (
      replyItem.decisionKey === 'technology_hosting' &&
      existing.decisionKey === 'technology_hosting' &&
      replyItem.category === 'constraints' &&
      existing.category === 'constraints'
    ) {
      const baseExisting = existing.title.replace(/^Not required:\s*|^Platform \/ Tech:\s*/i, '');
      const baseReply = replyItem.title.replace(/^Not required:\s*|^Platform \/ Tech:\s*/i, '');
      if (baseExisting !== baseReply || Boolean(existing.isExclusion) !== Boolean(replyItem.isExclusion)) {
        return existing;
      }
    }
  }

  return null;
}

/**
 * Analyses a single client reply using the deterministic rule engine,
 * validates every quote against the reply text (Evidence Lock),
 * and produces ProposedChanges for open decisions, unclear items, or conflicts.
 */
export function analyseClientReply(
  reply: ClientReply,
  currentItems: Item[],
  currentDecisions: DecisionItem[],
  sourcesMap: Record<string, string>,
): { replyItems: Item[]; proposals: ProposedChange[] } {
  const replyAnalysis = analyzeRequest(reply.text);
  const allSources: Record<string, string> = { ...sourcesMap, [reply.id]: reply.text };

  // Collect confirmed items from extractItems PLUS confirmed direct-decision evidence
  // (e.g. purpose_goal, target_audience, design_branding assets, definition_of_done, revisions)
  const confirmedExtracted: Item[] = replyAnalysis.items
    .filter((it) => it.status === 'confirmed' && it.quote !== undefined)
    .map((it) => ({
      ...it,
      id: `${reply.id}-${it.id}`,
      source: 'reply' as const,
      sourceId: reply.id,
    }));

  const coveredKeys = new Set(
    confirmedExtracted.map((it) => it.decisionKey).filter(Boolean) as DecisionKey[],
  );

  for (const dec of replyAnalysis.decisions) {
    if (dec.status === 'confirmed' && dec.quote && !coveredKeys.has(dec.key)) {
      confirmedExtracted.push({
        id: `${reply.id}-dec-${dec.key}`,
        category: dec.key === 'design_branding' ? 'constraints' : 'open_decisions',
        status: 'confirmed',
        title: `${dec.label}: confirmed in reply`,
        quote: dec.quote,
        start: dec.start,
        end: dec.end,
        reason: dec.reason,
        source: 'reply',
        sourceId: reply.id,
        decisionKey: dec.key,
        priority: dec.priority,
      });
    }
  }

  const validatedReplyItems = validateAllEvidence(confirmedExtracted, reply.text, allSources);
  const proposals: ProposedChange[] = [];
  const seenKeys = new Set<string>();

  for (const rItem of validatedReplyItems) {
    if (rItem.status !== 'confirmed' || rItem.quote === undefined || rItem.start === undefined || rItem.end === undefined) {
      continue;
    }

    const dedupKey = `${rItem.decisionKey ?? rItem.category}:${normalizeStr(rItem.quote)}`;
    if (seenKeys.has(dedupKey)) continue;
    seenKeys.add(dedupKey);

    // Check conflicts against already-confirmed items first
    const conflictTarget = findConflictAgainstExisting(rItem, currentItems);
    if (conflictTarget && conflictTarget.quote) {
      proposals.push({
        id: `prop-${reply.id}-conflict-${proposals.length + 1}`,
        replyId: reply.id,
        kind: 'conflict',
        targetItemId: conflictTarget.id,
        decisionKey: rItem.decisionKey ?? conflictTarget.decisionKey,
        category: rItem.category,
        title: `Conflict: ${conflictTarget.title} vs ${rItem.title}`,
        oldStatus: 'confirmed',
        newStatus: 'unclear',
        quote: rItem.quote,
        start: rItem.start,
        end: rItem.end,
        existingQuote: conflictTarget.quote,
        existingStart: conflictTarget.start,
        existingEnd: conflictTarget.end,
        existingSourceId: conflictTarget.sourceId ?? 'request',
        reason: `Client reply ("${rItem.quote}") conflicts with previously confirmed "${conflictTarget.quote}". Choose which one to keep.`,
        extractedItem: rItem,
        resolution: 'pending',
      });
      continue;
    }

    // Match against existing Unclear items (by decisionKey)
    const unclearMatch = rItem.decisionKey
      ? currentItems.find((it) => it.status === 'unclear' && it.decisionKey === rItem.decisionKey)
      : undefined;

    if (unclearMatch) {
      proposals.push({
        id: `prop-${reply.id}-${proposals.length + 1}`,
        replyId: reply.id,
        kind: 'resolve',
        targetItemId: unclearMatch.id,
        decisionKey: rItem.decisionKey,
        category: rItem.category,
        title: `Resolve ${unclearMatch.title} → ${rItem.title}`,
        oldStatus: 'unclear',
        newStatus: 'confirmed',
        quote: rItem.quote,
        start: rItem.start,
        end: rItem.end,
        existingQuote: unclearMatch.quote,
        existingStart: unclearMatch.start,
        existingEnd: unclearMatch.end,
        existingSourceId: unclearMatch.sourceId ?? 'request',
        reason: `Reply clarifies "${unclearMatch.quote ?? unclearMatch.title}" with "${rItem.quote}".`,
        extractedItem: rItem,
        resolution: 'pending',
      });
      continue;
    }

    // Match against Missing / Open decisions (by decisionKey)
    const missingDecision = rItem.decisionKey
      ? currentDecisions.find((d) => d.key === rItem.decisionKey && d.status !== 'confirmed')
      : undefined;

    if (missingDecision) {
      const missingItem = currentItems.find(
        (it) => it.category === 'open_decisions' && it.decisionKey === missingDecision.key,
      );
      proposals.push({
        id: `prop-${reply.id}-${proposals.length + 1}`,
        replyId: reply.id,
        kind: 'resolve',
        targetItemId: missingItem?.id ?? `dec-${missingDecision.key}`,
        decisionKey: missingDecision.key,
        category: rItem.category,
        title: `Confirm ${missingDecision.label}: ${rItem.title}`,
        oldStatus: missingDecision.status,
        newStatus: 'confirmed',
        quote: rItem.quote,
        start: rItem.start,
        end: rItem.end,
        reason: `Answers open decision "${missingDecision.label}" from client reply.`,
        extractedItem: rItem,
        resolution: 'pending',
      });
      continue;
    }

    // New confirmed deliverable / feature / constraint / responsibility not yet in currentItems
    const alreadyExists = currentItems.some(
      (it) =>
        it.status === 'confirmed' &&
        it.category === rItem.category &&
        normalizeStr(it.title) === normalizeStr(rItem.title),
    );
    if (!alreadyExists) {
      proposals.push({
        id: `prop-${reply.id}-${proposals.length + 1}`,
        replyId: reply.id,
        kind: 'confirm',
        decisionKey: rItem.decisionKey,
        category: rItem.category,
        title: `Add confirmed: ${rItem.title}`,
        oldStatus: 'missing',
        newStatus: 'confirmed',
        quote: rItem.quote,
        start: rItem.start,
        end: rItem.end,
        reason: `New detail confirmed in ${reply.label}.`,
        extractedItem: rItem,
        resolution: 'pending',
      });
    }
  }

  return { replyItems: validatedReplyItems, proposals };
}

export function applyProposalResolution(params: {
  proposal: ProposedChange;
  resolution: ProposalResolution;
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
  const { proposal, resolution, items, decisions, brief, checklist, questions, sourcesMap } = params;

  if (resolution === 'rejected' || resolution === 'keep_existing' || resolution === 'pending') {
    return { items, decisions, brief, checklist, questions };
  }

  let nextItems = [...items];

  if (proposal.kind === 'conflict' && resolution === 'use_reply' && proposal.targetItemId) {
    nextItems = nextItems.filter((it) => it.id !== proposal.targetItemId);
    nextItems.push({ ...proposal.extractedItem, status: 'confirmed', source: 'reply', sourceId: proposal.replyId });
  } else if (resolution === 'approved') {
    if (proposal.targetItemId) {
      nextItems = nextItems.filter((it) => it.id !== proposal.targetItemId);
    }
    if (proposal.decisionKey) {
      nextItems = nextItems.filter(
        (it) =>
          !(
            (it.status === 'missing' || it.status === 'unclear') &&
            it.decisionKey === proposal.decisionKey
          ),
      );
    }
    if (!nextItems.some((it) => it.id === proposal.extractedItem.id)) {
      nextItems.push({
        ...proposal.extractedItem,
        status: 'confirmed',
        source: 'reply',
        sourceId: proposal.replyId,
      });
    }
  }

  // Re-validate everything against all sources (Evidence Lock)
  const originalRequest = sourcesMap.request ?? '';
  nextItems = validateAllEvidence(nextItems, originalRequest, sourcesMap);

  // Update decisions
  const nextDecisions: DecisionItem[] = decisions.map((dec) => {
    if (dec.key !== proposal.decisionKey) return dec;
    return {
      ...dec,
      status: 'confirmed',
      quote: proposal.quote,
      start: proposal.start,
      end: proposal.end,
      source: 'reply',
      sourceId: proposal.replyId,
      reason: `Confirmed by client reply ("${proposal.quote}").`,
    };
  });

  // Regenerate Brief while preserving any user-edited sections
  const rebuiltBrief = buildBrief(nextItems, nextDecisions);
  const nextBrief: BriefSection[] = rebuiltBrief.map((freshSec) => {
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

  // Update Checklist: tick resolved decision items as "Resolved by reply" and add new deliverables, preserving user edits
  const nextChecklist: ChecklistItem[] = checklist.map((chk) => {
    if (proposal.decisionKey && chk.decisionKey === proposal.decisionKey && chk.kind === 'decision') {
      return {
        ...chk,
        checked: true,
        status: 'confirmed',
        resolvedByReply: true,
        replyQuote: proposal.quote,
      };
    }
    return chk;
  });

  if (
    proposal.extractedItem.category === 'deliverables' &&
    !proposal.extractedItem.isExclusion &&
    !nextChecklist.some((c) => c.id === `chk-${proposal.extractedItem.id}`)
  ) {
    nextChecklist.push({
      id: `chk-${proposal.extractedItem.id}`,
      text: `Deliverable: ${proposal.extractedItem.title} ("${proposal.extractedItem.quote}")`,
      checked: false,
      kind: 'deliverable',
      status: 'confirmed',
      source: 'reply',
      quote: proposal.extractedItem.quote,
      decisionKey: proposal.extractedItem.decisionKey,
    });
  }

  // Update Questions: mark answered questions as "Answered" without overwriting user edits
  const nextQuestions: QuestionItem[] = questions.map((q) => {
    const matchesTarget = proposal.targetItemId && q.relatedItemId === proposal.targetItemId;
    const matchesDecision = proposal.decisionKey && q.decisionKey === proposal.decisionKey;
    if (matchesTarget || matchesDecision) {
      return {
        ...q,
        answered: true,
        answerQuote: proposal.quote,
        answerReplyId: proposal.replyId,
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

export function createVersionSnapshot(params: {
  items: Item[];
  decisions: DecisionItem[];
  brief: BriefSection[];
  checklist: ChecklistItem[];
  questions: QuestionItem[];
}): VersionSnapshot {
  return {
    stats: {
      confirmed: params.items.filter((i) => i.status === 'confirmed').length,
      unclear: params.items.filter((i) => i.status === 'unclear').length,
      missing: params.items.filter((i) => i.status === 'missing').length,
    },
    items: structuredClone(params.items),
    decisions: structuredClone(params.decisions),
    brief: structuredClone(params.brief),
    checklist: structuredClone(params.checklist),
    questions: structuredClone(params.questions),
  };
}

export function createVersionEntry(params: {
  id: string;
  eventType: VersionEventType;
  summary: string;
  replyId?: string;
  snapshot: VersionSnapshot;
}): VersionEntry {
  return {
    id: params.id,
    timestamp: new Date().toISOString(),
    eventType: params.eventType,
    summary: params.summary,
    replyId: params.replyId,
    snapshot: params.snapshot,
  };
}
