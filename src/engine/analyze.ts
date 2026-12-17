import { buildBrief, buildChecklist } from './briefBuilder';
import { evaluateDecisions } from './decisions';
import { extractItems } from './extractor';
import { generateQuestions } from './questions';
import { segmentText } from './segmenter';
import type { AnalysisResult } from './types';
import { validateAllEvidence } from './validator';

export function analyzeRequest(rawText: string): AnalysisResult {
  const originalText = rawText ?? '';
  const segments = segmentText(originalText);

  if (originalText.trim().length === 0) {
    const { decisions, openDecisionItems } = evaluateDecisions('', []);
    const validatedEmpty = validateAllEvidence(openDecisionItems, '');
    return {
      originalText: '',
      segments: [],
      items: validatedEmpty,
      decisions,
      brief: buildBrief(validatedEmpty, decisions),
      checklist: buildChecklist(validatedEmpty, decisions),
      questions: generateQuestions(validatedEmpty, decisions),
      stats: {
        confirmed: 0,
        unclear: 0,
        missing: validatedEmpty.filter((i) => i.status === 'missing').length,
      },
    };
  }

  const rawExtracted = extractItems(originalText, segments);
  const validatedExtracted = validateAllEvidence(rawExtracted, originalText);

  const { decisions, openDecisionItems } = evaluateDecisions(originalText, validatedExtracted);
  const combinedItems = validateAllEvidence([...validatedExtracted, ...openDecisionItems], originalText);

  const brief = buildBrief(combinedItems, decisions);
  const checklist = buildChecklist(combinedItems, decisions);
  const questions = generateQuestions(combinedItems, decisions);

  return {
    originalText,
    segments,
    items: combinedItems,
    decisions,
    brief,
    checklist,
    questions,
    stats: {
      confirmed: combinedItems.filter((i) => i.status === 'confirmed').length,
      unclear: combinedItems.filter((i) => i.status === 'unclear').length,
      missing: combinedItems.filter((i) => i.status === 'missing').length,
    },
  };
}

export * from './types';
export { segmentText } from './segmenter';
export { validateEvidence, validateAllEvidence, findExactQuoteOffsets } from './validator';
export { TO_BE_CONFIRMED, buildBrief, buildChecklist } from './briefBuilder';
export { evaluateDecisions } from './decisions';
export { generateQuestions } from './questions';
