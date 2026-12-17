export type Category =
  | 'deliverables'
  | 'features'
  | 'constraints'
  | 'dates'
  | 'responsibilities'
  | 'vague'
  | 'open_decisions';

export type Status = 'confirmed' | 'unclear' | 'missing';

export type Priority = 'P1' | 'P2' | 'P3';

export type ItemSource = 'request' | 'user' | 'reply' | 'ai';

export type DecisionKey =
  | 'purpose_goal'
  | 'target_audience'
  | 'pages_scope'
  | 'key_features'
  | 'content_provider'
  | 'design_branding'
  | 'deadline'
  | 'budget'
  | 'technology_hosting'
  | 'definition_of_done'
  | 'revisions';

export interface Item {
  id: string;
  category: Category;
  status: Status;
  title: string;
  quote?: string;
  start?: number;
  end?: number;
  secondaryQuote?: string;
  secondaryStart?: number;
  secondaryEnd?: number;
  reason: string;
  source: ItemSource;
  sourceId?: string;
  secondarySourceId?: string;
  evidenceFlag?: boolean;
  decisionKey?: DecisionKey;
  isExclusion?: boolean;
  priority?: Priority;
}

export interface TextSegment {
  text: string;
  start: number;
  end: number;
  clauses: TextClause[];
}

export interface TextClause {
  text: string;
  start: number;
  end: number;
}

export interface DecisionItem {
  key: DecisionKey;
  label: string;
  status: Status;
  reason: string;
  quote?: string;
  start?: number;
  end?: number;
  source?: ItemSource;
  sourceId?: string;
  priority: Priority;
}

export type BriefSectionKey =
  | 'projectSummary'
  | 'deliverables'
  | 'features'
  | 'constraints'
  | 'timeline'
  | 'responsibilities'
  | 'openItems';

export interface BriefSection {
  key: BriefSectionKey;
  label: string;
  content: string;
  source: 'request' | 'user';
  hasConfirmedData: boolean;
  sourceChanged?: boolean;
  previousExtractedContent?: string;
}

export interface ChecklistItem {
  id: string;
  text: string;
  checked: boolean;
  kind: 'deliverable' | 'decision' | 'custom';
  status: Status;
  source: ItemSource;
  quote?: string;
  decisionKey?: DecisionKey;
  resolvedByReply?: boolean;
  replyQuote?: string;
}

export interface QuestionItem {
  id: string;
  priority: Priority;
  topic: string;
  question: string;
  reason: string;
  source: ItemSource;
  relatedItemId?: string;
  decisionKey?: DecisionKey;
  quote?: string;
  answered?: boolean;
  answerQuote?: string;
  answerReplyId?: string;
}

export interface AnalysisResult {
  originalText: string;
  segments: TextSegment[];
  items: Item[];
  decisions: DecisionItem[];
  brief: BriefSection[];
  checklist: ChecklistItem[];
  questions: QuestionItem[];
  stats: {
    confirmed: number;
    unclear: number;
    missing: number;
  };
}

export interface ClientReply {
  id: string;
  label: string;
  text: string;
  createdAt: string;
}

export type ProposalKind = 'resolve' | 'confirm' | 'conflict';
export type ProposalResolution =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'keep_existing'
  | 'use_reply';

export interface ProposedChange {
  id: string;
  replyId: string;
  kind: ProposalKind;
  targetItemId?: string;
  decisionKey?: DecisionKey;
  category: Category;
  title: string;
  oldStatus: Status;
  newStatus: Status;
  quote: string;
  start: number;
  end: number;
  existingQuote?: string;
  existingStart?: number;
  existingEnd?: number;
  existingSourceId?: string;
  reason: string;
  extractedItem: Item;
  resolution: ProposalResolution;
}

export interface AiSuggestion {
  id: string;
  category: Category;
  title: string;
  status: 'confirmed' | 'unclear';
  quote: string;
  start: number;
  end: number;
  reason: string;
  sourceId: string;
  decisionKey?: DecisionKey;
  resolution: 'pending' | 'accepted' | 'dismissed';
}

export interface VersionSnapshot {
  stats: {
    confirmed: number;
    unclear: number;
    missing: number;
  };
  items: Item[];
  decisions: DecisionItem[];
  brief: BriefSection[];
  checklist: ChecklistItem[];
  questions: QuestionItem[];
}

export type VersionEventType =
  | 'initial'
  | 'reply_added'
  | 'proposal_approved'
  | 'proposal_rejected'
  | 'conflict_resolved'
  | 'ai_accepted'
  | 'reanalysed';

export interface VersionEntry {
  id: string;
  timestamp: string;
  eventType: VersionEventType;
  summary: string;
  replyId?: string;
  snapshot: VersionSnapshot;
}

export interface ReanalysisDiff {
  added: string[];
  removed: string[];
  statusChanged: Array<{
    title: string;
    from: Status;
    to: Status;
  }>;
}
