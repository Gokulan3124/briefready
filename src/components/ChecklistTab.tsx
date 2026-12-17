import { useState } from 'react';
import { Check, Copy, Plus, RotateCcw, Trash2 } from 'lucide-react';
import type { ChecklistItem } from '../engine/types';
import { formatChecklistForCopy } from '../utils/formatters';
import { copyToClipboard } from '../utils/clipboard';
import { StatusBadge } from './StatusBadge';

interface ChecklistTabProps {
  items: ChecklistItem[];
  onToggle: (id: string) => void;
  onEdit: (id: string, text: string) => void;
  onAdd: (text: string) => void;
  onDelete: (id: string) => void;
  onRestore?: (item: ChecklistItem, index: number) => void;
  onExportUsed?: () => void;
}

export function ChecklistTab({
  items,
  onToggle,
  onEdit,
  onAdd,
  onDelete,
  onRestore,
  onExportUsed,
}: ChecklistTabProps) {
  const [newText, setNewText] = useState('');
  const [copied, setCopied] = useState(false);
  const [lastDeleted, setLastDeleted] = useState<{ item: ChecklistItem; index: number } | null>(null);

  const handleCopy = async () => {
    const ok = await copyToClipboard(formatChecklistForCopy(items));
    if (ok) {
      setCopied(true);
      onExportUsed?.();
      window.setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newText.trim();
    if (!trimmed) return;
    onAdd(trimmed);
    setNewText('');
  };

  const handleDelete = (item: ChecklistItem, index: number) => {
    setLastDeleted({ item, index });
    onDelete(item.id);
  };

  const handleUndoDelete = () => {
    if (!lastDeleted || !onRestore) return;
    onRestore(lastDeleted.item, lastDeleted.index);
    setLastDeleted(null);
  };

  const completedCount = items.filter((i) => i.checked).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900/60">
        <div className="text-xs text-slate-600 dark:text-slate-300">
          <strong>
            {completedCount} / {items.length}
          </strong>{' '}
          checked — includes confirmed deliverables and unresolved decisions.
        </div>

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
              <span>Copy checklist</span>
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
            Removed checklist item: &ldquo;{lastDeleted.item.text}&rdquo;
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

      <form onSubmit={handleAddSubmit} className="flex gap-2">
        <label htmlFor="new-checklist-item" className="sr-only">
          Add checklist item
        </label>
        <input
          id="new-checklist-item"
          type="text"
          value={newText}
          onChange={(e) => setNewText(e.target.value)}
          placeholder="Add a custom deliverable or decision check..."
          className="min-h-10 flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/30 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-400"
        />
        <button
          type="submit"
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add</span>
        </button>
      </form>

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
          No checklist items yet. Add one above.
        </div>
      ) : (
        <ul className="space-y-2">
          {items.map((item, idx) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
            >
              <label className="inline-flex min-h-10 min-w-10 cursor-pointer items-center justify-center rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800">
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={() => onToggle(item.id)}
                  aria-label={`Mark "${item.text}" as ${item.checked ? 'incomplete' : 'complete'}`}
                  className="h-4 w-4 shrink-0 rounded border-slate-300 text-sky-600 focus:ring-2 focus:ring-sky-500"
                />
              </label>

              <input
                type="text"
                value={item.text}
                aria-label="Edit checklist item text"
                onChange={(e) => onEdit(item.id, e.target.value)}
                className={`min-h-10 min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-2 py-1.5 text-sm focus:border-sky-400 focus:bg-slate-50 focus:outline-none dark:focus:bg-slate-950 ${
                  item.checked
                    ? 'text-slate-500 line-through dark:text-slate-400'
                    : 'text-slate-800 dark:text-slate-100'
                }`}
              />

              <div className="flex flex-wrap items-center gap-1.5">
                {item.resolvedByReply && (
                  <StatusBadge status="reply" labelOverride="Resolved by reply" />
                )}
                {item.source === 'user' ? (
                  <StatusBadge status="user" />
                ) : item.source === 'reply' ? (
                  <StatusBadge status="reply" />
                ) : item.source === 'ai' ? (
                  <StatusBadge status="ai" labelOverride="AI-verified" />
                ) : (
                  <StatusBadge status={item.status} />
                )}

                <button
                  type="button"
                  onClick={() => handleDelete(item, idx)}
                  aria-label={`Delete checklist item: ${item.text}`}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-2 focus-visible:outline-sky-600 dark:text-slate-400 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
