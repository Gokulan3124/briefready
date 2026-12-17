import { useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ClipboardCheck,
  FileSpreadsheet,
  GitPullRequestDraft,
  History,
  ListChecks,
  Loader2,
  MessageSquareQuote,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  AiSuggestion,
  AnalysisResult,
  BriefSection,
  BriefSectionKey,
  ChecklistItem,
  ClientReply,
  Item,
  Priority,
  ProposalResolution,
  ProposedChange,
  QuestionItem,
  ReanalysisDiff,
  VersionEntry,
} from '../engine/types';
import type { ReviewTabId } from '../utils/storage';
import { BriefTab } from './BriefTab';
import { ChecklistTab } from './ChecklistTab';
import { OriginalPanel } from './OriginalPanel';
import { QuestionsTab } from './QuestionsTab';
import { ReviewCardsPanel } from './ReviewCardsPanel';
import { ReviewChangesPanel } from './ReviewChangesPanel';
import { StatusBadge } from './StatusBadge';
import { StepIndicator, type WorkflowStep } from './StepIndicator';
import { VersionHistoryPanel } from './VersionHistoryPanel';

type RightTab = ReviewTabId;

const noop = () => {};

interface ReviewScreenProps {
  analysis: AnalysisResult;
  items?: Item[];
  activeTab?: RightTab;
  onChangeTab?: (tab: RightTab) => void;
  activeSourceId?: string;
  onChangeSourceId?: (sourceId: string) => void;
  brief: BriefSection[];
  checklist: ChecklistItem[];
  questions: QuestionItem[];
  replies?: ClientReply[];
  proposals?: ProposedChange[];
  versions?: VersionEntry[];
  aiSuggestions?: AiSuggestion[];
  aiConsent?: boolean;
  aiLoading?: boolean;
  aiError?: string | null;
  aiNotice?: string | null;
  aiRejectedCount?: number | null;
  reanalysisDiff?: ReanalysisDiff | null;
  completedExport?: boolean;
  onExportUsed?: () => void;
  onDismissDiff?: () => void;
  onGrantAiConsent?: () => void;
  onRunAiExtraction?: () => void;
  onChangeBriefSection: (key: BriefSectionKey, content: string, source: 'request' | 'user') => void;
  onAcceptNewExtracted?: (key: BriefSectionKey) => void;
  onToggleChecklist: (id: string) => void;
  onEditChecklist: (id: string, text: string) => void;
  onAddChecklist: (text: string) => void;
  onDeleteChecklist: (id: string) => void;
  onRestoreChecklist?: (item: ChecklistItem, index: number) => void;
  onEditQuestion: (id: string, text: string) => void;
  onChangeQuestionPriority?: (id: string, priority: Priority) => void;
  onMoveQuestion: (index: number, direction: -1 | 1) => void;
  onDeleteQuestion: (id: string) => void;
  onAddQuestion: (text: string, priority?: Priority) => void;
  onRestoreQuestion?: (question: QuestionItem, index: number) => void;
  onAddReply?: (text: string) => void;
  onResolveProposal?: (proposalId: string, resolution: ProposalResolution) => void;
  onApproveAllProposals?: () => void;
  onAcceptAiSuggestion?: (suggestionId: string) => void;
  onDismissAiSuggestion?: (suggestionId: string) => void;
  onReanalyseRequest?: (newText: string) => void;
}

