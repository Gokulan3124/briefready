import type {
  AiSuggestion,
  BriefSection,
  ChecklistItem,
  ClientReply,
  DecisionItem,
  Item,
  ProposedChange,
  QuestionItem,
  VersionEntry,
} from '../engine/types';

export interface DraftState {
  inputText: string;
  hasAnalyzed: boolean;
  items?: Item[];
  decisions?: DecisionItem[];
  brief: BriefSection[];
  checklist: ChecklistItem[];
  questions: QuestionItem[];
  replies?: ClientReply[];
  proposals?: ProposedChange[];
  versions?: VersionEntry[];
  aiSuggestions?: AiSuggestion[];
}

const DRAFT_STORAGE_KEY = 'briefready_draft_v1';
const THEME_STORAGE_KEY = 'briefready_theme_v1';
const AI_CONSENT_STORAGE_KEY = 'briefready_ai_consent_v1';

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
    if (!parsed || typeof parsed !== 'object' || typeof parsed.inputText !== 'string') {
      return null;
    }
    return {
      inputText: parsed.inputText,
      hasAnalyzed: Boolean(parsed.hasAnalyzed),
      items: Array.isArray(parsed.items) ? parsed.items : undefined,
      decisions: Array.isArray(parsed.decisions) ? parsed.decisions : undefined,
      brief: Array.isArray(parsed.brief) ? parsed.brief : [],
      checklist: Array.isArray(parsed.checklist) ? parsed.checklist : [],
      questions: Array.isArray(parsed.questions) ? parsed.questions : [],
      replies: Array.isArray(parsed.replies) ? parsed.replies : [],
      proposals: Array.isArray(parsed.proposals) ? parsed.proposals : [],
      versions: Array.isArray(parsed.versions) ? parsed.versions : [],
      aiSuggestions: Array.isArray(parsed.aiSuggestions) ? parsed.aiSuggestions : [],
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

export function loadAiConsent(): boolean {
  try {
    return window.localStorage.getItem(AI_CONSENT_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveAiConsent(granted: boolean): void {
  try {
    window.localStorage.setItem(AI_CONSENT_STORAGE_KEY, granted ? 'true' : 'false');
  } catch {
    // Ignore storage errors
  }
}
