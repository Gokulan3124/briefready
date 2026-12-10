import type { BriefSection, ChecklistItem, QuestionItem } from '../engine/types';

export function formatBriefForCopy(sections: BriefSection[]): string {
  const lines = ['# Project Brief (Draft)', ''];
  for (const sec of sections) {
    const tag = sec.source === 'user' ? ' [Added by you]' : '';
    lines.push(`## ${sec.label}${tag}`);
    lines.push(sec.content.trim() || 'To be confirmed');
    lines.push('');
  }
  return lines.join('\n').trim();
}

export function formatChecklistForCopy(items: ChecklistItem[]): string {
  const lines = ['# Deliverables & Open Decisions Checklist', ''];
  for (const item of items) {
    const box = item.checked ? '[x]' : '[ ]';
    const tag = item.source === 'user' ? ' (Added by you)' : '';
    lines.push(`- ${box} ${item.text}${tag}`);
  }
  return lines.join('\n').trim();
}

export function formatQuestionsForCopy(questions: QuestionItem[]): string {
  if (questions.length === 0) {
    return 'Hi! Everything in your request is clear so far — no open questions at the moment.';
  }

  const lines = [
    'Hi,',
    '',
    'Thanks for sharing your project details! Before we lock in the scope and timeline, could you please clarify a few quick points?',
    '',
  ];

  questions.forEach((q, idx) => {
    const badge = idx < 5 ? ' (Priority)' : '';
    lines.push(`${idx + 1}. ${q.question}${badge}`);
  });

  lines.push('');
  lines.push('Once we confirm these details, we can finalise the brief and next steps. Thanks!');
  return lines.join('\n');
}
