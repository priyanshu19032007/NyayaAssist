import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Loader2 } from 'lucide-react';
import { ThemeProvider } from './context/ThemeContext';
import { LanguageProvider, useLanguage } from './i18n/LanguageContext';
import { ToastProvider, useToast } from './components/Toast';
import Navbar from './components/Navbar';
import ProfileDrawer from './components/ProfileDrawer';
import IntroSplash from './components/IntroSplash';
import AuthPage from './pages/AuthPage';
import { clearTrackedComplaintsStorage } from './services/api';
import {
  clearAuthSession,
  fetchCurrentUser,
  fetchNotifications,
  getStoredUser,
  loginDemoRole,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  updateStoredUserSession,
} from './services/authService';

const StepProgress = lazy(() => import('./components/StepProgress'));
const TutorialTour = lazy(() => import('./components/TutorialTour'));
const HomePage = lazy(() => import('./pages/HomePage'));
const DetailsPage = lazy(() => import('./pages/DetailsPage'));
const DraftPage = lazy(() => import('./pages/DraftPage'));
const AwsAnalyzerPage = lazy(() => import('./pages/AwsAnalyzerPage'));
const TrackPage = lazy(() => import('./pages/TrackPage'));
const TriageDashboard = lazy(() => import('./pages/TriageDashboard'));

const TOUR_STORAGE_KEY = 'nyaya_tour_seen';
const SESSION_DRAFT_STORAGE_KEY = 'nyaya_session_draft_v1';
const SESSION_VERIFIER_STORAGE_KEY = 'nyaya_session_verifier_v1';

const PRESERVED_LOCAL_KEYS = new Set([
  'nyaya_auth_token_v1',
  'nyaya_auth_user_v1',
  'nyaya_demo_offline_user_v1',
  'nyaya_demo_notifications_v1',
  'nyaya_theme',
  'nyaya_lang',
  'nyaya_tour_seen',
]);

const LEGACY_STALE_LOCAL_KEYS = [
  'firFormData',
  'firDraft',
  'draftFir',
  'selectedCategory',
  'complaintDraft',
];

function cleanupStaleLocalStorage() {
  if (typeof window === 'undefined') return;
  try {
    Object.keys(window.localStorage).forEach((key) => {
      if ((key.startsWith('nyaya_') || key.startsWith('fir_')) && !PRESERVED_LOCAL_KEYS.has(key)) {
        window.localStorage.removeItem(key);
      }
    });
    LEGACY_STALE_LOCAL_KEYS.forEach((key) => window.localStorage.removeItem(key));
  } catch {
    return;
  }
}

cleanupStaleLocalStorage();

function PageLoader() {
  return (
    <div className="min-h-[260px] flex items-center justify-center">
      <Loader2 className="h-6 w-6 animate-spin text-[#1D4ED8] dark:text-blue-400" aria-hidden="true" />
    </div>
  );
}