export function ReviewScreen({
  analysis,
  items: propItems,
  activeTab: controlledTab,
  onChangeTab,
  activeSourceId: controlledSourceId,
  onChangeSourceId,
  brief,
  checklist,
  questions,
  replies = [],
  proposals = [],
  versions = [],
  aiSuggestions = [],
  aiConsent = false,
  aiLoading = false,
  aiError = null,
  aiNotice = null,
  aiRejectedCount = null,
  reanalysisDiff = null,
  completedExport = false,
  onExportUsed = noop,
  onDismissDiff = noop,
  onGrantAiConsent = noop,
  onRunAiExtraction = noop,
  onChangeBriefSection,
  onAcceptNewExtracted = noop,
  onToggleChecklist,
  onEditChecklist,
  onAddChecklist,
  onDeleteChecklist,
  onRestoreChecklist,
  onEditQuestion,
  onChangeQuestionPriority = noop,
  onMoveQuestion,
  onDeleteQuestion,
  onAddQuestion,
  onRestoreQuestion,
  onAddReply = noop,
  onResolveProposal = noop,
  onApproveAllProposals = noop,
  onAcceptAiSuggestion = noop,
  onDismissAiSuggestion = noop,
  onReanalyseRequest = noop,
}: ReviewScreenProps) {
  const items = propItems ?? analysis.items;
  const [localTab, setLocalTab] = useState<RightTab>('review');
  const [localSourceId, setLocalSourceId] = useState<string>('request');
  const activeTab = controlledTab ?? localTab;
  const setActiveTab = (tab: RightTab) => {
    setLocalTab(tab);
    onChangeTab?.(tab);
  };
  const activeSourceId = controlledSourceId ?? localSourceId;
  const setActiveSourceId = (sourceId: string) => {
    setLocalSourceId(sourceId);
    onChangeSourceId?.(sourceId);
  };
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [showAiConsentPrompt, setShowAiConsentPrompt] = useState(false);
  const [viewingVersionId, setViewingVersionId] = useState<string | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const TAB_ORDER: RightTab[] = ['review', 'changes', 'brief', 'checklist', 'questions', 'history'];

  const handleTabKeyDown = (e: React.KeyboardEvent, idx: number) => {
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % TAB_ORDER.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + TAB_ORDER.length) % TAB_ORDER.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = TAB_ORDER.length - 1;
    if (nextIdx !== null) {
      e.preventDefault();
      setActiveTab(TAB_ORDER[nextIdx]);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  const confirmedCount = items.filter((i) => i.status === 'confirmed').length;
  const unclearCount = items.filter((i) => i.status === 'unclear').length;
  const missingCount = items.filter((i) => i.status === 'missing').length;
  const noProjectDetails = confirmedCount === 0 && unclearCount === 0;

  const pendingProposalsCount = proposals.filter((p) => p.resolution === 'pending').length;
  const pendingAiCount = aiSuggestions.filter((a) => a.resolution === 'pending').length;
  const totalPendingChanges = pendingProposalsCount + pendingAiCount;

  const hasUserEdits =
    brief.some((b) => b.source === 'user') ||
    checklist.some((c) => c.source === 'user' || c.checked) ||
    questions.some((q) => q.source === 'user');

  const currentStep: WorkflowStep =
    activeTab === 'brief' || activeTab === 'checklist' || activeTab === 'questions'
      ? hasUserEdits
        ? 4
        : 3
      : hasUserEdits
        ? 3
        : 2;

  const handleSelectFromOriginal = (itemId: string) => {
    setSelectedItemId(itemId);
    setActiveTab('review');
  };

  const handleSelectFromCard = (itemId: string) => {
    setSelectedItemId(itemId);
    const found = items.find((i) => i.id === itemId);
    if (found) {
      setActiveSourceId(found.sourceId ?? 'request');
    }
  };

  const handleJumpToSource = (sourceId: string, itemId?: string) => {
    setActiveSourceId(sourceId);
    if (itemId) setSelectedItemId(itemId);
  };

  const handleAddReplyAndSwitch = (replyText: string) => {
    onAddReply(replyText);
    setActiveTab('changes');
  };

  const handleClickImproveWithAi = () => {
    if (aiLoading) return;
    if (!aiConsent) {
      setShowAiConsentPrompt(true);
      return;
    }
    onRunAiExtraction();
  };

  const handleConfirmAiConsent = () => {
    setShowAiConsentPrompt(false);
    onGrantAiConsent();
    onRunAiExtraction();
  };

  return (
    <div className="w-full space-y-5">
      <StepIndicator currentStep={currentStep} completedExport={completedExport} />

      {noProjectDetails && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 shadow-sm dark:border-amber-700/80 dark:bg-amber-950/50 dark:text-amber-100"
        >
          <AlertTriangle
            className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <p className="font-semibold">
              No project details were found. This may not be a project request. Paste a client
              message that describes the work to be done.
            </p>
            <p className="text-xs text-amber-900/80 dark:text-amber-200/80">
              All tracked decisions remain listed below as Missing so you can see what is still
              needed.
            </p>
          </div>
        </div>
      )}

      {/* Re-analysis "What changed" summary */}
      {reanalysisDiff && (
        <div
          role="status"
          className="rounded-2xl border border-sky-300 bg-sky-50/70 p-4 text-xs dark:border-sky-800 dark:bg-sky-950/30"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-sky-900 dark:text-sky-200">
              Re-analysed — What changed (your edits &amp; ticks were preserved)
            </span>
            <button
              type="button"
              onClick={onDismissDiff}
              aria-label="Dismiss changes summary"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-white/70 focus-visible:outline-2 focus-visible:outline-sky-600 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          {reanalysisDiff.added.length === 0 &&
          reanalysisDiff.removed.length === 0 &&
          reanalysisDiff.statusChanged.length === 0 ? (
            <p className="mt-1 text-slate-700 dark:text-slate-300">
              No item statuses changed compared to the previous analysis.
            </p>
          ) : (
            <ul className="mt-2 list-disc space-y-1 pl-4 text-slate-700 dark:text-slate-300">
              {reanalysisDiff.added.map((a, idx) => (
                <li key={`add-${idx}`}>
                  <strong>Added:</strong> {a}
                </li>
              ))}
              {reanalysisDiff.removed.map((r, idx) => (
                <li key={`rem-${idx}`}>
                  <strong>Removed:</strong> {r}
                </li>
              ))}
              {reanalysisDiff.statusChanged.map((c, idx) => (
                <li key={`chg-${idx}`}>
                  <strong>Status changed:</strong> {c.title} ({c.from} &rarr; {c.to})
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Top summary strip + AI Opt-in trigger */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-3">
          <div className="text-sm font-semibold text-slate-900 dark:text-white">
            Extraction summary
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status="confirmed" labelOverride={`${confirmedCount} Confirmed`} />
            <StatusBadge status="unclear" labelOverride={`${unclearCount} Unclear`} />
            <StatusBadge status="missing" labelOverride={`${missingCount} Missing`} />
          </div>
        </div>

        <button
          type="button"
          disabled={aiLoading}
          onClick={handleClickImproveWithAi}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-violet-300 bg-violet-50 px-3.5 py-2 text-xs font-semibold text-violet-900 transition hover:bg-violet-100 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-violet-600 dark:border-violet-700 dark:bg-violet-950/50 dark:text-violet-200 dark:hover:bg-violet-900/50"
        >
          {aiLoading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              <span>Asking AI...</span>
            </>
          ) : (
            <>
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Improve with AI</span>
            </>
          )}
        </button>
      </div>

      {aiLoading && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2.5 rounded-xl border border-violet-300 bg-violet-50/80 px-4 py-3 text-xs font-medium text-violet-950 dark:border-violet-700 dark:bg-violet-950/40 dark:text-violet-100"
        >
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-violet-700 dark:text-violet-300" aria-hidden="true" />
          <span>Asking AI, this can take up to 30 seconds</span>
        </div>
      )}

      {/* One-time AI Consent Box */}
      {showAiConsentPrompt && (
        <div
          role="dialog"
          aria-label="AI extraction consent"
          className="rounded-2xl border border-violet-300 bg-violet-50/80 p-4 text-xs shadow-sm dark:border-violet-700 dark:bg-violet-950/40"
        >
          <p className="font-semibold text-violet-950 dark:text-violet-100">
            Opt-in AI extraction (protected by Evidence Lock)
          </p>
          <p className="mt-1 text-slate-700 dark:text-slate-300">
            Clicking <strong>Allow &amp; improve with AI</strong> sends your current request text to
            the external AI provider configured on the server. Any suggestion whose quote is not
            found verbatim in your text is discarded, and accepted items stay clearly marked.
            Without consent, BriefReady runs 100% locally using deterministic rules.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleConfirmAiConsent}
              className="min-h-10 rounded-lg bg-violet-700 px-3.5 py-2 font-semibold text-white hover:bg-violet-800 focus-visible:outline-2 focus-visible:outline-violet-600 dark:bg-violet-500 dark:text-slate-950"
            >
              Allow &amp; improve with AI
            </button>
            <button
              type="button"
              onClick={() => setShowAiConsentPrompt(false)}
              className="min-h-10 rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              Keep local only
            </button>
          </div>
        </div>
      )}

      {/* Friendly AI Error / Info Message */}
      {aiError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{aiError}</span>
        </div>
      )}

      {aiNotice && !aiError && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-300 bg-slate-100 px-4 py-3 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <div className="flex items-start gap-2.5">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-violet-600 dark:text-violet-400" aria-hidden="true" />
            <span>{aiNotice}</span>
          </div>
          {pendingAiCount > 0 && activeTab !== 'changes' && (
            <button
              type="button"
              onClick={() => setActiveTab('changes')}
              className="font-semibold text-violet-700 underline dark:text-violet-300"
            >
              Review {pendingAiCount} suggestion{pendingAiCount === 1 ? '' : 's'}
            </button>
          )}
        </div>
      )}

      {aiRejectedCount !== null && aiRejectedCount > 0 && activeTab !== 'changes' && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-950 dark:border-amber-700/80 dark:bg-amber-950/40 dark:text-amber-100"
        >
          <span>
            {aiRejectedCount} AI suggestion{aiRejectedCount === 1 ? '' : 's'} rejected: not found in the text.
          </span>
          {pendingAiCount > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('changes')}
              className="font-semibold underline"
            >
              Review {pendingAiCount} valid suggestion{pendingAiCount === 1 ? '' : 's'}
            </button>
          )}
        </div>
      )}

      {/* Split layout: Left = Source Text (always visible), Right = Review & Output Tabs */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-5">
          <OriginalPanel
            originalText={analysis.originalText}
            replies={replies}
            items={items}
            activeSourceId={activeSourceId}
            onChangeSourceId={setActiveSourceId}
            selectedItemId={selectedItemId}
            onSelectItem={handleSelectFromOriginal}
            onReanalyseRequest={onReanalyseRequest}
            onAddReply={handleAddReplyAndSwitch}
            isBusy={aiLoading}
          />
        </div>

        <div className="min-w-0 lg:col-span-7">
          <div
            role="tablist"
            aria-label="Review and output sections"
            className="mb-4 flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-slate-100/80 p-1.5 lg:flex-nowrap dark:border-slate-800 dark:bg-slate-900"
          >
            <button
              ref={(el) => {
                tabRefs.current[0] = el;
              }}
              type="button"
              role="tab"
              aria-selected={activeTab === 'review'}
              tabIndex={activeTab === 'review' ? 0 : -1}
              onKeyDown={(e) => handleTabKeyDown(e, 0)}
              onClick={() => setActiveTab('review')}
              className={`inline-flex min-h-10 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-2 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-sky-600 ${
                activeTab === 'review'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <ClipboardCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Review ({items.length})</span>
            </button>

            <button
              ref={(el) => {
                tabRefs.current[1] = el;
              }}
              type="button"
              role="tab"
              aria-selected={activeTab === 'changes'}
              tabIndex={activeTab === 'changes' ? 0 : -1}
              onKeyDown={(e) => handleTabKeyDown(e, 1)}
              onClick={() => setActiveTab('changes')}
              className={`inline-flex min-h-10 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-2 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-sky-600 ${
                activeTab === 'changes'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <GitPullRequestDraft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Changes{totalPendingChanges > 0 ? ` (${totalPendingChanges})` : ''}
              </span>
            </button>

            <button
              ref={(el) => {
                tabRefs.current[2] = el;
              }}
              type="button"
              role="tab"
              aria-selected={activeTab === 'brief'}
              tabIndex={activeTab === 'brief' ? 0 : -1}
              onKeyDown={(e) => handleTabKeyDown(e, 2)}
              onClick={() => setActiveTab('brief')}
              className={`inline-flex min-h-10 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-2 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-sky-600 ${
                activeTab === 'brief'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <FileSpreadsheet className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Brief</span>
            </button>

            <button
              ref={(el) => {
                tabRefs.current[3] = el;
              }}
              type="button"
              role="tab"
              aria-selected={activeTab === 'checklist'}
              tabIndex={activeTab === 'checklist' ? 0 : -1}
              onKeyDown={(e) => handleTabKeyDown(e, 3)}
              onClick={() => setActiveTab('checklist')}
              className={`inline-flex min-h-10 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-2 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-sky-600 ${
                activeTab === 'checklist'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <ListChecks className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Checklist ({checklist.length})</span>
            </button>

            <button
              ref={(el) => {
                tabRefs.current[4] = el;
              }}
              type="button"
              role="tab"
              aria-selected={activeTab === 'questions'}
              tabIndex={activeTab === 'questions' ? 0 : -1}
              onKeyDown={(e) => handleTabKeyDown(e, 4)}
              onClick={() => setActiveTab('questions')}
              className={`inline-flex min-h-10 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-2 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-sky-600 ${
                activeTab === 'questions'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <MessageSquareQuote className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Questions ({questions.length})</span>
            </button>

            <button
              ref={(el) => {
                tabRefs.current[5] = el;
              }}
              type="button"
              role="tab"
              aria-selected={activeTab === 'history'}
              tabIndex={activeTab === 'history' ? 0 : -1}
              onKeyDown={(e) => handleTabKeyDown(e, 5)}
              onClick={() => setActiveTab('history')}
              className={`inline-flex min-h-10 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-2 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-sky-600 ${
                activeTab === 'history'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <History className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>History ({versions.length})</span>
            </button>
          </div>

          <div role="tabpanel">
            {activeTab === 'review' && (
              <ReviewCardsPanel
                items={items}
                selectedItemId={selectedItemId}
                onSelectItem={handleSelectFromCard}
              />
            )}

            {activeTab === 'changes' && (
              <ReviewChangesPanel
                proposals={proposals}
                replies={replies}
                aiSuggestions={aiSuggestions}
                aiRejectedCount={aiRejectedCount}
                onResolveProposal={onResolveProposal}
                onApproveAll={onApproveAllProposals}
                onAcceptAi={onAcceptAiSuggestion}
                onDismissAi={onDismissAiSuggestion}
                onJumpToSource={handleJumpToSource}
              />
            )}

            {activeTab === 'brief' && (
              <BriefTab
                originalText={analysis.originalText}
                items={items}
                sections={brief}
                extractedSections={analysis.brief}
                checklist={checklist}
                questions={questions}
                replies={replies}
                proposals={proposals}
                onChangeSection={onChangeBriefSection}
                onAcceptNewExtracted={onAcceptNewExtracted}
                onExportUsed={onExportUsed}
              />
            )}

            {activeTab === 'checklist' && (
              <ChecklistTab
                items={checklist}
                onToggle={onToggleChecklist}
                onEdit={onEditChecklist}
                onAdd={onAddChecklist}
                onDelete={onDeleteChecklist}
                onRestore={onRestoreChecklist}
                onExportUsed={onExportUsed}
              />
            )}

            {activeTab === 'questions' && (
              <QuestionsTab
                questions={questions}
                onEdit={onEditQuestion}
                onChangePriority={onChangeQuestionPriority}
                onMove={onMoveQuestion}
                onDelete={onDeleteQuestion}
                onAdd={(text, prio) => onAddQuestion(text, prio)}
                onRestore={onRestoreQuestion}
                onExportUsed={onExportUsed}
              />
            )}

            {activeTab === 'history' && (
              <VersionHistoryPanel
                versions={versions}
                viewingVersionId={viewingVersionId}
                onSelectVersion={setViewingVersionId}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
