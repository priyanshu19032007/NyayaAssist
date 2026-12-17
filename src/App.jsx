import React, { useCallback, useEffect, useState } from 'react';
import { ThemeProvider } from './context/ThemeContext';
import { LanguageProvider, useLanguage } from './i18n/LanguageContext';
import { ToastProvider, useToast } from './components/Toast';
import Navbar from './components/Navbar';
import StepProgress from './components/StepProgress';
import TutorialTour, { TOUR_STORAGE_KEY } from './components/TutorialTour';
import HomePage from './pages/HomePage';
import DetailsPage from './pages/DetailsPage';
import DraftPage from './pages/DraftPage';
import AwsAnalyzerPage from './pages/AwsAnalyzerPage';
import TrackPage from './pages/TrackPage';
import TriageDashboard from './pages/TriageDashboard';
import {
  analyzeComplaint,
  finalizeComplaint,
  submitFollowUp,
} from './services/api';

function getTodayIsoDate() {
  try {
    return new Date().toISOString().split('T')[0];
  } catch {
    return '';
  }
}

const INITIAL_FIR_FORM_DATA = {
  category: '',
  reporterName: '',
  guardianName: '',
  reporterPhone: '',
  reporterAddress: '',
  incidentDate: getTodayIsoDate(),
  incidentTime: '',
  location: '',
  policeStation: '',
  districtState: '',
  accusedDetails: '',
  narrative: '',
  audioBlob: null,
  evidenceFiles: [],
  removedSectionIds: [],
  customSectionIds: [],
  followUpSessionId: null,
  followUpRound: 0,
  followUpQuestions: [],
  followUpAnswers: {},
  needsFollowUp: false,
  refinedNarrative: '',
  detectedSections: [],
  selectedSections: [],
  finalFirText: '',
  hasEditedFirText: false,
  trackingResult: null,
};

