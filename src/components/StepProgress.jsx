import React from 'react';
import { Check } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

const STEP_KEYS = [
  { id: 1, shortKey: 'step1Short', titleKey: 'step1Title' },
  { id: 2, shortKey: 'step2Short', titleKey: 'step2Title' },
  { id: 3, shortKey: 'step3Short', titleKey: 'step3Title' },
  { id: 4, shortKey: 'step4Short', titleKey: 'step4Title' },
];

export default function StepProgress({
  currentStep,
  highestStepReached,
  onSelectStep,
}) {
  const { t } = useLanguage();

  return (
    <section
      aria-label={t('stepProgressAria')}
      data-tour="step-progress"
      className="no-print mb-3 sm:mb-4 rounded-xl sm:rounded-2xl border border-slate-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-2 sm:p-3 shadow-sm transition-colors duration-300"
    >
      <div className="flex items-center justify-between mb-1.5 sm:mb-2 px-0.5 sm:px-1">
        <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {t('stepCounterLabel', { current: currentStep, total: 4 })}
        </span>
        <span className="text-[11px] sm:text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 truncate ms-2">
          {t(STEP_KEYS[currentStep - 1]?.titleKey || 'step1Title')}
        </span>
      </div>

      <ol className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-3">
        {STEP_KEYS.map((step) => {
          const isCurrent = step.id === currentStep;
          const isCompleted = step.id < currentStep || step.id < highestStepReached;
          const isClickable = step.id <= highestStepReached;

          return (
            <li key={step.id} className="min-w-0">
              <button
                type="button"
                disabled={!isClickable}
                onClick={() => isClickable && onSelectStep(step.id)}
                aria-current={isCurrent ? 'step' : undefined}
                className={`group w-full min-h-[40px] sm:min-h-[48px] flex flex-row items-center gap-1.5 sm:gap-2.5 rounded-lg sm:rounded-xl border px-2 py-1.5 sm:px-3 sm:py-2.5 text-start transition-all duration-200 ${
                  isCurrent
                    ? 'border-[#1D4ED8] dark:border-blue-500 bg-blue-50/90 dark:bg-blue-950/50 text-[#1D4ED8] dark:text-blue-300 shadow-sm'
                    : isCompleted
                    ? 'border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/60 dark:bg-emerald-950/30 text-[#059669] dark:text-[#34D399] hover:border-emerald-400'
                    : isClickable
                    ? 'border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-black text-slate-700 dark:text-neutral-300 hover:border-blue-400'
                    : 'border-slate-100 dark:border-neutral-800/70 bg-slate-50/40 dark:bg-black/60 text-slate-400 dark:text-neutral-600 cursor-not-allowed'
                }`}
              >
                <span
                  className={`flex h-6 w-6 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-full text-[11px] sm:text-xs font-bold transition-colors ${
                    isCurrent
                      ? 'bg-[#1D4ED8] text-white'
                      : isCompleted
                      ? 'bg-[#059669] dark:bg-[#34D399] text-white dark:text-black'
                      : 'bg-slate-200 dark:bg-neutral-800 text-slate-600 dark:text-neutral-400'
                  }`}
                >
                  {isCompleted && !isCurrent ? (
                    <Check className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
                  ) : (
                    step.id
                  )}
                </span>
                <span className="text-[11px] sm:text-xs font-semibold leading-tight line-clamp-2">
                  {t(step.shortKey)}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
