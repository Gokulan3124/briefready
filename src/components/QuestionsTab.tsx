import { useState } from 'react';
import { ArrowDown, ArrowUp, Check, Copy, Plus, RotateCcw, Send, Trash2 } from 'lucide-react';
import type { Priority, QuestionItem } from '../engine/types';
import { formatQuestionsForCopy } from '../utils/formatters';
import { copyToClipboard } from '../utils/clipboard';
import { StatusBadge } from './StatusBadge';

interface QuestionsTabProps {
  questions: QuestionItem[];
  onEdit: (id: string, text: string) => void;
  onChangePriority: (id: string, priority: Priority) => void;
  onMove: (index: number, direction: -1 | 1) => void;
  onDelete: (id: string) => void;
  onAdd: (text: string, priority: Priority) => void;
  onRestore?: (question: QuestionItem, index: number) => void;
  onExportUsed?: () => void;
}

const PRIORITY_STYLE = {
  P1: 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200',
  P2: 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200',
  P3: 'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
} as const;

export function QuestionsTab({
  questions,
  onEdit,
  onChangePriority,
  onMove,
  onDelete,
  onAdd,
  onRestore,
  onExportUsed,
}: QuestionsTabProps) {
  const [newQuestion, setNewQuestion] = useState('');
  const [newPriority, setNewPriority] = useState<Priority>('P1');
  const [copied, setCopied] = useState(false);
  const [lastDeleted, setLastDeleted] = useState<{ question: QuestionItem; index: number } | null>(
    null,
  );

  const handleCopy = async () => {
    const ok = await copyToClipboard(formatQuestionsForCopy(questions));
    if (ok) {
      setCopied(true);
      onExportUsed?.();
      window.setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newQuestion.trim();
    if (!trimmed) return;
    onAdd(trimmed, newPriority);
    setNewQuestion('');
  };

  const handleDelete = (q: QuestionItem, idx: number) => {
    setLastDeleted({ question: q, index: idx });
    onDelete(q.id);
  };

  const handleUndoDelete = () => {
    if (!lastDeleted || !onRestore) return;
    onRestore(lastDeleted.question, lastDeleted.index);
    setLastDeleted(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900/60">
        <p className="text-xs text-slate-600 dark:text-slate-300">
          Ordered by priority (<strong>P1 Scope</strong> &rarr; <strong>P2 Schedule/Budget</strong>{' '}
          &rarr; <strong>P3 Polish</strong>). Top 5 are tagged <strong>Send first</strong>.
        </p>

        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copy questions</span>
            </>
          )}
        </button>
      </div>

      {lastDeleted && onRestore && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-300 bg-slate-100 px-3.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
        >
          <span className="text-slate-700 dark:text-slate-200">
            Removed question: &ldquo;{lastDeleted.question.question}&rdquo;
          </span>
          <button
            type="button"
            onClick={handleUndoDelete}
            className="inline-flex items-center gap-1 font-semibold text-sky-700 hover:underline dark:text-sky-400"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>Undo</span>
          </button>
        </div>
      )}

      <form onSubmit={handleAddSubmit} className="flex flex-wrap gap-2">
        <label htmlFor="new-question-input" className="sr-only">
          Add custom client question
        </label>
        <input
          id="new-question-input"
          type="text"
          value={newQuestion}
          onChange={(e) => setNewQuestion(e.target.value)}
          placeholder="Add your own follow-up question for the client..."
          className="min-h-10 min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/30 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-400"
        />
        <label htmlFor="new-question-priority" className="sr-only">
          Custom question priority
        </label>
        <select
          id="new-question-priority"
          aria-label="New question priority"
          value={newPriority}
          onChange={(e) => setNewPriority(e.target.value as Priority)}
          className="min-h-10 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/30 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        >
          <option value="P1">P1</option>
          <option value="P2">P2</option>
          <option value="P3">P3</option>
        </select>
        <button
          type="submit"
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add</span>
        </button>
      </form>

      {questions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
          No open questions left!
        </div>
      ) : (
        <ol className="space-y-2.5">
          {questions.map((q, index) => {
            const isSendFirst = index < 5;

            return (
              <li
                key={q.id}
                className={`rounded-xl border p-3.5 ${
                  q.answered
                    ? 'border-emerald-200 bg-emerald-50/30 dark:border-emerald-900/60 dark:bg-emerald-950/15'
                    : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                }`}
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                      #{index + 1}
                    </span>
                    {q.source === 'user' ? (
                      <select
                        aria-label={`Priority for question ${index + 1}`}
                        value={q.priority}
                        onChange={(e) => onChangePriority(q.id, e.target.value as Priority)}
                        className={`min-h-10 rounded-full border px-2.5 py-1 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-sky-500 ${PRIORITY_STYLE[q.priority]}`}
                      >
                        <option value="P1">P1</option>
                        <option value="P2">P2</option>
                        <option value="P3">P3</option>
                      </select>
                    ) : (
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${PRIORITY_STYLE[q.priority]}`}
                      >
                        {q.priority}
                      </span>
                    )}
                    {isSendFirst && !q.answered && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-sky-300 bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-800 dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-200">
                        <Send className="h-3 w-3" aria-hidden="true" />
                        <span>Send first</span>
                      </span>
                    )}
                    {q.answered && <StatusBadge status="answered" />}
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      {q.topic}
                    </span>
                    {q.source === 'user' && <StatusBadge status="user" />}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => onMove(index, -1)}
                      aria-label={`Move question ${index + 1} up`}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 disabled:opacity-30 focus-visible:outline-2 focus-visible:outline-sky-600 dark:text-slate-400 dark:hover:bg-slate-800"
                    >
                      <ArrowUp className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={index === questions.length - 1}
                      onClick={() => onMove(index, 1)}
                      aria-label={`Move question ${index + 1} down`}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 disabled:opacity-30 focus-visible:outline-2 focus-visible:outline-sky-600 dark:text-slate-400 dark:hover:bg-slate-800"
                    >
                      <ArrowDown className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(q, index)}
                      aria-label={`Delete question ${index + 1}`}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-2 focus-visible:outline-sky-600 dark:text-slate-400 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <textarea
                  value={q.question}
                  rows={2}
                  aria-label={`Edit question ${index + 1}`}
                  onChange={(e) => onEdit(q.id, e.target.value)}
                  className="w-full resize-y rounded-lg border border-slate-200 bg-slate-50/60 p-2.5 text-sm text-slate-800 focus:border-sky-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/25 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100 dark:focus:bg-slate-950"
                />

                {q.answered && q.answerQuote && (
                  <p className="mt-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                    Answered in reply: &ldquo;{q.answerQuote}&rdquo;
                  </p>
                )}

                <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Why ask: {q.reason}
                </p>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
