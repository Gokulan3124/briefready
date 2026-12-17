import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, FileText, MessageSquarePlus, Pencil, RefreshCw, Sparkles } from 'lucide-react';
import { SAMPLE_CLIENT_REPLY } from '../data/samples';
import type { ClientReply, Item } from '../engine/types';

export const MAX_SOURCE_CHARS = 5000;
const MIN_SOURCE_CHARS = 10;

interface OriginalPanelProps {
  originalText: string;
  replies: ClientReply[];
  items: Item[];
  activeSourceId: string;
  onChangeSourceId: (sourceId: string) => void;
  selectedItemId: string | null;
  onSelectItem: (itemId: string) => void;
  onReanalyseRequest: (newText: string) => void;
  onAddReply: (replyText: string) => void;
  isBusy?: boolean;
}

interface TextSlice {
  start: number;
  end: number;
  text: string;
  coveringItems: Item[];
}

function buildAtomicSlices(sourceText: string, items: Item[], sourceId: string): TextSlice[] {
  const boundaries = new Set<number>([0, sourceText.length]);
  const spanEntries: Array<{ item: Item; start: number; end: number }> = [];

  for (const item of items) {
    const itemPrimarySource = item.sourceId ?? 'request';
    if (
      itemPrimarySource === sourceId &&
      item.quote !== undefined &&
      typeof item.start === 'number' &&
      typeof item.end === 'number' &&
      item.start >= 0 &&
      item.end <= sourceText.length &&
      item.start < item.end
    ) {
      boundaries.add(item.start);
      boundaries.add(item.end);
      spanEntries.push({ item, start: item.start, end: item.end });
    }

    const itemSecondarySource = item.secondarySourceId ?? itemPrimarySource;
    if (
      itemSecondarySource === sourceId &&
      item.secondaryQuote !== undefined &&
      typeof item.secondaryStart === 'number' &&
      typeof item.secondaryEnd === 'number' &&
      item.secondaryStart >= 0 &&
      item.secondaryEnd <= sourceText.length &&
      item.secondaryStart < item.secondaryEnd
    ) {
      boundaries.add(item.secondaryStart);
      boundaries.add(item.secondaryEnd);
      spanEntries.push({ item, start: item.secondaryStart, end: item.secondaryEnd });
    }
  }

  const sorted = Array.from(boundaries).sort((a, b) => a - b);
  const slices: TextSlice[] = [];

  for (let i = 0; i < sorted.length - 1; i++) {
    const start = sorted[i];
    const end = sorted[i + 1];
    if (start >= end) continue;
    const coveringItems = spanEntries
      .filter((sp) => sp.start <= start && sp.end >= end)
      .map((sp) => sp.item);

    slices.push({
      start,
      end,
      text: sourceText.slice(start, end),
      coveringItems,
    });
  }

  return slices;
}

