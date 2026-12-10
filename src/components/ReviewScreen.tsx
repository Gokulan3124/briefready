import { useState } from 'react';
import { AlertTriangle, ClipboardCheck, FileSpreadsheet, ListChecks, MessageSquareQuote } from 'lucide-react';
import type {
  AnalysisResult,
  BriefSection,
  BriefSectionKey,
  ChecklistItem,
  QuestionItem,
} from '../engine/types';
import { BriefTab } from './BriefTab';
import { ChecklistTab } from './ChecklistTab';
import { OriginalPanel } from './OriginalPanel';
import { QuestionsTab } from './QuestionsTab';
import { ReviewCardsPanel } from './ReviewCardsPanel';
import { StatusBadge } from './StatusBadge';

type RightTab = 'review' | 'brief' | 'checklist' | 'questions';

interface ReviewScreenProps {
  analysis: AnalysisResult;
  brief: BriefSection[];
  checklist: ChecklistItem[];
  questions: QuestionItem[];
  onChangeBriefSection: (key: BriefSectionKey, content: string, source: 'request' | 'user') => void;
  onToggleChecklist: (id: string) => void;
  onEditChecklist: (id: string, text: string) => void;
  onAddChecklist: (text: string) => void;
  onDeleteChecklist: (id: string) => void;
  onEditQuestion: (id: string, text: string) => void;
  onMoveQuestion: (index: number, direction: -1 | 1) => void;
  onDeleteQuestion: (id: string) => void;
  onAddQuestion: (text: string) => void;
}

export function ReviewScreen({
  analysis,
  brief,
  checklist,
  questions,
  onChangeBriefSection,
  onToggleChecklist,
  onEditChecklist,
  onAddChecklist,
  onDeleteChecklist,
  onEditQuestion,
  onMoveQuestion,
  onDeleteQuestion,
  onAddQuestion,
}: ReviewScreenProps) {
  const [activeTab, setActiveTab] = useState<RightTab>('review');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  const handleSelectFromOriginal = (itemId: string) => {
    setSelectedItemId(itemId);
    setActiveTab('review');
  };

  const handleSelectFromCard = (itemId: string) => {
    setSelectedItemId(itemId);
  };

  const noProjectDetails = analysis.stats.confirmed === 0 && analysis.stats.unclear === 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      {noProjectDetails && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 shadow-sm dark:border-amber-700/80 dark:bg-amber-950/50 dark:text-amber-100"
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

      {/* Top summary strip */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="text-sm font-semibold text-slate-900 dark:text-white">
          Extraction summary
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status="confirmed" labelOverride={`${analysis.stats.confirmed} Confirmed`} />
          <StatusBadge status="unclear" labelOverride={`${analysis.stats.unclear} Unclear`} />
          <StatusBadge status="missing" labelOverride={`${analysis.stats.missing} Missing`} />
        </div>
      </div>

      {/* Split layout: Left = Original Request (always visible), Right = Review & Output Tabs */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <OriginalPanel
            originalText={analysis.originalText}
            items={analysis.items}
            selectedItemId={selectedItemId}
            onSelectItem={handleSelectFromOriginal}
          />
        </div>

        <div className="lg:col-span-7">
          <div className="mb-4 flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-slate-100/80 p-1.5 dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'review'}
              onClick={() => setActiveTab('review')}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-sky-600 sm:text-sm ${
                activeTab === 'review'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <ClipboardCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Review ({analysis.items.length})</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'brief'}
              onClick={() => setActiveTab('brief')}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-sky-600 sm:text-sm ${
                activeTab === 'brief'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <FileSpreadsheet className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Brief</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'checklist'}
              onClick={() => setActiveTab('checklist')}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-sky-600 sm:text-sm ${
                activeTab === 'checklist'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <ListChecks className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Checklist ({checklist.length})</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'questions'}
              onClick={() => setActiveTab('questions')}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-sky-600 sm:text-sm ${
                activeTab === 'questions'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <MessageSquareQuote className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Questions ({questions.length})</span>
            </button>
          </div>

          <div role="tabpanel">
            {activeTab === 'review' && (
              <ReviewCardsPanel
                items={analysis.items}
                selectedItemId={selectedItemId}
                onSelectItem={handleSelectFromCard}
              />
            )}

            {activeTab === 'brief' && (
              <BriefTab
                sections={brief}
                extractedSections={analysis.brief}
                onChangeSection={onChangeBriefSection}
              />
            )}

            {activeTab === 'checklist' && (
              <ChecklistTab
                items={checklist}
                onToggle={onToggleChecklist}
                onEdit={onEditChecklist}
                onAdd={onAddChecklist}
                onDelete={onDeleteChecklist}
              />
            )}

            {activeTab === 'questions' && (
              <QuestionsTab
                questions={questions}
                onEdit={onEditQuestion}
                onMove={onMoveQuestion}
                onDelete={onDeleteQuestion}
                onAdd={onAddQuestion}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
