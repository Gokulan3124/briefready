import type { BriefSection, ChecklistItem, QuestionItem } from '../engine/types';

export interface DraftState {
  inputText: string;
  hasAnalyzed: boolean;
  brief: BriefSection[];
  checklist: ChecklistItem[];
  questions: QuestionItem[];
}

const DRAFT_STORAGE_KEY = 'briefready_draft_v1';
const THEME_STORAGE_KEY = 'briefready_theme_v1';

export function saveDraft(draft: DraftState): void {
  try {
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage quota or restricted context errors
  }
}

export function loadDraft(): DraftState | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DraftState>;
    if (typeof parsed.inputText !== 'string') return null;
    return {
      inputText: parsed.inputText,
      hasAnalyzed: Boolean(parsed.hasAnalyzed),
      brief: Array.isArray(parsed.brief) ? parsed.brief : [],
      checklist: Array.isArray(parsed.checklist) ? parsed.checklist : [],
      questions: Array.isArray(parsed.questions) ? parsed.questions : [],
    };
  } catch {
    return null;
  }
}

export function clearDraft(): void {
  try {
    window.localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function saveThemePreference(theme: 'light' | 'dark'): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage errors
  }
}

export function loadThemePreference(): 'light' | 'dark' | null {
  try {
    const val = window.localStorage.getItem(THEME_STORAGE_KEY);
    return val === 'light' || val === 'dark' ? val : null;
  } catch {
    return null;
  }
}
