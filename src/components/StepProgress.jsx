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
    <aside
      aria-label={t('stepProgressAria')}
      data-tour="step-progress"
      className="no-print w-full md:w-56 md:shrink-0 md:sticky md:top-20 md:pt-1"
    >
      <div className="mb-2 md:mb-4 flex items-center justify-between md:block">
        <span className="block text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500 dark:text-neutral-400">
          {t('stepCounterLabel', { current: currentStep, total: 4 })}
        </span>
        <span className="text-[11px] font-semibold text-[#1D4ED8] dark:text-blue-400 truncate ms-2 md:hidden">
          {t(STEP_KEYS[currentStep - 1]?.titleKey || 'step1Title')}
        </span>
      </div>

      <ol className="flex flex-row items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden md:flex-col md:items-stretch md:gap-0 md:overflow-visible md:pb-0">
        {STEP_KEYS.map((step, index) => {
          const isCurrent = step.id === currentStep;
          const isCompleted = step.id < currentStep || step.id < highestStepReached;
          const isClickable = step.id <= highestStepReached;
          const hasConnector = index < STEP_KEYS.length - 1;

          return (
            <li
              key={step.id}
              className="relative shrink-0 md:shrink md:pb-6 md:last:pb-0"
            >
              {hasConnector && (
                <span
                  aria-hidden="true"
                  className={`hidden md:block absolute start-[14px] -translate-x-1/2 rtl:translate-x-1/2 top-8 bottom-1 w-px transition-colors duration-200 ${
                    isCompleted
                      ? 'bg-emerald-500/40 dark:bg-emerald-500/35'
                      : 'bg-slate-200 dark:bg-neutral-800'
                  }`}
                />
              )}

              <button
                type="button"
                disabled={!isClickable}
                onClick={() => isClickable && onSelectStep(step.id)}
                aria-current={isCurrent ? 'step' : undefined}
                className={`group inline-flex items-center gap-1.5 text-[11px] whitespace-nowrap transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] max-md:rounded-full max-md:border max-md:px-2.5 max-md:py-1 md:w-full md:flex md:items-start md:gap-3 md:rounded-lg md:text-start md:whitespace-normal md:text-[13px] ${
                  isCurrent
                    ? 'max-md:border-[#1D4ED8]/60 max-md:dark:border-blue-500/70 max-md:bg-blue-50 max-md:dark:bg-blue-950/60 text-[#1D4ED8] dark:text-white font-semibold md:text-[#0F172A] md:dark:text-white'
                    : isCompleted
                    ? 'max-md:border-emerald-200/80 max-md:dark:border-emerald-900/60 max-md:bg-emerald-50/50 max-md:dark:bg-emerald-950/25 text-slate-700 dark:text-neutral-200 font-medium max-md:hover:border-emerald-400 md:hover:text-[#0F172A] md:dark:hover:text-white'
                    : isClickable
                    ? 'max-md:border-slate-200 max-md:dark:border-neutral-800 max-md:bg-white max-md:dark:bg-neutral-950 text-slate-700 dark:text-neutral-300 font-medium max-md:hover:border-blue-400 md:hover:text-[#0F172A] md:dark:hover:text-white'
                    : 'max-md:border-slate-200/70 max-md:dark:border-neutral-800/70 text-slate-400 dark:text-neutral-500 font-medium cursor-not-allowed'
                }`}
              >
                <span
                  className={`relative z-10 flex h-5 w-5 md:h-7 md:w-7 shrink-0 items-center justify-center rounded-full text-[10px] md:text-xs font-bold transition-all duration-200 ${
                    isCurrent
                      ? 'bg-[#1D4ED8] dark:bg-blue-600 text-white shadow-sm md:ring-4 md:ring-blue-500/15 md:dark:ring-blue-500/20'
                      : isCompleted
                      ? 'bg-emerald-100 dark:bg-emerald-950 text-[#059669] dark:text-[#34D399] border border-emerald-300 dark:border-emerald-700/70 group-hover:border-emerald-500 dark:group-hover:border-emerald-500'
                      : isClickable
                      ? 'bg-slate-100 dark:bg-neutral-900 text-slate-600 dark:text-neutral-300 border border-slate-300 dark:border-neutral-700 group-hover:border-[#1D4ED8] dark:group-hover:border-blue-500'
                      : 'bg-slate-100 dark:bg-neutral-900 text-slate-400 dark:text-neutral-500 border border-slate-200 dark:border-neutral-800'
                  }`}
                >
                  {isCompleted && !isCurrent ? (
                    <Check className="h-3 w-3 md:h-3.5 md:w-3.5 stroke-[2.5]" aria-hidden="true" />
                  ) : (
                    step.id
                  )}
                </span>
                <span className="leading-snug md:pt-[4px]">
                  {t(step.shortKey)}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </aside>
  );
}