export function OriginalPanel({
  originalText,
  replies,
  items,
  activeSourceId,
  onChangeSourceId,
  selectedItemId,
  onSelectItem,
  onReanalyseRequest,
  onAddReply,
  isBusy = false,
}: OriginalPanelProps) {
  const [editingRequest, setEditingRequest] = useState(false);
  const [editDraft, setEditDraft] = useState(originalText);
  const [editError, setEditError] = useState<string | null>(null);

  const [addingReply, setAddingReply] = useState(false);
  const [replyDraft, setReplyDraft] = useState('');
  const [replyError, setReplyError] = useState<string | null>(null);

  useEffect(() => {
    setEditDraft(originalText);
  }, [originalText]);

  const activeReply = replies.find((r) => r.id === activeSourceId);
  const activeText = activeSourceId === 'request' ? originalText : (activeReply?.text ?? originalText);

  const slices = useMemo(
    () => buildAtomicSlices(activeText, items, activeSourceId),
    [activeText, items, activeSourceId],
  );
  const firstActiveRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (selectedItemId && firstActiveRef.current) {
      firstActiveRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [selectedItemId, activeSourceId]);

  const handleOpenEdit = () => {
    onChangeSourceId('request');
    setEditDraft(originalText);
    setEditError(null);
    setEditingRequest(true);
    setAddingReply(false);
  };

  const handleSubmitEdit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = editDraft.trim();
    if (trimmed.length < MIN_SOURCE_CHARS || trimmed.split(/\s+/).length < 2) {
      setEditError(`Request text must be at least ${MIN_SOURCE_CHARS} characters and 2 words.`);
      return;
    }
    setEditError(null);
    setEditingRequest(false);
    onReanalyseRequest(editDraft.slice(0, MAX_SOURCE_CHARS));
  };

  const handleSubmitReply = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = replyDraft.trim();
    if (trimmed.length < 3) {
      setReplyError('Please paste the client reply before analysing.');
      return;
    }
    if (replies.some((r) => r.text.trim() === trimmed)) {
      setReplyError('This exact reply was already added.');
      return;
    }
    setReplyError(null);
    onAddReply(replyDraft.slice(0, MAX_SOURCE_CHARS));
    setReplyDraft('');
    setAddingReply(false);
  };

  let assignedActiveRef = false;

  return (
    <aside
      aria-label="Original client request and replies"
      className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:sticky lg:top-20 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Source text
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm border border-emerald-400 bg-emerald-200/80 dark:border-emerald-600 dark:bg-emerald-800/70" />
            Confirmed
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm border border-amber-400 bg-amber-200/80 dark:border-amber-600 dark:bg-amber-800/70" />
            Unclear
          </span>
        </div>
      </div>

      {/* Source Tabs: Request, Reply 1, Reply 2... */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Source message tabs">
          <button
            type="button"
            role="tab"
            aria-selected={activeSourceId === 'request'}
            onClick={() => onChangeSourceId('request')}
            className={`min-h-10 rounded-lg px-3 py-2 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-sky-600 ${
              activeSourceId === 'request'
                ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950'
                : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            Request
          </button>

          {replies.map((r) => (
            <button
              key={r.id}
              type="button"
              role="tab"
              aria-selected={activeSourceId === r.id}
              onClick={() => {
                setEditingRequest(false);
                onChangeSourceId(r.id);
              }}
              className={`min-h-10 rounded-lg px-3 py-2 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-sky-600 ${
                activeSourceId === r.id
                  ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950'
                  : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {!editingRequest && (
            <button
              type="button"
              disabled={isBusy}
              onClick={handleOpenEdit}
              className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-sky-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Edit request</span>
            </button>
          )}
          <button
            type="button"
            disabled={isBusy}
            onClick={() => {
              setAddingReply((v) => !v);
              setEditingRequest(false);
              setReplyError(null);
            }}
            className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-teal-300 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-teal-600 dark:border-teal-700 dark:bg-teal-950/60 dark:text-teal-200"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add client reply</span>
          </button>
        </div>
      </div>

      {/* Inline Edit & Re-analyse form */}
      {editingRequest && (
        <form
          onSubmit={handleSubmitEdit}
          className="space-y-2.5 rounded-xl border border-sky-300 bg-sky-50/50 p-3 dark:border-sky-800 dark:bg-sky-950/20"
        >
          <label
            htmlFor="edit-request-textarea"
            className="block text-xs font-semibold text-slate-800 dark:text-slate-200"
          >
            Edit original request (user edits &amp; ticks will be preserved)
          </label>
          <textarea
            id="edit-request-textarea"
            value={editDraft}
            onChange={(e) => setEditDraft(e.target.value.slice(0, MAX_SOURCE_CHARS))}
            maxLength={MAX_SOURCE_CHARS}
            rows={6}
            className="w-full resize-y rounded-lg border border-slate-300 bg-white p-2.5 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/25 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
          {editError && (
            <div role="alert" className="flex items-center gap-1.5 text-xs font-medium text-rose-700 dark:text-rose-300">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{editError}</span>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {editDraft.length.toLocaleString()} / {MAX_SOURCE_CHARS.toLocaleString()} chars
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingRequest(false);
                  setEditError(null);
                }}
                className="min-h-10 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-sky-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isBusy}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-sky-600 dark:bg-sky-500 dark:text-slate-950"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Re-analyse</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Inline Add Client Reply form */}
      {addingReply && (
        <form
          onSubmit={handleSubmitReply}
          className="space-y-2.5 rounded-xl border border-teal-300 bg-teal-50/50 p-3 dark:border-teal-800 dark:bg-teal-950/20"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="client-reply-textarea"
              className="text-xs font-semibold text-slate-800 dark:text-slate-200"
            >
              Paste client reply (nothing changes until you approve proposals)
            </label>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => {
                setReplyDraft(SAMPLE_CLIENT_REPLY);
                setReplyError(null);
              }}
              className="inline-flex min-h-10 items-center gap-1 rounded-md border border-teal-300 bg-white px-3 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-teal-600 dark:border-teal-700 dark:bg-slate-900 dark:text-teal-200"
            >
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              <span>Try sample reply</span>
            </button>
          </div>
          <textarea
            id="client-reply-textarea"
            value={replyDraft}
            onChange={(e) => {
              setReplyDraft(e.target.value.slice(0, MAX_SOURCE_CHARS));
              if (replyError) setReplyError(null);
            }}
            maxLength={MAX_SOURCE_CHARS}
            rows={4}
            placeholder="e.g. Budget is ₹50,000, launch by 20 Jan 2027, and we will provide all photos and copy."
            className="w-full resize-y rounded-lg border border-slate-300 bg-white p-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/25 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
          {replyError && (
            <div role="alert" className="flex items-center gap-1.5 text-xs font-medium text-rose-700 dark:text-rose-300">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{replyError}</span>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {replyDraft.length.toLocaleString()} / {MAX_SOURCE_CHARS.toLocaleString()} chars
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setAddingReply(false);
                  setReplyError(null);
                }}
                className="min-h-10 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isBusy}
                className="min-h-10 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-teal-600 dark:bg-teal-500 dark:text-slate-950"
              >
                Analyse reply
              </button>
            </div>
          </div>
        </form>
      )}

      {!editingRequest && (
        <>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Click any highlighted phrase to inspect its review card, or click a card to jump here.
          </p>

          <div className="max-h-[55vh] overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 text-sm leading-7 whitespace-pre-wrap text-slate-800 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-200">
            {slices.map((slice) => {
              if (slice.coveringItems.length === 0) {
                return <span key={`${slice.start}-${slice.end}`}>{slice.text}</span>;
              }

              const clickTargetItem = slice.coveringItems
                .slice()
                .sort((a, b) => {
                  if (a.status !== b.status) return a.status === 'unclear' ? -1 : 1;
                  const lenA = (a.end ?? 0) - (a.start ?? 0);
                  const lenB = (b.end ?? 0) - (b.start ?? 0);
                  return lenA - lenB;
                })[0];

              const isSelected = slice.coveringItems.some((it) => it.id === selectedItemId);
              const isUnclear = clickTargetItem.status === 'unclear';

              let refProp: ((el: HTMLButtonElement | null) => void) | undefined;
              if (isSelected && !assignedActiveRef) {
                assignedActiveRef = true;
                refProp = (el) => {
                  firstActiveRef.current = el;
                };
              }

              const colorClass = isUnclear
                ? 'bg-amber-200/75 text-amber-950 decoration-amber-600 underline decoration-wavy underline-offset-2 hover:bg-amber-300/80 dark:bg-amber-500/30 dark:text-amber-100 dark:decoration-amber-400'
                : 'bg-emerald-200/70 text-emerald-950 decoration-emerald-600 underline underline-offset-2 hover:bg-emerald-300/80 dark:bg-emerald-500/25 dark:text-emerald-100 dark:decoration-emerald-400';

              const activeRing = isSelected
                ? 'ring-2 ring-sky-500 ring-offset-1 dark:ring-sky-400 dark:ring-offset-slate-950 font-semibold'
                : '';

              return (
                <button
                  key={`${slice.start}-${slice.end}`}
                  ref={refProp}
                  type="button"
                  onClick={() => onSelectItem(clickTargetItem.id)}
                  title={`${clickTargetItem.title} (${clickTargetItem.status})`}
                  aria-label={`Highlight: ${slice.text}. ${clickTargetItem.title}`}
                  className={`inline cursor-pointer rounded px-0.5 text-left transition focus-visible:outline-2 focus-visible:outline-sky-600 ${colorClass} ${activeRing}`}
                >
                  {slice.text}
                </button>
              );
            })}
          </div>
        </>
      )}
    </aside>
  );
}
