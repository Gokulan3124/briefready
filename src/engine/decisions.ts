import { DECISION_DEFINITIONS } from './dictionaries';
import type { DecisionItem, DecisionKey, Item } from './types';

interface DirectEvidence {
  decisionKey: DecisionKey;
  status: 'confirmed' | 'unclear';
  quote: string;
  start: number;
  end: number;
  reason: string;
}

function findDirectDecisionEvidence(original: string): Map<DecisionKey, DirectEvidence> {
  const evidence = new Map<DecisionKey, DirectEvidence>();

  const captureFirst = (
    key: DecisionKey,
    pattern: RegExp,
    status: 'confirmed' | 'unclear',
    reason: string,
  ) => {
    if (evidence.has(key)) return;
    const re = new RegExp(pattern.source, pattern.flags);
    const m = re.exec(original);
    if (m && m[0].length > 0) {
      evidence.set(key, {
        decisionKey: key,
        status,
        quote: m[0],
        start: m.index,
        end: m.index + m[0].length,
        reason,
      });
    }
  };

  // Purpose / Goal
  captureFirst(
    'purpose_goal',
    /\b(?:goal\s+is\s+to|purpose\s+is\s+to|to\s+(?:generate\s+leads|sell\s+[\w\s]{2,30}|showcase\s+[\w\s]{2,30}|accept\s+online\s+orders|book\s+appointments|promote\s+[\w\s]{2,30}|launch\s+our\s+[\w\s]{2,30}|attract\s+[\w\s]{2,30}))\b/i,
    'confirmed',
    'Explicit business goal or purpose described in request.',
  );

  // Target Audience
  captureFirst(
    'target_audience',
    /\b(?:target\s+audience\s+(?:is|are)\s+[^.!?\n]+|aimed\s+at\s+[^.,!?\n]+|geared\s+(?:towards|toward)\s+[^.,!?\n]+|(?:built|designed)\s+for\s+(?:(?:local|small|new|young|busy|enterprise|remote|online)\s+)?(?:customers?|small\s+businesses?|students?|patients?|parents?|families|b2b\s+clients?|clients?|shoppers?|homeowners?|freelancers?|professionals?|teams?)[^.,!?\n]*|for\s+(?:(?:local|small|new|young|busy|enterprise|remote|online)\s+)?(?:customers?|small\s+businesses?|students?|patients?|parents?|families|b2b\s+clients?|shoppers?|homeowners?|freelancers?|professionals?))\b/i,
    'confirmed',
    'Target audience explicitly identified.',
  );

  // Design & Branding (explicit guidelines / logo / colours / Figma)
  captureFirst(
    'design_branding',
    /\b(?:brand\s+guidelines?|style\s+guide|have\s+(?:our|a)\s+logo(?:\s+and\s+(?:brand\s+)?colou?rs?)?|colou?r\s+palette|figma\s+(?:design|file|mockup)s?|match\s+our\s+existing\s+(?:site|brand)|use\s+our\s+(?:brand\s+)?colou?rs?|(?:blue|red|green|black|white|navy|gold|purple|orange|teal|yellow|pink|grey|gray)\s+and\s+(?:blue|red|green|black|white|navy|gold|purple|orange|teal|yellow|pink|grey|gray))\b/i,
    'confirmed',
    'Client referenced concrete brand assets, colours, or design files.',
  );

  // Definition of Done
  captureFirst(
    'definition_of_done',
    /\b(?:definition\s+of\s+done|acceptance\s+criteria|ready\s+when\s+[^.!?\n]+|live\s+on\s+(?:our|my)\s+domain|deployed\s+(?:to|on)\s+[^.,!?\n]+|handover\s+of\s+source\s+code|mobile[\s-]responsive\s+and\s+tested)\b/i,
    'confirmed',
    'Launch or acceptance criteria specified.',
  );

  // Number of Revisions
  captureFirst(
    'revisions',
    /\b(?:\d+|one|two|three|four|five)\s+(?:rounds?\s+of\s+)?revisions?\b|\b(?:\d+|one|two|three)\s+feedback\s+rounds?\b/i,
    'confirmed',
    'Number of revision rounds explicitly stated.',
  );

  if (!evidence.has('revisions')) {
    captureFirst(
      'revisions',
      /\bunlimited\s+revisions?\b/i,
      'unclear',
      '"Unlimited revisions" is open-ended and needs clear limits or milestones.',
    );
  }

  return evidence;
}

