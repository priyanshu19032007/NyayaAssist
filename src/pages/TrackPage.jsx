import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Clock,
  FilePlus2,
  HelpCircle,
  Loader2,
  MessageCircle,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { INCIDENT_CATEGORIES } from '../data/bnsDatabase';
import { useDynamicText, useLanguage } from '../i18n/LanguageContext';
import { useScrollReveal } from '../hooks/useScrollReveal';
import { useToast } from '../components/Toast';
import { fetchMyComplaints, softDeleteComplaint, trackComplaint } from '../services/api';

const DEMO_TRACKING_ID = 'CMP-2026-00123';

const TRACK_STAGES = [
  {
    index: 0,
    titleKey: 'trackStep1Title',
    descKey: 'trackStep1Desc',
    statusKey: 'trackStatusSubmitted',
    Icon: FilePlus2,
  },
  {
    index: 1,
    titleKey: 'trackStep2Title',
    descKey: 'trackStep2Desc',
    statusKey: 'trackStatusVerified',
    Icon: ShieldCheck,
  },
  {
    index: 2,
    titleKey: 'trackStep3Title',
    descKey: 'trackStep3Desc',
    statusKey: 'trackStatusInvestigating',
    Icon: Search,
  },
];

function resolveStageIndex(result) {
  if (!result) return 0;
  const normalized = String(result.status || '').toLowerCase();
  if (normalized.includes('reject')) {
    return 1;
  }
  if (typeof result.currentStageIndex === 'number') {
    return Math.min(2, Math.max(0, result.currentStageIndex));
  }
  if (
    normalized.includes('investigation') ||
    normalized.includes('registered') ||
    normalized.includes('assigned') ||
    normalized.includes('action taken')
  ) {
    return 2;
  }
  if (normalized.includes('verified') || normalized.includes('review')) {
    return 1;
  }
  return 0;
}

