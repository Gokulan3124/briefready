import type { BriefSection, ChecklistItem, DecisionItem, Item } from './types';

export const TO_BE_CONFIRMED = 'To be confirmed';

export function buildBrief(items: Item[], decisions: DecisionItem[]): BriefSection[] {
  const confirmed = items.filter((it) => it.status === 'confirmed');
  const unresolved = items.filter((it) => it.status === 'unclear' || it.status === 'missing');

  const deliverables = confirmed.filter((it) => it.category === 'deliverables' && !it.isExclusion);
  const features = confirmed.filter((it) => it.category === 'features');
  const constraints = confirmed.filter(
    (it) => it.category === 'constraints' || (it.category === 'deliverables' && it.isExclusion),
  );
  const dates = confirmed.filter((it) => it.category === 'dates');
  const responsibilities = confirmed.filter((it) => it.category === 'responsibilities');

  const purposeDec = decisions.find((d) => d.key === 'purpose_goal' && d.status === 'confirmed');
  const audienceDec = decisions.find((d) => d.key === 'target_audience' && d.status === 'confirmed');
  const doneDec = decisions.find((d) => d.key === 'definition_of_done' && d.status === 'confirmed');
  const revDec = decisions.find((d) => d.key === 'revisions' && d.status === 'confirmed');

  // Project summary is filled ONLY from confirmed goal, audience, and deliverables;
  // if neither goal nor audience is confirmed, summary remains "To be confirmed" so nothing is invented.
  let summaryContent = TO_BE_CONFIRMED;
  if (purposeDec || audienceDec) {
    const parts: string[] = [];
    if (deliverables.length > 0) {
      parts.push(`Deliverables: ${deliverables.map((d) => `${d.title} ("${d.quote}")`).join(', ')}`);
    }
    if (purposeDec?.quote) {
      parts.push(`Goal: "${purposeDec.quote}"`);
    }
    if (audienceDec?.quote) {
      parts.push(`Audience: "${audienceDec.quote}"`);
    }
    summaryContent = parts.join('. ') + '.';
  }

  const formatList = (list: Item[]) =>
    list.map((it) => `• ${it.title} ("${it.quote}")`).join('\n');

  const constraintLines = [
    ...constraints.map((it) => `• ${it.title} ("${it.quote}")`),
    ...(doneDec?.quote ? [`• Definition of done: "${doneDec.quote}"`] : []),
    ...(revDec?.quote ? [`• Revisions: "${revDec.quote}"`] : []),
  ];

  const openLines = unresolved.map((it) =>
    it.quote ? `• ${it.title} ("${it.quote}") — ${it.reason}` : `• ${it.title} — ${it.reason}`,
  );

  return [
    {
      key: 'projectSummary',
      label: 'Project summary',
      content: summaryContent,
      source: 'request',
      hasConfirmedData: summaryContent !== TO_BE_CONFIRMED,
    },
    {
      key: 'deliverables',
      label: 'Deliverables',
      content: deliverables.length > 0 ? formatList(deliverables) : TO_BE_CONFIRMED,
      source: 'request',
      hasConfirmedData: deliverables.length > 0,
    },
    {
      key: 'features',
      label: 'Features',
      content: features.length > 0 ? formatList(features) : TO_BE_CONFIRMED,
      source: 'request',
      hasConfirmedData: features.length > 0,
    },
    {
      key: 'constraints',
      label: 'Constraints',
      content: constraintLines.length > 0 ? constraintLines.join('\n') : TO_BE_CONFIRMED,
      source: 'request',
      hasConfirmedData: constraintLines.length > 0,
    },
    {
      key: 'timeline',
      label: 'Timeline',
      content: dates.length > 0 ? formatList(dates) : TO_BE_CONFIRMED,
      source: 'request',
      hasConfirmedData: dates.length > 0,
    },
    {
      key: 'responsibilities',
      label: 'Responsibilities',
      content: responsibilities.length > 0 ? formatList(responsibilities) : TO_BE_CONFIRMED,
      source: 'request',
      hasConfirmedData: responsibilities.length > 0,
    },
    {
      key: 'openItems',
      label: 'Open items',
      content: openLines.length > 0 ? openLines.join('\n') : 'None — all tracked decisions confirmed.',
      source: 'request',
      hasConfirmedData: openLines.length === 0,
    },
  ];
}

export function buildChecklist(items: Item[], decisions: DecisionItem[]): ChecklistItem[] {
  const list: ChecklistItem[] = [];

  const confirmedDeliverables = items.filter(
    (it) => it.status === 'confirmed' && it.category === 'deliverables' && !it.isExclusion,
  );

  for (const d of confirmedDeliverables) {
    list.push({
      id: `chk-${d.id}`,
      text: `Deliverable: ${d.title} ("${d.quote}")`,
      checked: false,
      kind: 'deliverable',
      status: 'confirmed',
      source: d.source,
      quote: d.quote,
      decisionKey: d.decisionKey,
    });
  }

  for (const dec of decisions) {
    if (dec.status === 'confirmed') continue;
    list.push({
      id: `chk-dec-${dec.key}`,
      text: `Resolve ${dec.label}: ${dec.quote ? `clarify "${dec.quote}"` : dec.reason}`,
      checked: false,
      kind: 'decision',
      status: dec.status,
      source: 'request',
      quote: dec.quote,
      decisionKey: dec.key,
    });
  }

  return list;
}
