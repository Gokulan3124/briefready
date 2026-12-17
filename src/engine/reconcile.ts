import { analyzeRequest } from './analyze';
import type {
  AnalysisResult,
  BriefSection,
  ChecklistItem,
  Item,
  QuestionItem,
  ReanalysisDiff,
} from './types';

function normText(s: string): string {
  return s.toLowerCase().replace(/[^\w]+/g, ' ').trim();
}

export interface ReconcileResult {
  analysis: AnalysisResult;
  brief: BriefSection[];
  checklist: ChecklistItem[];
  questions: QuestionItem[];
  diff: ReanalysisDiff;
}

/**
 * Re-analyses edited original request text while preserving user work:
 * - User-edited Brief sections keep their text; if underlying extracted content changed,
 *   they are marked sourceChanged=true with previousExtractedContent for optional reset.
 * - User-added checklist items, user-edited checklist text, and checked ticks are preserved
 *   (matched by id, decisionKey, or normalized text).
 * - User-added and user-edited questions (plus priority changes and answered flags) are preserved.
 * - Computes a "What changed" diff (added, removed, statusChanged).
 */
export function reconcileReanalysis(params: {
  newText: string;
  previousAnalysis: AnalysisResult;
  previousBrief: BriefSection[];
  previousChecklist: ChecklistItem[];
  previousQuestions: QuestionItem[];
}): ReconcileResult {
  const {
    newText,
    previousAnalysis,
    previousBrief,
    previousChecklist,
    previousQuestions,
  } = params;

  const fresh = analyzeRequest(newText);

  // 1. Reconcile Brief sections
  const nextBrief: BriefSection[] = fresh.brief.map((freshSec) => {
    const prevSec = previousBrief.find((s) => s.key === freshSec.key);
    const prevExtracted = previousAnalysis.brief.find((s) => s.key === freshSec.key);

    if (prevSec && prevSec.source === 'user') {
      const underlyingChanged = prevExtracted ? prevExtracted.content !== freshSec.content : true;
      return {
        ...prevSec,
        sourceChanged: underlyingChanged,
        previousExtractedContent: freshSec.content,
      };
    }
    return freshSec;
  });

  // 2. Reconcile Checklist items (keep ticks, user edits, and custom items)
  const usedPrevChecklistIds = new Set<string>();
  const nextChecklist: ChecklistItem[] = fresh.checklist.map((freshChk) => {
    const matched = previousChecklist.find((prevChk) => {
      if (usedPrevChecklistIds.has(prevChk.id)) return false;
      if (prevChk.id === freshChk.id) return true;
      if (freshChk.decisionKey && prevChk.decisionKey === freshChk.decisionKey && prevChk.kind === freshChk.kind) {
        return true;
      }
      return normText(prevChk.text) === normText(freshChk.text);
    });

    if (!matched) return freshChk;
    usedPrevChecklistIds.add(matched.id);

    if (matched.source === 'user') {
      return {
        ...freshChk,
        text: matched.text,
        checked: matched.checked,
        source: 'user',
      };
    }

    return {
      ...freshChk,
      checked: matched.checked,
      resolvedByReply: matched.resolvedByReply,
      replyQuote: matched.replyQuote,
    };
  });

  // Preserve custom user-added checklist items
  for (const prevChk of previousChecklist) {
    if ((prevChk.kind === 'custom' || prevChk.source === 'user') && !usedPrevChecklistIds.has(prevChk.id)) {
      nextChecklist.push(prevChk);
    }
  }

  // 3. Reconcile Questions (preserve user edits, priority changes, and custom user questions)
  const usedPrevQuestionIds = new Set<string>();
  const nextQuestions: QuestionItem[] = fresh.questions.map((freshQ) => {
    const matched = previousQuestions.find((prevQ) => {
      if (usedPrevQuestionIds.has(prevQ.id)) return false;
      if (prevQ.id === freshQ.id) return true;
      if (freshQ.decisionKey && prevQ.decisionKey === freshQ.decisionKey) return true;
      return normText(prevQ.question) === normText(freshQ.question);
    });

    if (!matched) return freshQ;
    usedPrevQuestionIds.add(matched.id);

    if (matched.source === 'user') {
      return {
        ...freshQ,
        question: matched.question,
        priority: matched.priority,
        source: 'user',
        answered: matched.answered,
        answerQuote: matched.answerQuote,
        answerReplyId: matched.answerReplyId,
      };
    }

    return {
      ...freshQ,
      answered: matched.answered,
      answerQuote: matched.answerQuote,
      answerReplyId: matched.answerReplyId,
    };
  });

  for (const prevQ of previousQuestions) {
    if (prevQ.source === 'user' && !usedPrevQuestionIds.has(prevQ.id)) {
      nextQuestions.unshift(prevQ);
    }
  }

  // 4. Compute "What changed" diff between previousAnalysis.items and fresh.items
  const itemSignature = (it: Item) =>
    it.category === 'open_decisions' && it.decisionKey
      ? `open_decisions::${it.decisionKey}`
      : `${it.category}::${normText(it.title)}`;
  const prevMap = new Map<string, Item>();
  for (const it of previousAnalysis.items) {
    if (!prevMap.has(itemSignature(it))) prevMap.set(itemSignature(it), it);
  }
  const freshMap = new Map<string, Item>();
  for (const it of fresh.items) {
    if (!freshMap.has(itemSignature(it))) freshMap.set(itemSignature(it), it);
  }

  const added: string[] = [];
  const removed: string[] = [];
  const statusChanged: ReanalysisDiff['statusChanged'] = [];

  for (const [sig, freshIt] of freshMap) {
    const prevIt = prevMap.get(sig);
    if (!prevIt) {
      added.push(`${freshIt.title} (${freshIt.status})`);
    } else if (prevIt.status !== freshIt.status) {
      statusChanged.push({
        title: freshIt.title,
        from: prevIt.status,
        to: freshIt.status,
      });
    }
  }

  for (const [sig, prevIt] of prevMap) {
    if (!freshMap.has(sig)) {
      removed.push(`${prevIt.title} (${prevIt.status})`);
    }
  }

  for (const freshDec of fresh.decisions) {
    const prevDec = previousAnalysis.decisions.find((d) => d.key === freshDec.key);
    if (prevDec && prevDec.status !== freshDec.status) {
      statusChanged.push({
        title: freshDec.label,
        from: prevDec.status,
        to: freshDec.status,
      });
    }
  }

  return {
    analysis: fresh,
    brief: nextBrief,
    checklist: nextChecklist,
    questions: nextQuestions,
    diff: { added, removed, statusChanged },
  };
}
