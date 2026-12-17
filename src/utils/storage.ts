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

export type ReviewTabId = 'review' | 'changes' | 'brief' | 'checklist' | 'questions' | 'history';

const VALID_TABS = new Set<ReviewTabId>([
  'review',
  'changes',
  'brief',
  'checklist',
  'questions',
  'history',
]);

export interface DraftState {
  inputText: string;
  hasAnalyzed: boolean;
  activeTab?: ReviewTabId;
  activeSourceId?: string;
  baseItems?: Item[];
  baseDecisions?: DecisionItem[];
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

function isObj(v: unknown): v is Record<string, unknown> {
  return Boolean(v && typeof v === 'object' && !Array.isArray(v));
}

function sanitizeBrief(raw: unknown): BriefSection[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((s): s is BriefSection => {
      if (!isObj(s)) return false;
      return (
        typeof s.key === 'string' &&
        typeof s.label === 'string' &&
        typeof s.content === 'string'
      );
    })
    .map((s) => ({
      ...s,
      source: s.source === 'user' ? 'user' : 'request',
      hasConfirmedData: Boolean(s.hasConfirmedData),
    }));
}

function sanitizeChecklist(raw: unknown): ChecklistItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((c): c is ChecklistItem => {
      if (!isObj(c)) return false;
      return typeof c.id === 'string' && typeof c.text === 'string';
    })
    .map((c) => ({
      ...c,
      checked: Boolean(c.checked),
      kind:
        c.kind === 'deliverable' || c.kind === 'decision' || c.kind === 'custom'
          ? c.kind
          : 'custom',
      status:
        c.status === 'confirmed' || c.status === 'unclear' || c.status === 'missing'
          ? c.status
          : 'confirmed',
      source:
        c.source === 'user' || c.source === 'reply' || c.source === 'ai'
          ? c.source
          : 'request',
    }));
}

function sanitizeQuestions(raw: unknown): QuestionItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((q): q is QuestionItem => {
      if (!isObj(q)) return false;
      return typeof q.id === 'string' && typeof q.question === 'string';
    })
    .map((q) => ({
      ...q,
      priority: q.priority === 'P1' || q.priority === 'P2' || q.priority === 'P3' ? q.priority : 'P2',
      topic: typeof q.topic === 'string' ? q.topic : 'Open item',
      reason: typeof q.reason === 'string' ? q.reason : 'Needs clarification.',
      source:
        q.source === 'user' || q.source === 'reply' || q.source === 'ai'
          ? q.source
          : 'request',
    }));
}

function sanitizeItems(raw: unknown): Item[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw.filter((it): it is Item => {
    if (!isObj(it)) return false;
    return (
      typeof it.id === 'string' &&
      typeof it.category === 'string' &&
      typeof it.title === 'string' &&
      typeof it.reason === 'string' &&
      (it.status === 'confirmed' || it.status === 'unclear' || it.status === 'missing')
    );
  });
}

function sanitizeDecisions(raw: unknown): DecisionItem[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw.filter((d): d is DecisionItem => {
    if (!isObj(d)) return false;
    return (
      typeof d.key === 'string' &&
      typeof d.label === 'string' &&
      typeof d.reason === 'string' &&
      (d.status === 'confirmed' || d.status === 'unclear' || d.status === 'missing')
    );
  });
}

function sanitizeReplies(raw: unknown): ClientReply[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((r): r is ClientReply => {
    if (!isObj(r)) return false;
    return (
      typeof r.id === 'string' &&
      typeof r.label === 'string' &&
      typeof r.text === 'string' &&
      typeof r.createdAt === 'string'
    );
  });
}

function sanitizeProposals(raw: unknown): ProposedChange[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((p): p is ProposedChange => {
    if (!isObj(p)) return false;
    return (
      typeof p.id === 'string' &&
      typeof p.replyId === 'string' &&
      typeof p.title === 'string' &&
      typeof p.quote === 'string' &&
      typeof p.start === 'number' &&
      typeof p.end === 'number' &&
      isObj(p.extractedItem)
    );
  });
}

function sanitizeVersions(raw: unknown): VersionEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((v): v is VersionEntry => {
    if (!isObj(v)) return false;
    return (
      typeof v.id === 'string' &&
      typeof v.timestamp === 'string' &&
      typeof v.summary === 'string' &&
      isObj(v.snapshot) &&
      isObj(v.snapshot.stats) &&
      Array.isArray(v.snapshot.brief)
    );
  });
}

function sanitizeAiSuggestions(raw: unknown): AiSuggestion[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((a): a is AiSuggestion => {
    if (!isObj(a)) return false;
    return (
      typeof a.id === 'string' &&
      typeof a.title === 'string' &&
      typeof a.quote === 'string' &&
      typeof a.start === 'number' &&
      typeof a.end === 'number'
    );
  });
}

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
    if (!isObj(parsed) || typeof parsed.inputText !== 'string') {
      return null;
    }
    const activeTab =
      typeof parsed.activeTab === 'string' && VALID_TABS.has(parsed.activeTab as ReviewTabId)
        ? (parsed.activeTab as ReviewTabId)
        : 'review';

    return {
      inputText: parsed.inputText,
      hasAnalyzed: Boolean(parsed.hasAnalyzed),
      activeTab,
      activeSourceId: typeof parsed.activeSourceId === 'string' ? parsed.activeSourceId : 'request',
      baseItems: sanitizeItems(parsed.baseItems),
      baseDecisions: sanitizeDecisions(parsed.baseDecisions),
      items: sanitizeItems(parsed.items),
      decisions: sanitizeDecisions(parsed.decisions),
      brief: sanitizeBrief(parsed.brief),
      checklist: sanitizeChecklist(parsed.checklist),
      questions: sanitizeQuestions(parsed.questions),
      replies: sanitizeReplies(parsed.replies),
      proposals: sanitizeProposals(parsed.proposals),
      versions: sanitizeVersions(parsed.versions),
      aiSuggestions: sanitizeAiSuggestions(parsed.aiSuggestions),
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
