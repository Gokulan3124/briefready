import { AlertTriangle, Check, CheckCheck, Info, Sparkles, X } from 'lucide-react';
import type { AiSuggestion, ClientReply, ProposalResolution, ProposedChange } from '../engine/types';
import { StatusBadge } from './StatusBadge';

interface ReviewChangesPanelProps {
  proposals: ProposedChange[];
  replies: ClientReply[];
  aiSuggestions: AiSuggestion[];
  aiRejectedCount: number | null;
  onResolveProposal: (proposalId: string, resolution: ProposalResolution) => void;
  onApproveAll: () => void;
  onAcceptAi: (suggestionId: string) => void;
  onDismissAi: (suggestionId: string) => void;
  onJumpToSource: (sourceId: string, itemId?: string) => void;
}

export function ReviewChangesPanel({
  proposals,
  replies,
  aiSuggestions,
  aiRejectedCount,
  onResolveProposal,
  onApproveAll,
  onAcceptAi,
  onDismissAi,
  onJumpToSource,
}: ReviewChangesPanelProps) {
  const pendingNonConflict = proposals.filter((p) => p.resolution === 'pending' && p.kind !== 'conflict');
  const pendingConflicts = proposals.filter((p) => p.resolution === 'pending' && p.kind === 'conflict');
  const pendingProposals = proposals.filter((p) => p.resolution === 'pending');
  const resolvedProposals = proposals.filter((p) => p.resolution !== 'pending');
  const pendingAi = aiSuggestions.filter((a) => a.resolution === 'pending');

  const latestReply = replies.length > 0 ? replies[replies.length - 1] : null;
  const latestReplyMatchedNothing =
    latestReply !== null && !proposals.some((p) => p.replyId === latestReply.id);

  const getReplyLabel = (replyId: string) =>
    replies.find((r) => r.id === replyId)?.label ?? 'Client reply';

  return (
    <div className="space-y-5">
      {aiRejectedCount !== null && aiRejectedCount > 0 && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-950 dark:border-amber-700/80 dark:bg-amber-950/50 dark:text-amber-100"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          <span>
            {aiRejectedCount} AI suggestion{aiRejectedCount === 1 ? '' : 's'} rejected: not found in the text.
          </span>
        </div>
      )}

      {latestReplyMatchedNothing && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-slate-300 bg-slate-100 px-4 py-3 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-600 dark:text-slate-300" aria-hidden="true" />
          <span>
            {latestReply.label} was saved, but no new project details or conflicts matched this
            message. You can still inspect it under the <strong>{latestReply.label}</strong> tab on
            the left.
          </span>
        </div>
      )}

      {/* Pending Reply Proposals */}
      <section aria-labelledby="proposals-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3
              id="proposals-heading"
              className="text-xs font-bold tracking-wider text-slate-600 uppercase dark:text-slate-300"
            >
              Proposed Changes from Client Replies ({pendingProposals.length} pending)
            </h3>
            {pendingConflicts.length > 0 && (
              <p className="mt-0.5 text-[11px] text-amber-800 dark:text-amber-300">
                Conflicts ({pendingConflicts.length}) require choosing between existing and reply
                wording.
              </p>
            )}
          </div>

          {pendingNonConflict.length > 0 && (
            <button
              type="button"
              onClick={onApproveAll}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-emerald-600 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
            >
              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Approve all ({pendingNonConflict.length})</span>
            </button>
          )}
        </div>

        {pendingProposals.length === 0 && pendingAi.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-600 dark:border-slate-700 dark:text-slate-300">
            No pending proposed changes or AI suggestions. Use <strong>Add client reply</strong> or{' '}
            <strong>Improve with AI</strong> to generate proposals for review.
          </div>
        ) : (
          <div className="space-y-3">
            {pendingProposals.map((prop) => {
              const isConflict = prop.kind === 'conflict';
              return (
                <div
                  key={prop.id}
                  className={`rounded-xl border p-4 ${
                    isConflict
                      ? 'border-amber-300 bg-amber-50/60 dark:border-amber-700 dark:bg-amber-950/30'
                      : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900 dark:text-white">
                          {prop.title}
                        </span>
                        <StatusBadge status="reply" labelOverride={getReplyLabel(prop.replyId)} />
                        {isConflict ? (
                          <StatusBadge status="unclear" labelOverride="Conflict" />
                        ) : (
                          <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                            {prop.oldStatus} &rarr; {prop.newStatus}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{prop.reason}</p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {prop.existingQuote && (
                      <button
                        type="button"
                        onClick={() =>
                          onJumpToSource(prop.existingSourceId ?? 'request', prop.targetItemId)
                        }
                        className="min-h-10 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-800 hover:border-sky-400 focus-visible:outline-2 focus-visible:outline-sky-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        title="Jump to existing quote"
                      >
                        Existing: &ldquo;{prop.existingQuote}&rdquo;
                      </button>
                    )}
                    {isConflict && (
                      <span className="text-xs font-bold text-amber-800 dark:text-amber-300">
                        vs
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => onJumpToSource(prop.replyId, prop.extractedItem.id)}
                      className="min-h-10 rounded-md border border-teal-300 bg-teal-50 px-2.5 py-1.5 font-mono text-xs text-teal-900 hover:border-teal-500 focus-visible:outline-2 focus-visible:outline-teal-600 dark:border-teal-700 dark:bg-teal-950/50 dark:text-teal-200"
                      title="Jump to reply quote"
                    >
                      Reply: &ldquo;{prop.quote}&rdquo;
                    </button>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {isConflict ? (
                      <>
                        <button
                          type="button"
                          onClick={() => onResolveProposal(prop.id, 'keep_existing')}
                          className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-sky-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                        >
                          Keep existing
                        </button>
                        <button
                          type="button"
                          onClick={() => onResolveProposal(prop.id, 'use_reply')}
                          className="inline-flex min-h-10 items-center gap-1 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700 focus-visible:outline-2 focus-visible:outline-amber-600"
                        >
                          Use client reply
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => onResolveProposal(prop.id, 'approved')}
                          className="inline-flex min-h-10 items-center gap-1 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-emerald-600 dark:bg-emerald-500 dark:text-slate-950"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onResolveProposal(prop.id, 'rejected')}
                          className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Reject</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Pending AI Suggestions */}
      {pendingAi.length > 0 && (
        <section aria-labelledby="ai-suggestions-heading" className="space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-violet-600 dark:text-violet-400" aria-hidden="true" />
            <h3
              id="ai-suggestions-heading"
              className="text-xs font-bold tracking-wider text-slate-600 uppercase dark:text-slate-300"
            >
              AI-Suggested Additions ({pendingAi.length} pending — Evidence-Verified)
            </h3>
          </div>

          <div className="space-y-2.5">
            {pendingAi.map((sug) => (
              <div
                key={sug.id}
                className="rounded-xl border border-violet-200 bg-violet-50/40 p-4 dark:border-violet-800/80 dark:bg-violet-950/20"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {sug.title}
                      </span>
                      <StatusBadge status="ai" />
                      <span className="rounded bg-slate-200/80 px-1.5 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {sug.category}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{sug.reason}</p>
                  </div>
                </div>

                <div className="mt-2">
                  <button
                    type="button"
                    onClick={() => onJumpToSource(sug.sourceId, sug.id)}
                    className="min-h-10 rounded-md border border-violet-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-800 hover:border-violet-500 focus-visible:outline-2 focus-visible:outline-violet-600 dark:border-violet-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    &ldquo;{sug.quote}&rdquo;
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onAcceptAi(sug.id)}
                    className="inline-flex min-h-10 items-center gap-1 rounded-lg bg-violet-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-800 focus-visible:outline-2 focus-visible:outline-violet-600 dark:bg-violet-500 dark:text-slate-950"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Accept as Confirmed</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDismissAi(sug.id)}
                    className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Dismiss</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Already Resolved Proposals (reversible!) */}
      {resolvedProposals.length > 0 && (
        <section aria-labelledby="resolved-proposals-heading" className="space-y-2">
          <h3
            id="resolved-proposals-heading"
            className="text-xs font-bold tracking-wider text-slate-600 uppercase dark:text-slate-300"
          >
            Reviewed Reply Decisions ({resolvedProposals.length})
          </h3>
          <ul className="space-y-2">
            {resolvedProposals.map((prop) => {
              const isConflict = prop.kind === 'conflict';
              const nextResolution: ProposalResolution = isConflict
                ? prop.resolution === 'keep_existing'
                  ? 'use_reply'
                  : 'keep_existing'
                : prop.resolution === 'approved'
                  ? 'rejected'
                  : 'approved';
              const switchLabel = isConflict
                ? prop.resolution === 'keep_existing'
                  ? 'Switch to Use reply'
                  : 'Switch to Keep existing'
                : prop.resolution === 'approved'
                  ? 'Switch to Reject'
                  : 'Re-approve';

              return (
                <li
                  key={prop.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-900/50"
                >
                  <div className="min-w-0 flex-1">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {prop.title}
                    </span>
                    <span className="ml-2 font-mono text-slate-600 dark:text-slate-400">
                      &ldquo;{prop.quote}&rdquo;
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 capitalize dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {prop.resolution.replace('_', ' ')}
                    </span>
                    <button
                      type="button"
                      onClick={() => onResolveProposal(prop.id, nextResolution)}
                      className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-sky-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      {switchLabel}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