export function evaluateDecisions(
  original: string,
  extractedItems: Item[],
): { decisions: DecisionItem[]; openDecisionItems: Item[] } {
  const direct = findDirectDecisionEvidence(original);
  const decisions: DecisionItem[] = [];
  const openDecisionItems: Item[] = [];

  for (const def of DECISION_DEFINITIONS) {
    const relatedItems = extractedItems.filter((item) => item.decisionKey === def.key);

    // Special rule for pages_scope:
    // A bare deliverable ("website") does NOT confirm pages/scope unless a page count,
    // named page list, or contradiction/vague scope item exists.
    const scopeItems =
      def.key === 'pages_scope'
        ? relatedItems.filter((it) => it.category !== 'deliverables')
        : relatedItems;

    const contradiction = scopeItems.find(
      (it) => it.category === 'open_decisions' && it.status === 'unclear',
    );
    const confirmedItem = scopeItems.find((it) => it.status === 'confirmed');
    const unclearItem = scopeItems.find((it) => it.status === 'unclear');
    const directEv = direct.get(def.key);

    if (contradiction) {
      decisions.push({
        key: def.key,
        label: def.label,
        status: 'unclear',
        reason: contradiction.reason,
        quote: contradiction.quote,
        start: contradiction.start,
        end: contradiction.end,
        priority: def.priority,
      });
      continue;
    }

    if (directEv?.status === 'confirmed') {
      decisions.push({
        key: def.key,
        label: def.label,
        status: 'confirmed',
        reason: directEv.reason,
        quote: directEv.quote,
        start: directEv.start,
        end: directEv.end,
        priority: def.priority,
      });
      continue;
    }

    if (confirmedItem) {
      decisions.push({
        key: def.key,
        label: def.label,
        status: 'confirmed',
        reason: confirmedItem.reason,
        quote: confirmedItem.quote,
        start: confirmedItem.start,
        end: confirmedItem.end,
        priority: def.priority,
      });
      continue;
    }

    if (directEv?.status === 'unclear') {
      decisions.push({
        key: def.key,
        label: def.label,
        status: 'unclear',
        reason: directEv.reason,
        quote: directEv.quote,
        start: directEv.start,
        end: directEv.end,
        priority: def.priority,
      });
      openDecisionItems.push({
        id: `dec-${def.key}`,
        category: 'open_decisions',
        status: 'unclear',
        title: `${def.label} unclear`,
        quote: directEv.quote,
        start: directEv.start,
        end: directEv.end,
        reason: directEv.reason,
        source: 'request',
        decisionKey: def.key,
        priority: def.priority,
      });
      continue;
    }

    if (unclearItem) {
      decisions.push({
        key: def.key,
        label: def.label,
        status: 'unclear',
        reason: unclearItem.reason,
        quote: unclearItem.quote,
        start: unclearItem.start,
        end: unclearItem.end,
        priority: def.priority,
      });
      continue;
    }

    decisions.push({
      key: def.key,
      label: def.label,
      status: 'missing',
      reason: def.missingReason,
      priority: def.priority,
    });

    openDecisionItems.push({
      id: `dec-${def.key}`,
      category: 'open_decisions',
      status: 'missing',
      title: `Missing: ${def.label}`,
      reason: def.missingReason,
      source: 'request',
      decisionKey: def.key,
      priority: def.priority,
    });
  }

  return { decisions, openDecisionItems };
}
