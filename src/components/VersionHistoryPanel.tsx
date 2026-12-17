import { ArrowLeft, Eye, History } from 'lucide-react';
import type { VersionEntry } from '../engine/types';
import { StatusBadge } from './StatusBadge';

interface VersionHistoryPanelProps {
  versions: VersionEntry[];
  viewingVersionId: string | null;
  onSelectVersion: (versionId: string | null) => void;
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export function VersionHistoryPanel({
  versions,
  viewingVersionId,
  onSelectVersion,
}: VersionHistoryPanelProps) {
  const viewingVersion = versions.find((v) => v.id === viewingVersionId) ?? null;

  return (
    <div className="space-y-4">
      {viewingVersion && (
        <div className="space-y-3 rounded-xl border border-sky-300 bg-sky-50/70 p-4 dark:border-sky-800 dark:bg-sky-950/30">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold tracking-wider text-sky-800 uppercase dark:text-sky-300">
                Read-only Snapshot
              </div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                {viewingVersion.summary} ({formatTime(viewingVersion.timestamp)})
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSelectVersion(null)}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-sky-600 dark:bg-sky-500 dark:text-slate-950"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Return to current</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <StatusBadge
              status="confirmed"
              labelOverride={`${viewingVersion.snapshot.stats.confirmed} Confirmed`}
            />
            <StatusBadge
              status="unclear"
              labelOverride={`${viewingVersion.snapshot.stats.unclear} Unclear`}
            />
            <StatusBadge
              status="missing"
              labelOverride={`${viewingVersion.snapshot.stats.missing} Missing`}
            />
          </div>

          <div className="space-y-2">
            {viewingVersion.snapshot.brief.map((sec) => (
              <div
                key={sec.key}
                className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white">
                    {sec.label}
                  </span>
                  {sec.source === 'user' && <StatusBadge status="user" />}
                </div>
                <p className="whitespace-pre-wrap text-xs text-slate-700 dark:text-slate-300">
                  {sec.content}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {versions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
          Version timeline starts once a request is analysed.
        </div>
      ) : (
        <ol className="space-y-2.5">
          {[...versions].reverse().map((ver, revIdx) => {
            const verNumber = versions.length - revIdx;
            const isViewing = ver.id === viewingVersionId;
            return (
              <li
                key={ver.id}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 ${
                  isViewing
                    ? 'border-sky-500 bg-sky-50/50 dark:border-sky-400 dark:bg-sky-950/30'
                    : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <History className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      v{verNumber}
                    </span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {ver.summary}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>{formatTime(ver.timestamp)}</span>
                    <span>
                      {ver.snapshot.stats.confirmed} Confirmed &middot;{' '}
                      {ver.snapshot.stats.unclear} Unclear &middot; {ver.snapshot.stats.missing}{' '}
                      Missing
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectVersion(isViewing ? null : ver.id)}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-sky-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isViewing ? 'Hide snapshot' : 'View brief snapshot'}</span>
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
