import { useEffect, useMemo, useRef } from 'react';
import { FileText } from 'lucide-react';
import type { Item } from '../engine/types';

interface OriginalPanelProps {
  originalText: string;
  items: Item[];
  selectedItemId: string | null;
  onSelectItem: (itemId: string) => void;
}

interface TextSlice {
  start: number;
  end: number;
  text: string;
  coveringItems: Item[];
}

function buildAtomicSlices(originalText: string, items: Item[]): TextSlice[] {
  const boundaries = new Set<number>([0, originalText.length]);
  const spanEntries: Array<{ item: Item; start: number; end: number }> = [];

  for (const item of items) {
    if (
      item.quote !== undefined &&
      typeof item.start === 'number' &&
      typeof item.end === 'number' &&
      item.start >= 0 &&
      item.end <= originalText.length &&
      item.start < item.end
    ) {
      boundaries.add(item.start);
      boundaries.add(item.end);
      spanEntries.push({ item, start: item.start, end: item.end });
    }
    if (
      item.secondaryQuote !== undefined &&
      typeof item.secondaryStart === 'number' &&
      typeof item.secondaryEnd === 'number' &&
      item.secondaryStart >= 0 &&
      item.secondaryEnd <= originalText.length &&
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
      text: originalText.slice(start, end),
      coveringItems,
    });
  }

  return slices;
}

export function OriginalPanel({
  originalText,
  items,
  selectedItemId,
  onSelectItem,
}: OriginalPanelProps) {
  const slices = useMemo(() => buildAtomicSlices(originalText, items), [originalText, items]);
  const firstActiveRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (selectedItemId && firstActiveRef.current) {
      firstActiveRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [selectedItemId]);

  let assignedActiveRef = false;

  return (
    <aside
      aria-label="Original client request"
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:sticky lg:top-20 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Original request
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

      <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
        Click any highlighted phrase to inspect its review card, or click a card to jump here.
      </p>

      <div className="max-h-[55vh] overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 text-sm leading-7 whitespace-pre-wrap text-slate-800 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-200">
        {slices.map((slice) => {
          if (slice.coveringItems.length === 0) {
            return <span key={`${slice.start}-${slice.end}`}>{slice.text}</span>;
          }

          // Prefer the tightest (most specific) or unclear span on click so inner tokens like "modern"
          // inside "Build a modern website" remain directly clickable even when the outer card is selected.
          const clickTargetItem =
            slice.coveringItems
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
    </aside>
  );
}
