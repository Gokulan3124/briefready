import { Check } from 'lucide-react';

export type WorkflowStep = 1 | 2 | 3 | 4;

interface StepIndicatorProps {
  currentStep: WorkflowStep;
  completedExport?: boolean;
}

const STEPS: Array<{ step: WorkflowStep; label: string }> = [
  { step: 1, label: 'Paste' },
  { step: 2, label: 'Review' },
  { step: 3, label: 'Edit' },
  { step: 4, label: 'Copy or Download' },
];

export function StepIndicator({ currentStep, completedExport = false }: StepIndicatorProps) {
  return (
    <nav aria-label="Brief workflow steps" className="mb-5">
      <ol className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {STEPS.map((item) => {
          const isCompleted =
            item.step < currentStep || (item.step === 4 && completedExport);
          const isCurrent = item.step === currentStep && !isCompleted;
          return (
            <li key={item.step} className="flex items-center gap-2">
              <span
                className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                  isCompleted
                    ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950'
                    : isCurrent
                      ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950'
                      : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                }`}
                aria-hidden="true"
              >
                {isCompleted ? <Check className="h-3 w-3" /> : item.step}
              </span>
              <span
                className={
                  isCurrent
                    ? 'font-semibold text-slate-900 dark:text-white'
                    : isCompleted
                      ? 'font-medium text-emerald-700 dark:text-emerald-300'
                      : 'font-medium text-slate-600 dark:text-slate-300'
                }
              >
                {item.label}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