function scrollPageToTop() {
  if (typeof window !== 'undefined') {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

function AppShell() {
  const {
    lang,
    currentLanguage,
    t,
    isTranslating,
    translationProgress,
    isTransitioning,
  } = useLanguage();
  const { showToast } = useToast();

  const [activeView, setActiveView] = useState('file'); // 'file' | 'track' | 'triage'
  const [currentStep, setCurrentStep] = useState(1);
  const [highestStepReached, setHighestStepReached] = useState(1);
  const [firFormData, setFirFormData] = useState(INITIAL_FIR_FORM_DATA);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSubmittingFollowUp, setIsSubmittingFollowUp] = useState(false);
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [trackPrefillId, setTrackPrefillId] = useState('');

  const [isTourOpen, setIsTourOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    try {
      return !localStorage.getItem(TOUR_STORAGE_KEY);
    } catch {
      return false;
    }
  });

  const updateFormData = useCallback((patch) => {
    setFirFormData((prev) => ({
      ...prev,
      ...(typeof patch === 'function' ? patch(prev) : patch),
    }));
  }, []);

  const goToStep = useCallback((nextStep) => {
    const bounded = Math.min(4, Math.max(1, nextStep));
    setCurrentStep(bounded);
    setHighestStepReached((prev) => Math.max(prev, bounded));
    scrollPageToTop();
  }, []);

  const handleSelectCategory = useCallback(
    (categoryId) => {
      updateFormData({
        category: categoryId,
        removedSectionIds: [],
        hasEditedFirText: false,
      });
      goToStep(2);
    },
    [updateFormData, goToStep]
  );

  const handleAnalyzeComplaint = useCallback(async () => {
    setIsAnalyzing(true);
    try {
      const response = await analyzeComplaint({
        formData: firFormData,
        audioBlob: firFormData.audioBlob,
        evidenceFiles: firFormData.evidenceFiles,
        lang,
      });

      const hasFollowUps =
        Boolean(response.needsFollowUp) &&
        Array.isArray(response.questions) &&
        response.questions.length > 0;

      const mergedSections =
        firFormData.selectedSections?.length > 0
          ? firFormData.selectedSections
          : response.detectedSections || [];

      updateFormData({
        followUpSessionId: response.sessionId,
        followUpRound: hasFollowUps ? 1 : 0,
        followUpQuestions: hasFollowUps ? response.questions : [],
        followUpAnswers: {},
        needsFollowUp: hasFollowUps,
        refinedNarrative: response.refinedNarrative || firFormData.narrative,
        detectedSections: response.detectedSections || [],
        selectedSections: mergedSections,
        hasEditedFirText: false,
      });

      if (hasFollowUps) {
        scrollPageToTop();
      } else {
        goToStep(3);
      }
    } finally {
      setIsAnalyzing(false);
    }
  }, [firFormData, lang, updateFormData, goToStep]);

  const handleSubmitFollowUp = useCallback(
    async ({ skipped = false } = {}) => {
      setIsSubmittingFollowUp(true);
      try {
        const currentRound = Math.max(1, firFormData.followUpRound || 1);
        const response = await submitFollowUp({
          sessionId: firFormData.followUpSessionId,
          answers: firFormData.followUpAnswers,
          skipped,
          round: currentRound,
          formData: firFormData,
          lang,
        });

        const shouldAskRoundTwo =
          !skipped &&
          currentRound < 2 &&
          Boolean(response.needsFollowUp) &&
          Array.isArray(response.questions) &&
          response.questions.length > 0;

        if (shouldAskRoundTwo) {
          updateFormData({
            followUpRound: 2,
            followUpQuestions: response.questions,
            needsFollowUp: true,
          });
          scrollPageToTop();
          return;
        }

        if (skipped) {
          showToast(t('toastFollowUpSkipped'), 'info', 2500);
        }

        const mergedSections =
          firFormData.selectedSections?.length > 0
            ? firFormData.selectedSections
            : response.detectedSections || [];

        updateFormData({
          needsFollowUp: false,
          followUpRound: 0,
          refinedNarrative: response.refinedNarrative || firFormData.narrative,
          detectedSections: response.detectedSections || [],
          selectedSections: mergedSections,
          hasEditedFirText: false,
        });
        goToStep(3);
      } finally {
        setIsSubmittingFollowUp(false);
      }
    },
    [firFormData, lang, showToast, t, updateFormData, goToStep]
  );

  const handleFinalizeComplaint = useCallback(
    async (firTextOverride) => {
      setIsFinalizing(true);
      try {
        const firText =
          firTextOverride ||
          firFormData.finalFirText ||
          firFormData.refinedNarrative ||
          firFormData.narrative;

        const result = await finalizeComplaint({
          formData: firFormData,
          firText,
          selectedSections: firFormData.selectedSections,
          lang,
        });

        updateFormData({ trackingResult: result });
        setTrackPrefillId(result.trackingId);
        showToast(t('toastFirSubmitted', { id: result.trackingId }), 'success', 4500);
        return result;
      } finally {
        setIsFinalizing(false);
      }
    },
    [firFormData, lang, showToast, t, updateFormData]
  );

  const handleOpenTrackWithId = useCallback((trackingId = '') => {
    if (trackingId) {
      setTrackPrefillId(trackingId);
    }
    setActiveView('track');
    scrollPageToTop();
  }, []);

  const handleResetComplaint = useCallback(() => {
    // Clean up any existing object URLs on evidence files
    (firFormData.evidenceFiles || []).forEach((item) => {
      if (item?.previewUrl) {
        URL.revokeObjectURL(item.previewUrl);
      }
    });

    setFirFormData({
      ...INITIAL_FIR_FORM_DATA,
      incidentDate: getTodayIsoDate(),
    });
    setCurrentStep(1);
    setHighestStepReached(1);
    setActiveView('file');
    scrollPageToTop();
  }, [firFormData.evidenceFiles]);

  useEffect(() => {
    if (activeView === 'track' || activeView === 'triage') {
      scrollPageToTop();
    }
  }, [activeView]);

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden print:block print:min-h-0 bg-[#F8FAFC] text-[#0F172A] dark:bg-black dark:text-[#F1F5F9] transition-colors duration-300">
      {/* Slim Top Translation Progress Bar */}
      {isTranslating && (
        <div
          aria-label={t('translatingBanner', { language: currentLanguage.nativeName })}
          className="no-print fixed top-0 inset-x-0 z-50 h-1 bg-slate-200 dark:bg-slate-800 overflow-hidden"
        >
          <div
            style={{ width: `${Math.max(12, translationProgress)}%` }}
            className="h-full bg-gradient-to-r from-[#1D4ED8] via-[#EA580C] to-[#059669] transition-all duration-200"
          />
        </div>
      )}

      <Navbar
        activeView={activeView}
        onChangeView={(view) => {
          setActiveView(view);
          scrollPageToTop();
        }}
        onOpenTour={() => {
          setActiveView('file');
          setIsTourOpen(true);
        }}
      />

      <main
        className={`flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-5 sm:py-8 lang-transition-wrapper ${
          isTransitioning ? 'is-switching' : ''
        }`}
      >
        {activeView === 'file' ? (
          <>
            <StepProgress
              currentStep={currentStep}
              highestStepReached={highestStepReached}
              onSelectStep={(step) => goToStep(step)}
            />

            <div key={`step-${currentStep}`} className="animate-step-in">
              {currentStep === 1 && (
                <HomePage
                  selectedCategory={firFormData.category}
                  onSelectCategory={handleSelectCategory}
                  onOpenTrack={() => handleOpenTrackWithId()}
                />
              )}

              {currentStep === 2 && (
                <DetailsPage
                  formData={firFormData}
                  onUpdateForm={updateFormData}
                  onBack={() => goToStep(1)}
                  onAnalyze={handleAnalyzeComplaint}
                  onSubmitFollowUp={handleSubmitFollowUp}
                  isAnalyzing={isAnalyzing}
                  isSubmittingFollowUp={isSubmittingFollowUp}
                />
              )}

              {currentStep === 3 && (
                <DraftPage
                  formData={firFormData}
                  onUpdateForm={updateFormData}
                  onBack={() => goToStep(2)}
                  onNext={() => goToStep(4)}
                  onFinalize={handleFinalizeComplaint}
                  onTrackId={handleOpenTrackWithId}
                  isFinalizing={isFinalizing}
                />
              )}

              {currentStep === 4 && (
                <AwsAnalyzerPage
                  formData={firFormData}
                  onBack={() => goToStep(3)}
                  onNewComplaint={handleResetComplaint}
                />
              )}
            </div>
          </>
        ) : activeView === 'triage' ? (
          <div key="view-triage" className="animate-step-in">
            <TriageDashboard showToast={showToast} />
          </div>
        ) : (
          <div key="view-track" className="animate-step-in">
            <TrackPage
              initialTrackingId={trackPrefillId}
              onFileNew={() => {
                setActiveView('file');
                scrollPageToTop();
              }}
            />
          </div>
        )}
      </main>

      <footer className="no-print border-t border-slate-200/80 dark:border-neutral-800 bg-white/70 dark:bg-neutral-950/90 py-4 px-4 text-center text-xs text-slate-500 dark:text-neutral-400 transition-colors duration-300">
        <p>
          {t('brandName')} • {t('brandTagline')} • {t('awsPowered')}
        </p>
      </footer>

      <TutorialTour isOpen={isTourOpen} onClose={() => setIsTourOpen(false)} />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <ToastProvider>
          <AppShell />
        </ToastProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
