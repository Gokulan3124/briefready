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
  source: 'request' | 'user';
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
}

export interface ChecklistItem {
  id: string;
  text: string;
  checked: boolean;
  kind: 'deliverable' | 'decision' | 'custom';
  status: Status;
  source: 'request' | 'user';
  quote?: string;
}

export interface QuestionItem {
  id: string;
  priority: Priority;
  topic: string;
  question: string;
  reason: string;
  source: 'request' | 'user';
  relatedItemId?: string;
  quote?: string;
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
