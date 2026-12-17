import { useEffect, useRef, useState } from 'react';
import type { Category, Item, Status } from '../engine/types';
import { StatusBadge } from './StatusBadge';

interface ReviewCardsPanelProps {
  items: Item[];
  selectedItemId: string | null;
  onSelectItem: (itemId: string) => void;
}

const CATEGORY_ORDER: Array<{ key: Category; label: string }> = [
  { key: 'deliverables', label: 'Deliverables' },
  { key: 'features', label: 'Features' },
  { key: 'constraints', label: 'Constraints' },
  { key: 'dates', label: 'Dates' },
  { key: 'responsibilities', label: 'Responsibilities' },
  { key: 'vague', label: 'Vague wording' },
  { key: 'open_decisions', label: 'Open decisions' },
];

export function ReviewCardsPanel({
  items,
  selectedItemId,
  onSelectItem,
}: ReviewCardsPanelProps) {
  const [filter, setFilter] = useState<'all' | Status>('all');
  const cardRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    if (selectedItemId && cardRefs.current[selectedItemId]) {
      cardRefs.current[selectedItemId]?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }
  }, [selectedItemId]);

  const filteredItems = filter === 'all' ? items : items.filter((it) => it.status === filter);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter review cards by status">
          {(['all', 'confirmed', 'unclear', 'missing'] as const).map((statusKey) => {
            const active = filter === statusKey;
            const count =
              statusKey === 'all'
                ? items.length
                : items.filter((i) => i.status === statusKey).length;
            const label =
              statusKey === 'all'
                ? 'All'
                : statusKey.charAt(0).toUpperCase() + statusKey.slice(1);
            return (
              <button
                key={statusKey}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(statusKey)}
                className={`min-h-10 rounded-lg px-3 py-2 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {label} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {filteredItems.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
          No items match the selected filter.
        </div>
      ) : (
        <div className="space-y-6">
          {CATEGORY_ORDER.map((cat) => {
            const group = filteredItems.filter((it) => it.category === cat.key);
            if (group.length === 0) return null;

            return (
              <section key={cat.key} aria-labelledby={`cat-${cat.key}`} className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3
                    id={`cat-${cat.key}`}
                    className="text-xs font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400"
                  >
                    {cat.label} ({group.length})
                  </h3>
                </div>

                <div className="grid grid-cols-1 gap-2.5">
                  {group.map((item) => {
                    const isSelected = item.id === selectedItemId;
                    const hasQuote = item.quote !== undefined;

                    return (
                      <button
                        key={item.id}
                        ref={(el) => {
                          cardRefs.current[item.id] = el;
                        }}
                        type="button"
                        onClick={() => onSelectItem(item.id)}
                        aria-pressed={isSelected}
                        className={`w-full rounded-xl border p-3.5 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${
                          isSelected
                            ? 'border-sky-500 bg-sky-50/70 ring-2 ring-sky-500/30 dark:border-sky-400 dark:bg-sky-950/40'
                            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700 dark:hover:bg-slate-800/70'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <span className="text-sm font-semibold text-slate-900 dark:text-white">
                            {item.title}
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {item.source === 'reply' && <StatusBadge status="reply" />}
                            {item.source === 'ai' && (
                              <StatusBadge status="ai" labelOverride="AI-verified" />
                            )}
                            <StatusBadge status={item.status} />
                          </div>
                        </div>

                        {hasQuote && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            <blockquote className="rounded-md border border-slate-200 bg-slate-100/90 px-2 py-0.5 font-mono text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                              &ldquo;{item.quote}&rdquo;
                            </blockquote>
                            {item.secondaryQuote && (
                              <>
                                <span className="self-center text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                                  vs
                                </span>
                                <blockquote className="rounded-md border border-slate-200 bg-slate-100/90 px-2 py-0.5 font-mono text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                                  &ldquo;{item.secondaryQuote}&rdquo;
                                </blockquote>
                              </>
                            )}
                          </div>
                        )}

                        <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                          {item.reason}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
