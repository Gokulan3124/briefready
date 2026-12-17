import { Check } from 'lucide-react';

export type WorkflowStep = 1 | 2 | 3 | 4;

interface StepIndicatorProps {
  currentStep: WorkflowStep;
}

const STEPS: Array<{ step: WorkflowStep; label: string }> = [
  { step: 1, label: 'Paste' },
  { step: 2, label: 'Review' },
  { step: 3, label: 'Edit' },
  { step: 4, label: 'Copy or Download' },
];

export function StepIndicator({ currentStep }: StepIndicatorProps) {
  return (
    <nav aria-label="Brief workflow steps" className="mb-5">
      <ol className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {STEPS.map((item, idx) => {
          const isCompleted = item.step < currentStep;
          const isCurrent = item.step === currentStep;
          return (
            <li key={item.step} className="flex items-center gap-2">
              <span
                className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${
                  isCompleted
                    ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950'
                    : isCurrent
                      ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950'
                      : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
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
                      : 'text-slate-500 dark:text-slate-400'
                }
              >
                {item.label}
              </span>
              {idx < STEPS.length - 1 && (
                <span className="mx-1 text-slate-300 dark:text-slate-700" aria-hidden="true">
                  /
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