const INITIAL_FIR_FORM_DATA = {
  category: '',
  reporterName: '',
  guardianName: '',
  reporterPhone: '',
  reporterAddress: '',
  incidentDate: '',
  incidentTime: '',
  location: '',
  locationSource: '',
  gpsLocation: '',
  policeStation: '',
  districtState: '',
  accusedDetails: '',
  narrative: '',
  audioBlob: null,
  evidenceFiles: [],
  removedSectionIds: [],
  customSectionIds: [],
  customSectionObjects: [],
  aiAnalyzedSections: [],
  extractedEntities: null,
  formalStatement: '',
  requiredDocuments: [],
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

function getSessionOwnerId(user) {
  if (!user) return '';
  return String(user.id || user.userCode || user.role || 'user');
}

function sanitizeFormDataForSession(data = {}) {
  const safeEvidence = Array.isArray(data.evidenceFiles)
    ? data.evidenceFiles
        .filter((item) => item && item.name)
        .map(({ id, name, size, type }) => ({
          id: id || `${name}-${size || 0}`,
          name,
          size: Number(size) || 0,
          type: type || '',
          file: null,
          previewUrl: null,
        }))
    : [];

  return {
    ...INITIAL_FIR_FORM_DATA,
    ...data,
    audioBlob: null,
    evidenceFiles: safeEvidence,
  };
}

function readSessionDraft(user) {
  if (typeof window === 'undefined' || !user) return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;

    const expectedOwner = getSessionOwnerId(user);
    const sameDemoSession = Boolean(user.isDemo) && Boolean(parsed.isDemo);
    if (parsed.ownerId && parsed.ownerId !== expectedOwner && !sameDemoSession) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeSessionDraft(payload) {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(SESSION_DRAFT_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    return;
  }
}

function clearSessionDraftState() {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(SESSION_DRAFT_STORAGE_KEY);
    window.sessionStorage.removeItem(SESSION_VERIFIER_STORAGE_KEY);
  } catch {
    return;
  }
}

function scrollPageToTop() {
  if (typeof window !== 'undefined') {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

function AppShell() {
  const {
    lang,
    setLanguage,
    currentLanguage,
    t,
    isTranslating,
    translationProgress,
    isTransitioning,
  } = useLanguage();
  const { showToast } = useToast();

  const [currentUser, setCurrentUser] = useState(() => getStoredUser());
  const [authMode, setAuthMode] = useState('login');
  const initialDraftRef = useRef(undefined);
  if (initialDraftRef.current === undefined) {
    initialDraftRef.current = readSessionDraft(currentUser);
  }
  const initialDraft = initialDraftRef.current;

  const [activeView, setActiveView] = useState(() => {
    const savedView = initialDraft?.activeView;
    if (savedView === 'file' || savedView === 'track') return savedView;
    if (savedView === 'triage' && currentUser?.role === 'admin') return 'triage';
    return currentUser?.role === 'admin' ? 'triage' : 'file';
  });
  const [currentStep, setCurrentStep] = useState(() => {
    const s = Number(initialDraft?.currentStep);
    return Number.isInteger(s) && s >= 1 && s <= 4 ? s : 1;
  });
  const [highestStepReached, setHighestStepReached] = useState(() => {
    const s = Number(initialDraft?.currentStep);
    const h = Number(initialDraft?.highestStepReached);
    const boundedStep = Number.isInteger(s) && s >= 1 && s <= 4 ? s : 1;
    const boundedHigh = Number.isInteger(h) && h >= 1 && h <= 4 ? h : 1;
    return Math.max(boundedStep, boundedHigh);
  });
  const [firFormData, setFirFormData] = useState(() => {
    const restored = initialDraft?.firFormData;
    const base = restored
      ? sanitizeFormDataForSession(restored)
      : { ...INITIAL_FIR_FORM_DATA };
    return {
      ...base,
      reporterName:
        base.reporterName || (currentUser?.role === 'user' ? currentUser.fullName || '' : ''),
      reporterPhone:
        base.reporterPhone || (currentUser?.role === 'user' ? currentUser.mobile || '' : ''),
    };
  });

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSubmittingFollowUp, setIsSubmittingFollowUp] = useState(false);
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [isSwitchingDemoRole, setIsSwitchingDemoRole] = useState(false);
  const [demoSwitchKey, setDemoSwitchKey] = useState(0);
  const [trackPrefillId, setTrackPrefillId] = useState(() => initialDraft?.trackPrefillId || '');
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const notificationsRef = useRef([]);
  const prevUnreadRef = useRef(0);
  const notifMutationSeqRef = useRef(0);
  const lastNotifReadAtRef = useRef(0);
  const inFlightNotifMutationsRef = useRef(0);
  const pendingReadIdsRef = useRef(new Set());
  const pendingMarkAllRef = useRef(false);
  const lastMarkAllSuccessSeqRef = useRef(0);
  const detailBackHandlerRef = useRef(null);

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

  const applyNotificationsState = useCallback((nextItems, explicitUnreadCount) => {
    const count =
      typeof explicitUnreadCount === 'number'
        ? explicitUnreadCount
        : nextItems.filter((n) => !n.is_read).length;
    notificationsRef.current = nextItems;
    setNotifications(nextItems);
    setUnreadCount(count);
    prevUnreadRef.current = count;
    return count;
  }, []);

  const refreshNotifications = useCallback(
    async ({ announceNew = false, isBackgroundPoll = false } = {}) => {
      if (!currentUser) return { ok: true };
      if (
        isBackgroundPoll &&
        (inFlightNotifMutationsRef.current > 0 ||
          Date.now() - lastNotifReadAtRef.current < 10000)
      ) {
        return { ok: true, skipped: true };
      }
      const seqAtStart = notifMutationSeqRef.current;
      try {
        const res = await fetchNotifications();
        if (
          seqAtStart !== notifMutationSeqRef.current ||
          (isBackgroundPoll && inFlightNotifMutationsRef.current > 0)
        ) {
          return { ok: true, superseded: true };
        }
        if (res?.ok === false) {
          return { ok: false };
        }
        const rawItems = res.notifications || [];
        const hasPendingMutations =
          pendingMarkAllRef.current || pendingReadIdsRef.current.size > 0;
        const items = hasPendingMutations
          ? rawItems.map((n) =>
              pendingMarkAllRef.current || pendingReadIdsRef.current.has(n.id)
                ? { ...n, is_read: true }
                : n
            )
          : rawItems;
        const count =
          !hasPendingMutations && typeof res.unreadCount === 'number'
            ? res.unreadCount
            : items.filter((n) => !n.is_read).length;

        const prevCount = prevUnreadRef.current;
        applyNotificationsState(items, count);

        if (announceNew && count > prevCount && items.length > 0) {
          const newest = items.find((n) => !n.is_read) || items[0];
          if (newest) {
            showToast(`${newest.title}: ${newest.message}`, 'info', 4500);
            if (
              typeof window !== 'undefined' &&
              'Notification' in window &&
              window.Notification.permission === 'granted'
            ) {
              try {
                new window.Notification(newest.title, { body: newest.message });
              } catch {
                void 0;
              }
            }
          }
        }
        return { ok: true };
      } catch {
        return { ok: false };
      }
    },
    [currentUser, applyNotificationsState, showToast]
  );

  const handleMarkNotificationRead = useCallback(
    async (id) => {
      if (!id) return;
      const target = notificationsRef.current.find((n) => n.id === id);
      if (!target || target.is_read || pendingReadIdsRef.current.has(id)) {
        return;
      }

      pendingReadIdsRef.current.add(id);
      inFlightNotifMutationsRef.current += 1;
      const startSeq = ++notifMutationSeqRef.current;
      lastNotifReadAtRef.current = Date.now();

      const optimisticItems = notificationsRef.current.map((n) =>
        n.id === id ? { ...n, is_read: true } : n
      );
      applyNotificationsState(optimisticItems);

      try {
        const res = await markNotificationAsRead(id);
        notifMutationSeqRef.current += 1;
        lastNotifReadAtRef.current = Date.now();
        if (
          inFlightNotifMutationsRef.current === 1 &&
          startSeq + 1 === notifMutationSeqRef.current &&
          typeof res?.unreadCount === 'number'
        ) {
          setUnreadCount(res.unreadCount);
          prevUnreadRef.current = res.unreadCount;
        }
      } catch (err) {
        notifMutationSeqRef.current += 1;
        if (lastMarkAllSuccessSeqRef.current < startSeq) {
          const revertedItems = notificationsRef.current.map((n) =>
            n.id === id ? { ...n, is_read: false } : n
          );
          applyNotificationsState(revertedItems);
        }
        showToast(
          err?.message || 'Unable to mark notification as read.',
          'warning',
          3000
        );
      } finally {
        pendingReadIdsRef.current.delete(id);
        inFlightNotifMutationsRef.current = Math.max(
          0,
          inFlightNotifMutationsRef.current - 1
        );
      }
    },
    [applyNotificationsState, showToast]
  );

  const handleMarkAllNotificationsRead = useCallback(async () => {
    if (pendingMarkAllRef.current) return;
    const unreadIds = new Set(
      notificationsRef.current.filter((n) => !n.is_read).map((n) => n.id)
    );
    if (unreadIds.size === 0) return;

    pendingMarkAllRef.current = true;
    inFlightNotifMutationsRef.current += 1;
    notifMutationSeqRef.current += 1;
    lastNotifReadAtRef.current = Date.now();

    const optimisticItems = notificationsRef.current.map((n) =>
      n.is_read ? n : { ...n, is_read: true }
    );
    applyNotificationsState(optimisticItems, 0);

    try {
      await markAllNotificationsAsRead();
      const doneSeq = ++notifMutationSeqRef.current;
      lastMarkAllSuccessSeqRef.current = doneSeq;
      lastNotifReadAtRef.current = Date.now();
    } catch (err) {
      notifMutationSeqRef.current += 1;
      const revertedItems = notificationsRef.current.map((n) =>
        unreadIds.has(n.id) ? { ...n, is_read: false } : n
      );
      applyNotificationsState(revertedItems);
      showToast(
        err?.message || 'Unable to mark all notifications as read.',
        'warning',
        3000
      );
    } finally {
      pendingMarkAllRef.current = false;
      inFlightNotifMutationsRef.current = Math.max(
        0,
        inFlightNotifMutationsRef.current - 1
      );
    }
  }, [applyNotificationsState, showToast]);

  const sessionSnapshotRef = useRef(null);

  useEffect(() => {
    if (!currentUser) {
      sessionSnapshotRef.current = null;
      return;
    }
    const payload = {
      ownerId: getSessionOwnerId(currentUser),
      isDemo: Boolean(currentUser.isDemo),
      activeView,
      currentStep,
      highestStepReached,
      trackPrefillId,
      firFormData: sanitizeFormDataForSession(firFormData),
    };
    sessionSnapshotRef.current = payload;
    writeSessionDraft(payload);
  }, [currentUser, activeView, currentStep, highestStepReached, trackPrefillId, firFormData]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const flushSessionSnapshot = () => {
      if (sessionSnapshotRef.current) {
        writeSessionDraft(sessionSnapshotRef.current);
      }
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushSessionSnapshot();
      }
    };
    window.addEventListener('pagehide', flushSessionSnapshot);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', flushSessionSnapshot);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetchCurrentUser()
      .then((verified) => {
        if (!active) return;
        if (!verified) {
          clearSessionDraftState();
          setCurrentUser(null);
          return;
        }
        setCurrentUser(verified);
        if (verified.role === 'user') {
          setFirFormData((prev) => ({
            ...prev,
            reporterName: prev.reporterName || verified.fullName || '',
            reporterPhone: prev.reporterPhone || verified.mobile || '',
          }));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    notifMutationSeqRef.current += 1;
    pendingReadIdsRef.current.clear();
    pendingMarkAllRef.current = false;
    inFlightNotifMutationsRef.current = 0;
    if (!currentUser) {
      notificationsRef.current = [];
      setNotifications([]);
      setUnreadCount(0);
      prevUnreadRef.current = 0;
      return undefined;
    }

    refreshNotifications({ announceNew: false });
    const intervalId = setInterval(() => {
      refreshNotifications({ announceNew: true, isBackgroundPoll: true });
    }, 25000);

    return () => {
      notifMutationSeqRef.current += 1;
      clearInterval(intervalId);
    };
  }, [currentUser, refreshNotifications]);

  const navigateWithHistory = useCallback((view, step = 1) => {
    if (typeof window !== 'undefined' && window.history?.pushState) {
      window.history.pushState({ view, step }, '');
    }
  }, []);

  const goToStep = useCallback(
    (nextStep) => {
      const bounded = Math.min(4, Math.max(1, nextStep));
      setCurrentStep(bounded);
      setHighestStepReached((prev) => Math.max(prev, bounded));
      navigateWithHistory('file', bounded);
      scrollPageToTop();
    },
    [navigateWithHistory]
  );

  const handleChangeView = useCallback(
    (view) => {
      if (view === 'triage' && currentUser?.role !== 'admin') {
        return;
      }
      setActiveView(view);
      navigateWithHistory(view, view === 'file' ? currentStep : 1);
      scrollPageToTop();
    },
    [currentUser?.role, currentStep, navigateWithHistory]
  );

  const handleAuthSuccess = useCallback((user) => {
    clearSessionDraftState();
    setIsProfileOpen(false);
    setCurrentUser(user);
    setAuthMode('login');
    const startView = user?.role === 'admin' ? 'triage' : 'file';
    setActiveView(startView);
    setCurrentStep(1);
    setHighestStepReached(1);
    setTrackPrefillId('');
    setFirFormData({
      ...INITIAL_FIR_FORM_DATA,
      reporterName: user?.role === 'user' ? user.fullName || '' : '',
      reporterPhone: user?.role === 'user' ? user.mobile || '' : '',
    });
    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      window.Notification.permission === 'default'
    ) {
      window.Notification.requestPermission().catch(() => {});
    }
    scrollPageToTop();
  }, []);

  const handleLogout = useCallback(() => {
    setIsProfileOpen(false);
    clearAuthSession();
    clearSessionDraftState();
    setCurrentUser(null);
    setAuthMode('login');
    setActiveView('file');
    setCurrentStep(1);
    setHighestStepReached(1);
    setTrackPrefillId('');
    setFirFormData({
      ...INITIAL_FIR_FORM_DATA,
    });
    scrollPageToTop();
  }, []);

  const handleProfileUpdated = useCallback(
    (updatedProfile, { languageChanged, nextLang } = {}) => {
      if (!updatedProfile) return;
      setCurrentUser((prev) => (prev ? { ...prev, ...updatedProfile } : prev));
      updateStoredUserSession(updatedProfile);
      if (languageChanged && nextLang && nextLang !== lang) {
        setLanguage(nextLang);
      }
    },
    [lang, setLanguage]
  );

  const handleAccountDeleted = useCallback(() => {
    setIsProfileOpen(false);
    clearAuthSession();
    clearSessionDraftState();
    clearTrackedComplaintsStorage();
    notificationsRef.current = [];
    setNotifications([]);
    setUnreadCount(0);
    prevUnreadRef.current = 0;
    setCurrentUser(null);
    setAuthMode('login');
    setActiveView('file');
    setCurrentStep(1);
    setHighestStepReached(1);
    setTrackPrefillId('');
    setFirFormData({
      ...INITIAL_FIR_FORM_DATA,
    });
    scrollPageToTop();
    showToast(t('profileDeleteSuccessToast'), 'info', 4200);
  }, [showToast, t]);

  const handleSwitchDemoRole = useCallback(async () => {
    if (!currentUser?.isDemo || isSwitchingDemoRole) return;
    const targetRole = currentUser.role === 'admin' ? 'citizen' : 'admin';
    setIsSwitchingDemoRole(true);
    try {
      const res = await loginDemoRole(targetRole);
      setCurrentUser(res.user);
      setDemoSwitchKey((k) => k + 1);
      if (targetRole === 'admin') {
        setIsProfileOpen(false);
        setActiveView('triage');
      } else {
        setActiveView('file');
        setFirFormData((prev) => ({
          ...prev,
          reporterName: prev.reporterName || res.user?.fullName || '',
          reporterPhone: prev.reporterPhone || res.user?.mobile || '',
        }));
      }
      showToast(
        t('demoWelcomeToast', { name: res.user?.fullName || res.user?.name || '' }),
        'info',
        2600
      );
      scrollPageToTop();
    } catch (err) {
      showToast(
        err?.message || 'Unable to switch demo role. Please check backend connection.',
        'warning',
        4000
      );
    } finally {
      setIsSwitchingDemoRole(false);
    }
  }, [currentUser, isSwitchingDemoRole, showToast, t]);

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
      const { analyzeComplaint } = await import('./services/api');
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
        response.detectedSections && response.detectedSections.length > 0
          ? response.detectedSections
          : [];
      const customMap = new Map();
      mergedSections.forEach((s) => customMap.set(s.id, s));
      (firFormData.customSectionObjects || []).forEach((s) => {
        if (!customMap.has(s.id)) customMap.set(s.id, s);
      });
      const combinedSections = Array.from(customMap.values());

      updateFormData({
        followUpSessionId: response.sessionId,
        followUpRound: hasFollowUps ? 1 : 0,
        followUpQuestions: hasFollowUps ? response.questions : [],
        followUpAnswers: {},
        needsFollowUp: hasFollowUps,
        formalStatement: response.formalStatement || '',
        refinedNarrative: response.refinedNarrative || firFormData.narrative,
        extractedEntities: response.extractedEntities || null,
        requiredDocuments: response.requiredDocuments || [],
        aiAnalyzedSections: mergedSections,
        detectedSections: mergedSections,
        selectedSections: combinedSections,
        hasEditedFirText: false,
      });

      if (hasFollowUps) {
        scrollPageToTop();
      } else {
        goToStep(3);
      }
    } catch (err) {
      if (err?.isValidationError) {
        showToast(
          err.rejectionReason || t('toastValidationInvalidComplaint'),
          'warning',
          4600
        );
      } else if (err?.isAuthError) {
        showToast(err.message || 'Session expired. Please login again.', 'warning', 4000);
        handleLogout();
      }
    } finally {
      setIsAnalyzing(false);
    }
  }, [firFormData, lang, updateFormData, goToStep, showToast, t, handleLogout]);

  const handleSubmitFollowUp = useCallback(
    async ({ skipped = false } = {}) => {
      setIsSubmittingFollowUp(true);
      try {
        const { submitFollowUp } = await import('./services/api');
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
          response.detectedSections && response.detectedSections.length > 0
            ? response.detectedSections
            : firFormData.aiAnalyzedSections || [];
        const combinedMap = new Map();
        mergedSections.forEach((s) => combinedMap.set(s.id, s));
        (firFormData.customSectionObjects || []).forEach((s) => {
          if (!combinedMap.has(s.id)) combinedMap.set(s.id, s);
        });
        const combinedSections = Array.from(combinedMap.values());

        updateFormData({
          needsFollowUp: false,
          followUpRound: 0,
          formalStatement: response.formalStatement || firFormData.formalStatement || '',
          refinedNarrative: response.refinedNarrative || firFormData.narrative,
          extractedEntities: response.extractedEntities || firFormData.extractedEntities || null,
          requiredDocuments:
            response.requiredDocuments?.length > 0
              ? response.requiredDocuments
              : firFormData.requiredDocuments || [],
          aiAnalyzedSections: mergedSections,
          detectedSections: mergedSections,
          selectedSections: combinedSections,
          hasEditedFirText: false,
        });
        goToStep(3);
      } catch (err) {
        if (err?.isValidationError) {
          showToast(
            err.rejectionReason || t('toastValidationInvalidComplaint'),
            'warning',
            4600
          );
        } else if (err?.isAuthError) {
          showToast(err.message || 'Session expired. Please login again.', 'warning', 4000);
          handleLogout();
        }
      } finally {
        setIsSubmittingFollowUp(false);
      }
    },
    [firFormData, lang, showToast, t, updateFormData, goToStep, handleLogout]
  );

  const handleFinalizeComplaint = useCallback(
    async (firTextOverride) => {
      setIsFinalizing(true);
      try {
        const { finalizeComplaint } = await import('./services/api');
        const firText =
          firTextOverride ||
          firFormData.finalFirText ||
          firFormData.refinedNarrative ||
          firFormData.narrative;

        const result = await finalizeComplaint({
          sessionId: firFormData.followUpSessionId,
          formData: firFormData,
          firText,
          selectedSections: firFormData.selectedSections,
          lang,
        });

        updateFormData({ trackingResult: result });
        setTrackPrefillId(result.trackingId);
        showToast(t('toastFirSubmitted', { id: result.trackingId }), 'success', 4500);
        refreshNotifications({ announceNew: false });

        if (
          typeof window !== 'undefined' &&
          'Notification' in window &&
          window.Notification.permission === 'default'
        ) {
          window.Notification.requestPermission().catch(() => {});
        }
        return result;
      } catch (err) {
        if (err?.isValidationError) {
          showToast(
            err.rejectionReason || t('toastValidationInvalidComplaint'),
            'warning',
            4800
          );
        } else if (err?.isAuthError) {
          showToast(err.message || 'Session expired. Please login again.', 'warning', 4000);
          handleLogout();
        }
        throw err;
      } finally {
        setIsFinalizing(false);
      }
    },
    [firFormData, lang, showToast, t, updateFormData, refreshNotifications, handleLogout]
  );

  const handleOpenTrackWithId = useCallback(
    (trackingId = '') => {
      if (trackingId) {
        setTrackPrefillId(trackingId);
      }
      setActiveView('track');
      navigateWithHistory('track', 1);
      scrollPageToTop();
    },
    [navigateWithHistory]
  );

  const handleResetComplaint = useCallback(() => {
    (firFormData.evidenceFiles || []).forEach((item) => {
      if (item?.previewUrl) {
        URL.revokeObjectURL(item.previewUrl);
      }
    });

    clearSessionDraftState();
    setFirFormData({
      ...INITIAL_FIR_FORM_DATA,
      reporterName: currentUser?.role === 'user' ? currentUser.fullName || '' : '',
      reporterPhone: currentUser?.role === 'user' ? currentUser.mobile || '' : '',
    });
    setCurrentStep(1);
    setHighestStepReached(1);
    setActiveView('file');
    scrollPageToTop();
  }, [firFormData.evidenceFiles, currentUser]);

  const handleTopBack = useCallback(() => {
    if (!currentUser) {
      if (authMode === 'register') {
        setAuthMode('login');
        scrollPageToTop();
      }
      return;
    }

    if (detailBackHandlerRef.current && detailBackHandlerRef.current()) {
      return;
    }

    if (activeView === 'track' || activeView === 'triage') {
      setActiveView('file');
      scrollPageToTop();
      return;
    }

    if (activeView === 'file') {
      if (currentStep === 2 && firFormData.needsFollowUp) {
        updateFormData({ needsFollowUp: false });
        scrollPageToTop();
        return;
      }
      if (currentStep > 1) {
        setCurrentStep((prev) => Math.max(1, prev - 1));
        scrollPageToTop();
        return;
      }
    }

    if (typeof window !== 'undefined' && window.history.length > 1) {
      window.history.back();
    }
  }, [currentUser, authMode, activeView, currentStep, firFormData.needsFollowUp, updateFormData]);

  useEffect(() => {
    const onPopState = (event) => {
      const state = event.state;
      if (!state || !currentUser) return;
      if (state.view === 'triage' && currentUser.role !== 'admin') {
        setActiveView('file');
        return;
      }
      if (state.view) {
        setActiveView(state.view);
      }
      if (typeof state.step === 'number') {
        setCurrentStep(Math.min(4, Math.max(1, state.step)));
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [currentUser]);

  useEffect(() => {
    if (activeView === 'track' || activeView === 'triage') {
      scrollPageToTop();
    }
  }, [activeView]);

  const showTopBackBar = Boolean(
    (!currentUser && authMode === 'register') ||
      (currentUser &&
        (activeView !== 'file' || currentStep > 1 || firFormData.needsFollowUp))
  );

  const BackIcon = currentLanguage.rtl ? ArrowRight : ArrowLeft;

  const topContextLabel = !currentUser
    ? t('authTabRegister')
    : activeView === 'triage'
    ? t('navAdminPortal')
    : activeView === 'track'
    ? t('navTrackStatus')
    : t(`step${currentStep}Title`);

  return (
    <div className="min-h-screen flex flex-col overflow-x-clip print:block print:min-h-0 bg-[#F8FAFC] text-[#0F172A] dark:bg-black dark:text-[#F1F5F9] transition-colors duration-300">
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

      <div className="no-print sticky top-0 z-[35]">
        <Navbar
          currentUser={currentUser}
          activeView={activeView}
          onChangeView={(view) => {
            if (view === 'login') {
              setAuthMode('login');
              return;
            }
            handleChangeView(view);
          }}
          onOpenProfile={() => setIsProfileOpen(true)}
          onOpenTour={() => {
            setActiveView('file');
            setIsTourOpen(true);
          }}
          onLogout={handleLogout}
          onSwitchDemoRole={handleSwitchDemoRole}
          isSwitchingDemoRole={isSwitchingDemoRole}
          notifications={notifications}
          unreadCount={unreadCount}
          onMarkNotificationRead={handleMarkNotificationRead}
          onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
          onOpenNotificationComplaint={(complaintId) => {
            handleOpenTrackWithId(complaintId);
          }}
        />

        {showTopBackBar && (
          <div className="relative z-10 border-b border-slate-200/80 dark:border-neutral-800 bg-white/95 dark:bg-black/95">
            <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 h-10 sm:h-11 flex items-center justify-between gap-2 sm:gap-3">
              <button
                type="button"
                onClick={handleTopBack}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-950 hover:border-[#1D4ED8] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-neutral-200 transition-colors"
              >
                <BackIcon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('backBtn')}</span>
              </button>

              <span className="text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 truncate">
                {topContextLabel}
              </span>
            </div>
          </div>
        )}
      </div>

      <main
        className={`flex-1 mx-auto w-full max-w-7xl px-3 sm:px-6 lg:px-8 py-3 sm:py-5 lang-transition-wrapper ${
          isTransitioning ? 'is-switching' : ''
        }`}
      >
        {!currentUser ? (
          <AuthPage
            mode={authMode}
            onModeChange={(nextMode) => setAuthMode(nextMode)}
            onAuthSuccess={handleAuthSuccess}
          />
        ) : (
          <Suspense fallback={<PageLoader />}>
            {activeView === 'file' ? (
              <div className="flex flex-col md:flex-row gap-4 md:gap-6 items-start print:block">
                <StepProgress
                  currentStep={currentStep}
                  highestStepReached={highestStepReached}
                  onSelectStep={(step) => goToStep(step)}
                />

                <div
                  key={`step-${currentStep}`}
                  className="flex-1 min-w-0 w-full animate-step-in"
                >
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
                      onUpdateForm={updateFormData}
                      onBack={() => goToStep(3)}
                      onFinalize={handleFinalizeComplaint}
                      onTrackId={handleOpenTrackWithId}
                      onNewComplaint={handleResetComplaint}
                      isFinalizing={isFinalizing}
                    />
                  )}
                </div>
              </div>
            ) : activeView === 'triage' && currentUser.role === 'admin' ? (
              <div key={`view-triage-${demoSwitchKey}`} className="animate-step-in">
                <TriageDashboard
                  showToast={showToast}
                  onAuthError={handleLogout}
                  onRefreshNotifications={refreshNotifications}
                  registerBackHandler={(fn) => {
                    detailBackHandlerRef.current = fn;
                  }}
                />
              </div>
            ) : (
              <div key="view-track" className="animate-step-in">
                <TrackPage
                  currentUser={currentUser}
                  initialTrackingId={trackPrefillId}
                  onFileNew={() => {
                    setActiveView('file');
                    scrollPageToTop();
                  }}
                  onComplaintDeleted={(deletedId) => {
                    setTrackPrefillId((prev) =>
                      String(prev || '').trim().toUpperCase() === deletedId ? '' : prev
                    );
                  }}
                />
              </div>
            )}
          </Suspense>
        )}
      </main>

      <footer className="no-print border-t border-slate-200/80 dark:border-neutral-800 bg-white/70 dark:bg-neutral-950/90 py-3 sm:py-4 px-4 text-center text-xs text-slate-500 dark:text-neutral-400 transition-colors duration-300 space-y-1">
        <p>
          {t('brandName')} • {t('brandTagline')} • {t('awsPowered')}
        </p>
        <p className="text-[11px] text-slate-400 dark:text-neutral-500">
          Developed by Team Nexora
        </p>
      </footer>

      {currentUser && isTourOpen && (
        <Suspense fallback={null}>
          <TutorialTour isOpen={isTourOpen} onClose={() => setIsTourOpen(false)} />
        </Suspense>
      )}

      {currentUser && currentUser.role !== 'admin' && (
        <ProfileDrawer
          isOpen={isProfileOpen}
          currentUser={currentUser}
          onClose={() => setIsProfileOpen(false)}
          onProfileUpdated={handleProfileUpdated}
          onAccountDeleted={handleAccountDeleted}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <>
      <IntroSplash />
      <ThemeProvider>
        <LanguageProvider>
          <ToastProvider>
            <AppShell />
          </ToastProvider>
        </LanguageProvider>
      </ThemeProvider>
    </>
  );
}
