import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Sparkles, X } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

export const TOUR_STORAGE_KEY = 'nyaya_tour_seen';

const TOUR_STEPS = [
  {
    id: 1,
    selector: '[data-tour="language-picker"]',
    titleKey: 'tourStep1Title',
    descKey: 'tourStep1Desc',
  },
  {
    id: 2,
    selector: '[data-tour="step-progress"]',
    titleKey: 'tourStep2Title',
    descKey: 'tourStep2Desc',
  },
  {
    id: 3,
    selector: '[data-tour="category-grid"]',
    titleKey: 'tourStep3Title',
    descKey: 'tourStep3Desc',
  },
  {
    id: 4,
    selector: '[data-tour="aws-verify"]',
    fallbackSelector: '[data-tour="step-progress"]',
    titleKey: 'tourStep4Title',
    descKey: 'tourStep4Desc',
  },
];

export default function TutorialTour({ isOpen, onClose }) {
  const { t, currentLanguage } = useLanguage();
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState(null);

  const currentStep = TOUR_STEPS[stepIndex] || TOUR_STEPS[0];

  useEffect(() => {
    if (!isOpen) {
      setStepIndex(0);
      setTargetRect(null);
      return undefined;
    }

    const updateSpotlight = () => {
      let el = document.querySelector(currentStep.selector);
      if (!el && currentStep.fallbackSelector) {
        el = document.querySelector(currentStep.fallbackSelector);
      }

      if (!el) {
        setTargetRect(null);
        return;
      }

      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        setTargetRect(null);
        return;
      }

      // Gently scroll element into comfortable view if outside viewport
      if (rect.top < 64 || rect.bottom > window.innerHeight - 60) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }

      const freshRect = el.getBoundingClientRect();
      setTargetRect({
        top: Math.max(8, freshRect.top - 6),
        left: Math.max(8, freshRect.left - 6),
        width: Math.min(window.innerWidth - 16, freshRect.width + 12),
        height: freshRect.height + 12,
      });
    };

    const rafId = requestAnimationFrame(updateSpotlight);
    const timer = setTimeout(updateSpotlight, 240);
    window.addEventListener('resize', updateSpotlight);
    window.addEventListener('scroll', updateSpotlight, true);

    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(timer);
      window.removeEventListener('resize', updateSpotlight);
      window.removeEventListener('scroll', updateSpotlight, true);
    };
  }, [isOpen, stepIndex, currentStep]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        handleFinish();
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [isOpen]);

  const handleFinish = () => {
    try {
      localStorage.setItem(TOUR_STORAGE_KEY, 'true');
    } catch {
      // Ignore storage errors
    }
    onClose();
  };

  if (!isOpen) return null;

  const isLastStep = stepIndex === TOUR_STEPS.length - 1;
  const PrevIcon = currentLanguage.rtl ? ArrowRight : ArrowLeft;
  const NextIcon = currentLanguage.rtl ? ArrowLeft : ArrowRight;

  // Position floating popover cleanly near spotlight without blocking clicks on the page
  const popoverStyle = (() => {
    if (!targetRect || typeof window === 'undefined') {
      return {
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
      };
    }

    const spaceBelow = window.innerHeight - (targetRect.top + targetRect.height);
    const placeBelow = spaceBelow >= 230 || targetRect.top < 220;
    const clampedLeft = Math.min(
      Math.max(16, targetRect.left),
      Math.max(16, window.innerWidth - 360)
    );

    if (placeBelow) {
      return {
        top: Math.min(targetRect.top + targetRect.height + 12, window.innerHeight - 235),
        left: clampedLeft,
      };
    }

    return {
      bottom: Math.max(16, window.innerHeight - targetRect.top + 12),
      left: clampedLeft,
    };
  })();

  return (
    <div
      data-tour-overlay="true"
      className="no-print fixed inset-0 z-50 pointer-events-none"
      role="dialog"
      aria-modal="false"
      aria-label={t(currentStep.titleKey)}
    >
      {/* Subtle non-blocking spotlight highlight ring */}
      {targetRect && (
        <div
          style={{
            top: `${targetRect.top}px`,
            left: `${targetRect.left}px`,
            width: `${targetRect.width}px`,
            height: `${targetRect.height}px`,
            boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.42)',
          }}
          className="fixed rounded-2xl border-2 border-[#EA580C] dark:border-[#FB923C] transition-all duration-300 pointer-events-none"
        />
      )}

      {/* Floating Guide Card (interactive, non-blocking to surrounding viewport) */}
      <div
        style={popoverStyle}
        className="pointer-events-auto fixed w-[calc(100vw-2rem)] max-w-sm rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-5 shadow-2xl transition-all duration-300"
      >
        <div className="flex items-start justify-between gap-3 mb-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 dark:bg-orange-950/60 px-2.5 py-1 text-xs font-semibold text-[#EA580C] dark:text-[#FB923C]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {t('tourStepCounter', {
              current: stepIndex + 1,
              total: TOUR_STEPS.length,
            })}
          </span>
          <button
            type="button"
            onClick={handleFinish}
            aria-label={t('closeBtn')}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <h3 className="text-base font-bold text-[#0F172A] dark:text-[#F1F5F9] mb-1.5">
          {t(currentStep.titleKey)}
        </h3>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300 mb-4">
          {t(currentStep.descKey)}
        </p>

        {/* Progress dots */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-neutral-800">
          <button
            type="button"
            onClick={handleFinish}
            className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-[#F1F5F9] px-2 py-1.5"
          >
            {t('tourSkipBtn')}
          </button>

          <div className="flex items-center gap-2">
            {stepIndex > 0 && (
              <button
                type="button"
                onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-neutral-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-neutral-200 hover:bg-slate-50 dark:hover:bg-neutral-900 transition-colors"
              >
                <PrevIcon className="h-3.5 w-3.5" aria-hidden="true" />
                {t('tourPrevBtn')}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (isLastStep) {
                  handleFinish();
                } else {
                  setStepIndex((prev) => prev + 1);
                }
              }}
              className="inline-flex items-center gap-1 rounded-xl bg-[#1D4ED8] hover:bg-blue-800 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors"
            >
              <span>{isLastStep ? t('tourFinishBtn') : t('tourNextBtn')}</span>
              {!isLastStep && <NextIcon className="h-3.5 w-3.5" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