export default function TrackPage({
  currentUser,
  initialTrackingId = '',
  onFileNew,
  onComplaintDeleted,
}) {
  const { t } = useLanguage();
  const { showToast } = useToast();
  const { ref: cardRef, isRevealed } = useScrollReveal();

  const [query, setQuery] = useState(initialTrackingId || '');
  const [result, setResult] = useState(null);
  const [isSearching, setIsSearching] = useState(false);
  const [deletingId, setDeletingId] = useState('');
  const [myComplaints, setMyComplaints] = useState([]);

  const isAdmin = currentUser?.role === 'admin';

  const loadMyList = useCallback(async () => {
    const items = await fetchMyComplaints();
    setMyComplaints(items);
  }, []);

  const runLookup = useCallback(
    async (targetId) => {
      const cleaned = String(targetId || '').trim().toUpperCase();
      if (!cleaned) return;
      setQuery(cleaned);
      setIsSearching(true);
      try {
        const response = await trackComplaint(cleaned);
        setResult(response);
        loadMyList();
      } finally {
        setIsSearching(false);
      }
    },
    [loadMyList]
  );

  useEffect(() => {
    loadMyList();
  }, [loadMyList]);

  useEffect(() => {
    if (initialTrackingId) {
      runLookup(initialTrackingId);
    }
  }, [initialTrackingId, runLookup]);

  const handleSubmit = (e) => {
    e.preventDefault();
    runLookup(query);
  };

  const handleDeleteComplaint = async (targetId) => {
    const cleanedId = String(targetId || '').trim().toUpperCase();
    if (!cleanedId || deletingId) return;
    if (
      typeof window !== 'undefined' &&
      !window.confirm(t('trackDeleteConfirm', { id: cleanedId }))
    ) {
      return;
    }

    setDeletingId(cleanedId);
    try {
      await softDeleteComplaint(cleanedId, currentUser);
      setMyComplaints((prev) =>
        prev.filter((item) => String(item.trackingId || '').toUpperCase() !== cleanedId)
      );
      if (String(result?.trackingId || '').toUpperCase() === cleanedId) {
        setResult(null);
        setQuery((prev) => (prev.trim().toUpperCase() === cleanedId ? '' : prev));
      }
      onComplaintDeleted?.(cleanedId);
      showToast(t('trackDeleteSuccess', { id: cleanedId }), 'info', 3200);
    } catch (err) {
      showToast(err?.message || t('trackDeleteFailed'), 'warning', 3400);
    } finally {
      setDeletingId('');
    }
  };

  const canCitizenDelete = Boolean(
    result?.found &&
      !isAdmin &&
      !result?.isDeletedByUser &&
      !result?.isDemo &&
      result?.user_id !== 'demo-seed' &&
      (!result?.user_id || !currentUser?.id || result.user_id === currentUser.id)
  );

  const isRejected = String(result?.status || '').toLowerCase().includes('reject');
  const stageIndex = useMemo(() => resolveStageIndex(result), [result]);
  const translatedStation = useDynamicText(result?.policeStation || '');
  const rawOfficerRemark =
    result?.officerNote || result?.reviewRemarks || result?.latestNote || '';
  const translatedOfficerNote = useDynamicText(rawOfficerRemark);

  const categoryMeta = useMemo(() => {
    if (!result?.category) return INCIDENT_CATEGORIES[5];
    return (
      INCIDENT_CATEGORIES.find((c) => c.id === result.category) ||
      INCIDENT_CATEGORIES[5]
    );
  }, [result?.category]);

  const formattedUpdated = useMemo(() => {
    if (!result?.lastUpdated) return '-';
    try {
      return new Date(result.lastUpdated).toLocaleString('en-IN');
    } catch {
      return result.lastUpdated;
    }
  }, [result?.lastUpdated]);

  const activeStageStatusText = isRejected
    ? t('trackStatusRejected')
    : t(TRACK_STAGES[stageIndex]?.statusKey || 'trackStatusSubmitted');

  const displayedOfficerRemark =
    translatedOfficerNote ||
    rawOfficerRemark ||
    (isRejected ? t('trackRejectedDefaultNote') : '');

  const whatsappUrl = useMemo(() => {
    if (!result?.found || !result?.trackingId) return '#';
    const message = t('trackWhatsappStatusText', {
      id: result.trackingId,
      status: activeStageStatusText,
      station: translatedStation || result.policeStation || '-',
      updated: formattedUpdated,
    });
    return `https://wa.me/?text=${encodeURIComponent(message)}`;
  }, [result, activeStageStatusText, translatedStation, formattedUpdated, t]);

  return (
    <div className="space-y-4 sm:space-y-6">
      <section className="rounded-2xl sm:rounded-3xl border border-slate-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-4 sm:p-8 shadow-sm space-y-4 sm:space-y-5 transition-colors duration-300">
        <div>
          <h1 className="text-lg sm:text-2xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            {t('trackPageTitle')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
            {t('trackPageSubtitle')}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5 sm:gap-3">
          <label className="flex-1 block">
            <span className="sr-only">{t('trackInputLabel')}</span>
            <input
              type="text"
              maxLength={64}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('trackInputPlaceholder')}
              aria-label={t('trackInputLabel')}
              className="w-full rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-black px-4 py-2.5 sm:py-3 text-sm font-mono uppercase tracking-wide text-[#0F172A] dark:text-[#F1F5F9] placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
            />
          </label>

          <button
            type="submit"
            disabled={isSearching || !query.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] hover:bg-blue-800 disabled:opacity-60 px-6 py-2.5 sm:py-3 text-sm font-semibold text-white shadow-sm transition-colors shrink-0"
          >
            {isSearching ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>{t('trackCheckingLabel')}</span>
              </>
            ) : (
              <>
                <Search className="h-4 w-4" aria-hidden="true" />
                <span>{t('trackBtnLabel')}</span>
              </>
            )}
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {isAdmin && (
            <button
              type="button"
              onClick={() => runLookup(DEMO_TRACKING_ID)}
              className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 dark:border-blue-900/70 bg-blue-50/80 dark:bg-blue-950/40 hover:border-[#1D4ED8] px-3.5 py-1.5 text-xs font-semibold text-[#1D4ED8] dark:text-blue-300 transition-colors"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
              <span>{t('trackTryDemoChip')}</span>
            </button>
          )}

          {myComplaints.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-slate-500 dark:text-slate-400 ms-1">
                {t('trackRecentHeading')}:
              </span>
              {myComplaints.slice(0, 6).map((item) => {
                const itemIsRejected = String(item.status || '')
                  .toLowerCase()
                  .includes('reject');
                const canDeleteItem = Boolean(
                  !isAdmin &&
                    !item.isDemo &&
                    !item.isDeletedByUser &&
                    item.user_id !== 'demo-seed'
                );
                return (
                  <div
                    key={item.trackingId}
                    className={`inline-flex items-center rounded-full border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-black transition-colors overflow-hidden ${
                      itemIsRejected ? 'hover:border-red-500' : 'hover:border-[#059669]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => runLookup(item.trackingId)}
                      className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-mono font-semibold text-slate-700 dark:text-neutral-200"
                    >
                      <span>{item.trackingId}</span>
                      <span
                        className={`font-sans text-[10px] ${
                          itemIsRejected
                            ? 'font-semibold text-red-600 dark:text-red-400'
                            : 'text-[#059669] dark:text-[#34D399]'
                        }`}
                      >
                        ({itemIsRejected ? t('trackStatusRejected') : item.status})
                      </span>
                    </button>
                    {canDeleteItem && (
                      <button
                        type="button"
                        disabled={deletingId === item.trackingId}
                        onClick={() => handleDeleteComplaint(item.trackingId)}
                        aria-label={`${t('trackDeleteBtn')} ${item.trackingId}`}
                        title={t('trackDeleteBtn')}
                        className="inline-flex items-center justify-center pe-2.5 ps-1 py-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 disabled:opacity-50 transition-colors"
                      >
                        {deletingId === item.trackingId ? (
                          <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                        ) : (
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                        )}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {result && result.found && (
        <section
          ref={cardRef}
          className={`reveal-item ${
            isRevealed ? 'is-revealed' : ''
          } rounded-2xl sm:rounded-3xl border border-slate-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-4 sm:p-8 shadow-sm space-y-4 sm:space-y-6 animate-step-in transition-colors duration-300`}
        >
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 sm:gap-4 border-b border-slate-100 dark:border-neutral-800 pb-4 sm:pb-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t('trackingIdLabel')}
              </p>
              <div className="flex flex-wrap items-center gap-2.5 mt-1">
                <h2 className="text-xl sm:text-2xl font-bold font-mono tracking-wide text-[#1D4ED8] dark:text-blue-400">
                  {result.trackingId}
                </h2>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-bold ${
                    isRejected
                      ? 'bg-red-50 dark:bg-red-950/60 border-red-200 dark:border-red-900 text-red-600 dark:text-red-400'
                      : 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-900 text-[#059669] dark:text-[#34D399]'
                  }`}
                >
                  {isRejected ? (
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{activeStageStatusText}</span>
                </span>
                {result.isDeletedByUser && (
                  <span className="inline-flex items-center rounded-full bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 px-3 py-1 text-xs font-bold text-rose-700 dark:text-rose-300">
                    {t('trackDeletedByUserBadge')}
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              {canCitizenDelete && (
                <button
                  type="button"
                  disabled={deletingId === result.trackingId}
                  onClick={() => handleDeleteComplaint(result.trackingId)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-950/70 disabled:opacity-60 px-4 py-2.5 text-xs sm:text-sm font-bold text-rose-700 dark:text-rose-300 shadow-sm transition-colors"
                >
                  {deletingId === result.trackingId ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>{t('trackDeletingBtn')}</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      <span>{t('trackDeleteBtn')}</span>
                    </>
                  )}
                </button>
              )}

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#25D366] hover:bg-emerald-600 px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm transition-colors"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                <span>{t('trackShareWhatsappBtn')}</span>
              </a>
            </div>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-4">
            <div className="rounded-2xl border border-slate-200/80 dark:border-neutral-800 bg-slate-50/70 dark:bg-black p-3 sm:p-4">
              <dt className="text-xs font-semibold text-slate-500 dark:text-neutral-400">
                {t('trackCategoryLabel')}
              </dt>
              <dd className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9] mt-1">
                {t(categoryMeta.titleKey)}
              </dd>
            </div>

            <div className="rounded-2xl border border-slate-200/80 dark:border-neutral-800 bg-slate-50/70 dark:bg-black p-3 sm:p-4">
              <dt className="text-xs font-semibold text-slate-500 dark:text-neutral-400 flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-blue-400" aria-hidden="true" />
                <span>{t('trackStationLabel')}</span>
              </dt>
              <dd className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9] mt-1">
                {translatedStation || result.policeStation || t('firPoliceStationFallback')}
              </dd>
            </div>

            <div className="rounded-2xl border border-slate-200/80 dark:border-neutral-800 bg-slate-50/70 dark:bg-black p-3 sm:p-4">
              <dt className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
                <span>{t('trackLastUpdatedLabel')}</span>
              </dt>
              <dd className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9] mt-1">
                {formattedUpdated}
              </dd>
            </div>
          </dl>

          <div className="relative space-y-3 sm:space-y-4">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {t('trackStepperHeading')}
            </h3>

            <div className="relative">
              {isRejected && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute inset-0 z-20 flex items-center justify-center"
                >
                  <span className="rounded-xl border-4 border-red-600/80 bg-white/65 dark:bg-neutral-950/65 px-5 py-1.5 sm:px-7 sm:py-2 text-xl sm:text-3xl font-black uppercase tracking-[0.2em] text-red-600/85 -rotate-12 opacity-80 ring-2 ring-red-600/30 shadow-sm">
                    REJECTED
                  </span>
                </div>
              )}

              <div className="hidden md:block space-y-3">
                <div className="relative grid grid-cols-3 gap-4 py-2 overflow-visible">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 -translate-y-1/2 left-[16.66%] right-[16.66%] h-1 rounded-full bg-slate-200 dark:bg-neutral-800 z-0 overflow-hidden"
                  >
                    <div
                      style={{ width: `${(stageIndex / 2) * 100}%` }}
                      className={`absolute inset-y-0 start-0 rounded-full transition-all duration-700 ease-out ${
                        isRejected ? 'bg-red-500' : 'bg-[#059669] dark:bg-[#34D399]'
                      }`}
                    />
                  </div>

                  {TRACK_STAGES.map((stage) => {
                    const isCompleted = stage.index <= stageIndex;
                    const isCurrent = stage.index === stageIndex;
                    const isRejectedStep = isRejected && stage.index === 1;
                    const IconComponent = isRejectedStep ? XCircle : stage.Icon;

                    return (
                      <div
                        key={`node-${stage.index}`}
                        className="flex items-center justify-center overflow-visible"
                      >
                        <div className="relative flex items-center justify-center p-1.5">
                          {isCurrent && (
                            <span
                              aria-hidden="true"
                              className={`absolute h-12 w-12 rounded-full animate-ping ${
                                isRejected
                                  ? 'bg-red-500/25'
                                  : 'bg-[#059669]/25 dark:bg-[#34D399]/25'
                              }`}
                            />
                          )}
                          <span
                            className={`relative z-10 flex h-12 w-12 items-center justify-center rounded-full ring-4 ring-white dark:ring-neutral-950 shadow-sm transition-colors duration-300 ${
                              isCompleted
                                ? isRejected
                                  ? 'bg-red-500 border border-red-500 text-white'
                                  : 'bg-[#059669] dark:bg-[#34D399] text-white dark:text-black'
                                : 'bg-slate-200 dark:bg-neutral-800 text-slate-500 dark:text-neutral-400'
                            }`}
                          >
                            <IconComponent className="h-5 w-5" aria-hidden="true" />
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <ol className="grid grid-cols-3 gap-4">
                  {TRACK_STAGES.map((stage) => {
                    const isCompleted = stage.index <= stageIndex;
                    const isRejectedStep = isRejected && stage.index === 1;
                    const stepTitle = isRejectedStep
                      ? t('trackStep2RejectedTitle')
                      : t(stage.titleKey);
                    const stepDesc = isRejectedStep
                      ? t('trackStep2RejectedDesc')
                      : t(stage.descKey);

                    return (
                      <li
                        key={`card-${stage.index}`}
                        className={`rounded-2xl border p-4 sm:p-5 text-center transition-all duration-300 ${
                          isCompleted
                            ? isRejected
                              ? 'border-red-500/70 bg-red-50/70 dark:bg-red-950/25'
                              : 'border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/50 dark:bg-emerald-950/25'
                            : 'border-slate-200 dark:border-neutral-800 bg-slate-50/50 dark:bg-black/60 opacity-80'
                        }`}
                      >
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                          {t('stepCounterLabel', {
                            current: stage.index + 1,
                            total: 3,
                          })}
                        </p>
                        <h4
                          className={`text-sm sm:text-base font-bold ${
                            isRejectedStep
                              ? 'text-red-500 dark:text-red-400'
                              : 'text-[#0F172A] dark:text-[#F1F5F9]'
                          }`}
                        >
                          {stepTitle}
                        </h4>
                        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed mt-1">
                          {stepDesc}
                        </p>
                      </li>
                    );
                  })}
                </ol>
              </div>

              <ol className="flex flex-col md:hidden">
                {TRACK_STAGES.map((stage, idx) => {
                  const isCompleted = stage.index <= stageIndex;
                  const isCurrent = stage.index === stageIndex;
                  const isConnectorFilled = stage.index < stageIndex;
                  const isLast = idx === TRACK_STAGES.length - 1;
                  const isRejectedStep = isRejected && stage.index === 1;
                  const IconComponent = isRejectedStep ? XCircle : stage.Icon;
                  const stepTitle = isRejectedStep
                    ? t('trackStep2RejectedTitle')
                    : t(stage.titleKey);
                  const stepDesc = isRejectedStep
                    ? t('trackStep2RejectedDesc')
                    : t(stage.descKey);

                  return (
                    <li
                      key={`mobile-${stage.index}`}
                      className="flex items-stretch gap-3"
                    >
                      <div className="flex flex-col items-center shrink-0">
                        <div className="relative flex items-center justify-center p-1">
                          {isCurrent && (
                            <span
                              aria-hidden="true"
                              className={`absolute h-10 w-10 rounded-full animate-ping ${
                                isRejected
                                  ? 'bg-red-500/25'
                                  : 'bg-[#059669]/25 dark:bg-[#34D399]/25'
                              }`}
                            />
                          )}
                          <span
                            className={`relative z-10 flex h-10 w-10 items-center justify-center rounded-full ring-4 ring-white dark:ring-neutral-950 transition-colors duration-300 ${
                              isCompleted
                                ? isRejected
                                  ? 'bg-red-500 border border-red-500 text-white'
                                  : 'bg-[#059669] dark:bg-[#34D399] text-white dark:text-black'
                                : 'bg-slate-200 dark:bg-neutral-800 text-slate-500 dark:text-neutral-400'
                            }`}
                          >
                            <IconComponent className="h-4 w-4" aria-hidden="true" />
                          </span>
                        </div>
                        {!isLast && (
                          <div
                            aria-hidden="true"
                            className={`w-1 flex-1 min-h-[18px] rounded-full my-1 transition-colors duration-500 ${
                              isConnectorFilled
                                ? isRejected
                                  ? 'bg-red-500'
                                  : 'bg-[#059669] dark:bg-[#34D399]'
                                : 'bg-slate-200 dark:bg-neutral-800'
                            }`}
                          />
                        )}
                      </div>

                      <div
                        className={`flex-1 ${
                          isLast ? '' : 'mb-2.5'
                        } rounded-2xl border p-3.5 transition-all duration-300 ${
                          isCompleted
                            ? isRejected
                              ? 'border-red-500/70 bg-red-50/70 dark:bg-red-950/25'
                              : 'border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/50 dark:bg-emerald-950/25'
                            : 'border-slate-200 dark:border-neutral-800 bg-slate-50/50 dark:bg-black/60 opacity-80'
                        }`}
                      >
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-0.5">
                          {t('stepCounterLabel', {
                            current: stage.index + 1,
                            total: 3,
                          })}
                        </p>
                        <h4
                          className={`text-sm font-bold ${
                            isRejectedStep
                              ? 'text-red-500 dark:text-red-400'
                              : 'text-[#0F172A] dark:text-[#F1F5F9]'
                          }`}
                        >
                          {stepTitle}
                        </h4>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mt-1">
                          {stepDesc}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>

          {displayedOfficerRemark && (
            <div
              className={`rounded-2xl border p-3.5 sm:p-4 space-y-1 ${
                isRejected
                  ? 'border-red-500/40 dark:border-red-500/40 bg-red-50/70 dark:bg-red-950/30'
                  : 'border-blue-200/80 dark:border-blue-900/50 bg-blue-50/50 dark:bg-blue-950/30'
              }`}
            >
              <p
                className={`text-xs font-bold uppercase tracking-wider ${
                  isRejected
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-[#1D4ED8] dark:text-blue-400'
                }`}
              >
                {t('trackOfficerNoteHeading')}
              </p>
              <p className="text-sm text-[#0F172A] dark:text-[#F1F5F9] leading-relaxed">
                {displayedOfficerRemark}
              </p>
            </div>
          )}
        </section>
      )}

      {result && !result.found && (
        <section className="rounded-2xl sm:rounded-3xl border border-orange-200 dark:border-orange-900/50 bg-orange-50/70 dark:bg-orange-950/20 p-5 sm:p-8 text-center space-y-4 animate-step-in">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-100 dark:bg-orange-950/70 text-[#EA580C] dark:text-[#FB923C]">
            <HelpCircle className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="text-lg font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              {result.forbidden ? t('authAccessDeniedError') : t('trackNotFoundTitle')}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {result.forbidden
                ? result.errorMessage || t('authAccessDeniedError')
                : t('trackNotFoundFriendly')}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {isAdmin && (
              <button
                type="button"
                onClick={() => runLookup(DEMO_TRACKING_ID)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] hover:bg-blue-800 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white transition-colors"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>{t('trackTryDemoChip')}</span>
              </button>
            )}
            {onFileNew && (
              <button
                type="button"
                onClick={onFileNew}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 dark:text-neutral-200 hover:border-[#1D4ED8] transition-colors"
              >
                <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                <span>{t('trackFileNewCta')}</span>
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
