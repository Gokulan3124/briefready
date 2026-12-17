import {
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  MessageSquareReply,
  Sparkles,
  UserPen,
} from 'lucide-react';
import type { Status } from '../engine/types';

export type BadgeKind = Status | 'user' | 'reply' | 'ai' | 'answered';

interface StatusBadgeProps {
  status: BadgeKind;
  labelOverride?: string;
}

export function StatusBadge({ status, labelOverride }: StatusBadgeProps) {
  if (status === 'user') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-sky-300 bg-sky-50 px-2.5 py-0.5 text-xs font-medium text-sky-800 dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-200">
        <UserPen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{labelOverride ?? 'Added by you'}</span>
      </span>
    );
  }

  if (status === 'reply') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-teal-300 bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-800 dark:border-teal-700 dark:bg-teal-950/60 dark:text-teal-200">
        <MessageSquareReply className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{labelOverride ?? 'Client reply'}</span>
      </span>
    );
  }

  if (status === 'ai') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-violet-300 bg-violet-50 px-2.5 py-0.5 text-xs font-medium text-violet-800 dark:border-violet-700 dark:bg-violet-950/60 dark:text-violet-200">
        <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{labelOverride ?? 'AI-suggested'}</span>
      </span>
    );
  }

  if (status === 'answered') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{labelOverride ?? 'Answered'}</span>
      </span>
    );
  }

  if (status === 'confirmed') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{labelOverride ?? 'Confirmed'}</span>
      </span>
    );
  }

  if (status === 'unclear') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{labelOverride ?? 'Unclear'}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-rose-300 bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-800 dark:border-rose-700 dark:bg-rose-950/60 dark:text-rose-200">
      <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{labelOverride ?? 'Missing'}</span>
    </span>
  );
}
