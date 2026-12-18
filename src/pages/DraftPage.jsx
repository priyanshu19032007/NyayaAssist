import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  Eye,
  FileCheck2,
  Loader2,
  MessageCircle,
  Pause,
  Play,
  Printer,
  RotateCcw,
  Search,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { INCIDENT_CATEGORIES, PENDING_CLASSIFICATION_LABEL } from '../data/bnsDatabase';
import { useDynamicText, useLanguage } from '../i18n/LanguageContext';
import { useToast } from '../components/Toast';
import { validateComplaintInput } from '../utils/complaintValidation';
import { resolveFirDraftFields } from '../utils/firDraftFields';

function isSafeMediaUrl(url) {
  if (!url || typeof url !== 'string') return false;
  return (
    url.startsWith('/uploads/') ||
    url.startsWith('https://') ||
    url.startsWith('http://localhost:') ||
    url.startsWith('http://127.0.0.1:') ||
    url.startsWith('blob:')
  );
}

function TranslatedBnsRow({ section, t }) {
  const translatedTitle = useDynamicText(section.title);
  const translatedSummary = useDynamicText(section.legalSummary);
  const translatedIpc = useDynamicText(section.ipcEquivalent);

  return (
    <tr className="border-t border-slate-200 dark:border-slate-700/70 align-top">
      <td className="px-3 py-2.5 font-bold text-[#1D4ED8] dark:text-blue-400 whitespace-nowrap">
        {t('bnsSectionPrefix')} {section.bnsSection}
        <span
          className={`mt-1 block w-fit rounded px-1.5 py-0.5 text-[10px] font-semibold ${
            section.cognizable
              ? 'bg-emerald-50 text-[#059669] dark:bg-emerald-950/60 dark:text-[#34D399]'
              : 'bg-orange-50 text-[#EA580C] dark:bg-orange-950/60 dark:text-[#FB923C]'
          }`}
        >
          {section.cognizable ? t('bnsCognizableShort') : t('bnsNonCognizableShort')}
        </span>
      </td>
      <td className="px-3 py-2.5 text-slate-700 dark:text-slate-300 whitespace-nowrap font-medium">
        {translatedIpc}
      </td>
      <td className="px-3 py-2.5 text-slate-800 dark:text-slate-200">
        <p className="font-semibold">{translatedTitle}</p>
        <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
          {translatedSummary}
        </p>
      </td>
    </tr>
  );
}

export default function DraftPage({
  formData,
  onUpdateForm,
  onBack,
  onNext,
  onFinalize,
  onTrackId,
  isFinalizing,
}) {
  const { lang, currentLanguage, t, translateDynamic } = useLanguage();
  const { showToast } = useToast();

  const [isEditing, setIsEditing] = useState(false);
  const [speechState, setSpeechState] = useState('idle');
  const [speechRate, setSpeechRate] = useState(1);
  const [translatedSectionMap, setTranslatedSectionMap] = useState({});
  const [submitError, setSubmitError] = useState('');
  const audioRef = useRef(null);
  const trackingCardRef = useRef(null);

  const selectedSections = formData.selectedSections || [];
  const formattedDate = useMemo(() => {
    try {
      return new Date().toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      });
    } catch {
      return formData.incidentDate || '';
    }
  }, [formData.incidentDate]);

  const resolvedFields = useMemo(
    () =>
      resolveFirDraftFields(formData, {
        filingDate: formattedDate,
        districtFallback: t('firDistrictFallback'),
        accusedUnknown: t('firAccusedUnknown'),
        filingDateSuffix: t('firFilingDateSuffix'),
      }),
    [formData, formattedDate, t]
  );

  const rawNarrative = resolvedFields.detailedStatement;
  const translatedNarrative = useDynamicText(rawNarrative);
  const translatedAccused = useDynamicText(
    resolvedFields.accusedDetails !== t('firAccusedUnknown')
      ? resolvedFields.accusedDetails
      : ''
  );
  const translatedPlace = useDynamicText(resolvedFields.placeOfOccurrence);
  const translatedPendingClassification = useDynamicText(PENDING_CLASSIFICATION_LABEL);

  const categoryMeta = useMemo(
    () => INCIDENT_CATEGORIES.find((c) => c.id === formData.category) || INCIDENT_CATEGORIES[5],
    [formData.category]
  );

  useEffect(() => {
    let active = true;
    if (lang === 'en' || selectedSections.length === 0) {
      setTranslatedSectionMap({});
      return undefined;
    }

    Promise.all(
      selectedSections.map(async (sec) => {
        const [titleTr, summaryTr, ipcTr] = await Promise.all([
          translateDynamic(sec.title, lang),
          translateDynamic(sec.legalSummary, lang),
          translateDynamic(sec.ipcEquivalent, lang),
        ]);
        return [sec.id, { title: titleTr, summary: summaryTr, ipc: ipcTr }];
      })
    ).then((entries) => {
      if (active) {
        setTranslatedSectionMap(Object.fromEntries(entries));
      }
    });

    return () => {
      active = false;
    };
  }, [lang, selectedSections, translateDynamic]);

  const subjectLine = useMemo(() => {
    if (selectedSections.length === 0) {
      return t('firSubjectGeneric');
    }
    const bnsList = selectedSections.map((s) => s.bnsSection).join(', ');
    const ipcList = selectedSections
      .map((s) => translatedSectionMap[s.id]?.ipc || s.ipcEquivalent)
      .join(', ');
    return t('firSubjectTemplate', { sections: bnsList, ipc: ipcList });
  }, [selectedSections, translatedSectionMap, t]);

  const evidenceSummaryText = useMemo(() => {
    const files = formData.evidenceFiles || [];
    const parts = [];
    if (files.length > 0) {
      parts.push(
        `${t('firEvidenceCountText', { count: files.length })} (${files
          .map((f) => f.name)
          .join(', ')})`
      );
    }
    if (formData.audioBlob) {
      parts.push(t('firAudioAttachedText'));
    }
    return parts.length > 0 ? parts.join(' • ') : t('firNoEvidenceText');
  }, [formData.evidenceFiles, formData.audioBlob, t]);

  const generatedPlainText = useMemo(() => {
    const policeStation =
      formData.policeStation?.trim() || t('firPoliceStationFallback');
    const districtState =
      formData.districtState?.trim() || t('firDistrictFallback');
    const reporterName = formData.reporterName?.trim() || t('firComplainantFallback');
    const guardianName =
      formData.guardianName?.trim() || t('firGuardianFallback');
    const address = formData.reporterAddress?.trim() || t('firAddressFallback');
    const phone = formData.reporterPhone?.trim() || t('firPhoneFallback');
    const dateTime = resolvedFields.dateTimeDisplay || `${formattedDate} (${t('firFilingDateSuffix')})`;
    const placeText = translatedPlace || resolvedFields.placeOfOccurrence || districtState;
    const accused = translatedAccused || resolvedFields.accusedDetails || t('firAccusedUnknown');

    const provisionsLines =
      selectedSections.length > 0
        ? selectedSections
            .map((sec) => {
              const tr = translatedSectionMap[sec.id];
              const title = tr?.title || sec.title;
              const ipc = tr?.ipc || sec.ipcEquivalent;
              return `- ${t('bnsSectionPrefix')} ${sec.bnsSection} (${ipc}): ${title}`;
            })
            .join('\n')
        : `- ${translatedPendingClassification || PENDING_CLASSIFICATION_LABEL}`;

    return [
      t('firPaperBadge'),
      '',
      t('firToLine'),
      t('firShoLine'),
      `${t('firPoliceStationPrefix')} ${policeStation}`,
      `${t('firDistrictPrefix')} ${districtState}`,
      `${t('firDatePrefix')} ${formattedDate}`,
      '',
      `${t('firSubjectPrefix')} ${subjectLine}`,
      '',
      t('firSalutation'),
      '',
      t('firComplainantIntro', {
        name: reporterName,
        guardian: guardianName,
        address,
        phone,
      }),
      '',
      `${t('firFactsHeading').toUpperCase()}:`,
      `- ${t('firFactDateTime')}: ${dateTime}`,
      `- ${t('firFactPlace')}: ${placeText}`,
      `- ${t('firFactCategory')}: ${t(categoryMeta.titleKey)}`,
      `- ${t('firFactAccused')}: ${accused}`,
      `- ${t('firFactEvidence')}: ${evidenceSummaryText}`,
      '',
      `${t('firNarrativeSectionTitle')}:`,
      translatedNarrative || t('narrativePlaceholder'),
      '',
      `${t('firTableTitle')}:`,
      provisionsLines,
      '',
      `${t('firPrayerHeading')}:`,
      t('firPrayerBody'),
      '',
      t('firThankingYou'),
      t('firYoursFaithfully'),
      reporterName,
      `${t('firSignatureLabel')}: ______________________`,
      `${t('firContactLabel')}: ${phone}`,
    ].join('\n');
  }, [
    formData,
    formattedDate,
    resolvedFields,
    subjectLine,
    translatedPlace,
    translatedAccused,
    translatedPendingClassification,
    evidenceSummaryText,
    translatedNarrative,
    selectedSections,
    translatedSectionMap,
    categoryMeta.titleKey,
    t,
  ]);

  const effectiveFirText = formData.hasEditedFirText
    ? formData.finalFirText
    : generatedPlainText;

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setSpeechState('idle');
    }
  }, [lang]);

  useEffect(() => {
    if (formData.trackingResult?.trackingId && trackingCardRef.current) {
      trackingCardRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [formData.trackingResult?.trackingId]);

  const handleToggleEdit = () => {
    if (!isEditing && !formData.hasEditedFirText) {
      onUpdateForm({
        finalFirText: generatedPlainText,
        hasEditedFirText: true,
      });
    }
    setIsEditing((prev) => !prev);
  };

  const handleResetDraft = () => {
    onUpdateForm({
      finalFirText: '',
      hasEditedFirText: false,
    });
    setIsEditing(false);
  };

  const handleCopyApplication = async () => {
    try {
      await navigator.clipboard.writeText(effectiveFirText);
      showToast(t('toastCopied'), 'success', 2200);
    } catch {
      const el = document.createElement('textarea');
      el.value = effectiveFirText;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      showToast(t('toastCopied'), 'success', 2200);
    }
  };

  const handleDownloadTxt = () => {
    const blob = new Blob([effectiveFirText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `NyayaAssist_FIR_${formData.incidentDate || 'draft'}.txt`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  const rawAudioUrl = formData.trackingResult?.audioUrl || null;
  const pollyAudioUrl = isSafeMediaUrl(rawAudioUrl) ? rawAudioUrl : null;

  const handlePlayAudio = () => {
    if (pollyAudioUrl && audioRef.current) {
      audioRef.current.playbackRate = speechRate;
      audioRef.current.play();
      setSpeechState('playing');
      return;
    }

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      showToast(t('audioUnsupported'), 'warning');
      return;
    }

    if (speechState === 'paused') {
      window.speechSynthesis.resume();
      setSpeechState('playing');
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(effectiveFirText);
    const targetLocale = currentLanguage.speechLocale || 'en-IN';
    utterance.lang = targetLocale;
    utterance.rate = speechRate;

    const voices = window.speechSynthesis.getVoices();
    if (voices.length > 0) {
      const langPrefix = targetLocale.split('-')[0].toLowerCase();
      const matchedVoice =
        voices.find((v) => v.lang.toLowerCase() === targetLocale.toLowerCase()) ||
        voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix));
      if (matchedVoice) {
        utterance.voice = matchedVoice;
      }
    }

    utterance.onend = () => setSpeechState('idle');
    utterance.onerror = () => setSpeechState('idle');

    setSpeechState('playing');
    window.speechSynthesis.speak(utterance);
  };

  const handlePauseAudio = () => {
    if (pollyAudioUrl && audioRef.current) {
      audioRef.current.pause();
      setSpeechState('paused');
      return;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.pause();
      setSpeechState('paused');
    }
  };

  const handleStopAudio = () => {
    if (pollyAudioUrl && audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setSpeechState('idle');
      return;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setSpeechState('idle');
    }
  };

  const handleCopyTrackingId = async () => {
    const id = formData.trackingResult?.trackingId;
    if (!id) return;
    try {
      await navigator.clipboard.writeText(id);
      showToast(t('toastCopied'), 'success', 2200);
    } catch {
      return;
    }
  };

  const handleFinalizeSubmit = async () => {
    setSubmitError('');
    const baseText = formData.narrative?.trim() || effectiveFirText;
    const baseCheck = validateComplaintInput(baseText);
    if (!baseCheck.isValid) {
      setSubmitError(baseCheck.rejectionReason);
      showToast(baseCheck.rejectionReason, 'warning', 4500);
      return;
    }

    if (formData.hasEditedFirText) {
      const editedCheck = validateComplaintInput(effectiveFirText);
      if (!editedCheck.isValid) {
        setSubmitError(editedCheck.rejectionReason);
        showToast(editedCheck.rejectionReason, 'warning', 4500);
        return;
      }
    }

    try {
      await onFinalize(effectiveFirText);
    } catch (err) {
      const message =
        err?.rejectionReason || err?.message || t('toastValidationInvalidComplaint');
      setSubmitError(message);
    }
  };

  const trackingResult = formData.trackingResult;
  const BackIcon = currentLanguage.rtl ? ArrowRight : ArrowLeft;
  const ForwardIcon = currentLanguage.rtl ? ArrowLeft : ArrowRight;

  const whatsappUrl = useMemo(() => {
    if (!trackingResult?.trackingId) return '#';
    const message = t('whatsappShareText', {
      id: trackingResult.trackingId,
      status: trackingResult.status || 'Submitted',
      date: formattedDate,
    });
    return `https://wa.me/?text=${encodeURIComponent(message)}`;
  }, [trackingResult, formattedDate, t]);

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="no-print flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-2xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            {t('step3Heading')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            {t('step3Subheading')}
          </p>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#111827] px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
        >
          <BackIcon className="h-4 w-4" aria-hidden="true" />
          <span>{t('backBtn')}</span>
        </button>
      </div>

      <div className="no-print sm:sticky sm:top-[112px] lg:top-[108px] z-30 rounded-2xl border border-slate-200/90 dark:border-[#1E293B] bg-white/95 dark:bg-[#111827]/95 backdrop-blur-md p-2.5 sm:p-3 shadow-sm transition-colors duration-300">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleToggleEdit}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                isEditing
                  ? 'border-[#1D4ED8] bg-blue-50 dark:bg-blue-950/50 text-[#1D4ED8] dark:text-blue-300'
                  : 'border-slate-200 dark:border-[#1E293B] bg-slate-50 dark:bg-[#0B1120] text-slate-700 dark:text-slate-200 hover:border-[#1D4ED8]'
              }`}
            >
              {isEditing ? (
                <>
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('draftPreviewBtn')}</span>
                </>
              ) : (
                <>
                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('draftEditBtn')}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleCopyApplication}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#1E293B] bg-slate-50 dark:bg-[#0B1120] hover:border-[#1D4ED8] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('draftCopyBtn')}</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#1E293B] bg-slate-50 dark:bg-[#0B1120] hover:border-[#1D4ED8] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('draftPrintBtn')}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadTxt}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#1E293B] bg-slate-50 dark:bg-[#0B1120] hover:border-[#1D4ED8] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('draftDownloadBtn')}</span>
            </button>
          </div>

          <button
            type="button"
            disabled={isFinalizing || Boolean(trackingResult?.trackingId)}
            onClick={handleFinalizeSubmit}
            className="w-full lg:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#059669] hover:bg-emerald-700 dark:bg-[#34D399] dark:text-[#0B1120] dark:hover:bg-emerald-300 disabled:opacity-75 px-4 py-2.5 lg:py-2 text-xs sm:text-sm font-bold text-white shadow-sm transition-colors"
          >
            {isFinalizing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>{t('draftConfirmingBtn')}</span>
              </>
            ) : trackingResult?.trackingId ? (
              <>
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>{t('draftAlreadySubmittedBtn')}</span>
              </>
            ) : (
              <>
                <FileCheck2 className="h-4 w-4" aria-hidden="true" />
                <span>{t('draftConfirmBtn')}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {submitError && (
        <div
          role="alert"
          className="no-print rounded-2xl border border-rose-300 dark:border-rose-800/80 bg-rose-50 dark:bg-rose-950/40 p-3.5 sm:p-4 flex items-start justify-between gap-3 text-xs sm:text-sm text-rose-800 dark:text-rose-200 animate-step-in"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <AlertTriangle
              className="h-5 w-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="font-bold">{t('validationBannerTitle')}</p>
              <p className="mt-0.5 leading-relaxed">{submitError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSubmitError('')}
            aria-label={t('closeBtn')}
            className="p-1 rounded-lg text-rose-500 hover:text-rose-800 dark:hover:text-rose-200 shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <section className="no-print rounded-2xl border border-blue-200/80 dark:border-[#1E293B] bg-blue-50/50 dark:bg-[#111827] p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 transition-colors duration-300">
        <div className="flex items-center gap-3 min-w-0">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1D4ED8] text-white">
            <Volume2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              {t('audioBarTitle')}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {pollyAudioUrl ? t('audioPollyLabel') : t('audioBrowserLabel')} •{' '}
              {currentLanguage.nativeName}
            </p>
          </div>
        </div>

        {pollyAudioUrl && (
          <audio
            ref={audioRef}
            src={pollyAudioUrl}
            onEnded={() => setSpeechState('idle')}
            className="hidden"
          />
        )}

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          {speechState === 'playing' ? (
            <button
              type="button"
              onClick={handlePauseAudio}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#EA580C] hover:bg-orange-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors"
            >
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('audioPauseBtn')}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handlePlayAudio}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] hover:bg-blue-800 px-3.5 py-2 text-xs font-semibold text-white transition-colors"
            >
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              <span>
                {speechState === 'paused' ? t('audioResumeBtn') : t('audioPlayBtn')}
              </span>
            </button>
          )}

          {speechState !== 'idle' && (
            <button
              type="button"
              onClick={handleStopAudio}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#0B1120] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-rose-600 transition-colors"
            >
              <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              <span>{t('audioStopBtn')}</span>
            </button>
          )}

          <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#0B1120] p-1">
            {[0.9, 1, 1.15].map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => setSpeechRate(rate)}
                className={`rounded-lg px-2 py-1 text-[11px] font-bold transition-colors ${
                  speechRate === rate
                    ? 'bg-[#1D4ED8] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {rate}x
              </button>
            ))}
          </div>
        </div>
      </section>

      {trackingResult?.trackingId && (
        <section
          ref={trackingCardRef}
          className="no-print rounded-2xl sm:rounded-3xl border-2 border-[#059669]/40 dark:border-[#34D399]/40 bg-emerald-50/80 dark:bg-emerald-950/30 p-4 sm:p-6 shadow-md animate-step-in space-y-3 sm:space-y-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#059669] dark:bg-[#34D399] text-white dark:text-[#0B1120]">
                <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
              </span>
              <div>
                <span className="inline-block rounded-full bg-emerald-100 dark:bg-emerald-900/60 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#059669] dark:text-[#34D399] mb-1">
                  {t('finalizeCardBadge')}
                </span>
                <h2 className="text-lg sm:text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  {t('finalizeSuccessTitle')}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                  {t('finalizeSuccessSubtitle')}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 dark:border-emerald-800/70 bg-white dark:bg-[#111827] p-3.5 sm:p-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t('trackingIdLabel')}
              </p>
              <p className="text-xl sm:text-2xl font-bold tracking-wide text-[#059669] dark:text-[#34D399] font-mono">
                {trackingResult.trackingId}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t('currentStatusLabel')}: <strong>{trackingResult.status}</strong> •{' '}
                {t('submittedAtLabel')}:{' '}
                {new Date(trackingResult.timestamp || Date.now()).toLocaleString('en-IN')}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyTrackingId}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#1E293B] bg-slate-50 dark:bg-[#0B1120] hover:border-[#059669] px-3.5 py-2 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] transition-colors"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('copyTrackingIdBtn')}</span>
              </button>

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] hover:bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white transition-colors"
              >
                <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('shareWhatsappBtn')}</span>
              </a>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => onTrackId(trackingResult.trackingId)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-[#111827] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#059669] dark:text-[#34D399] hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              <span>{t('trackLiveStatusBtn')}</span>
            </button>

            <button
              type="button"
              onClick={onNext}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] hover:bg-blue-800 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-sm transition-colors"
            >
              <span>{t('nextVerifyAwsBtn')}</span>
              <ForwardIcon className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      <article
        id="fir-print-area"
        className="w-full mx-auto max-w-4xl rounded-2xl border border-slate-300/90 dark:border-[#1E293B] bg-white dark:bg-[#111827] p-3.5 sm:p-8 lg:p-10 shadow-md transition-colors duration-300 overflow-x-auto"
      >
        {isEditing ? (
          <>
            <div className="no-print print:hidden space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 px-3.5 py-2.5 text-xs text-[#1D4ED8] dark:text-blue-300">
                <span>{t('firEditNotice')}</span>
                <button
                  type="button"
                  onClick={handleResetDraft}
                  className="inline-flex items-center gap-1 font-bold hover:underline"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('firResetEditBtn')}</span>
                </button>
              </div>

              <textarea
                rows={22}
                maxLength={12000}
                value={formData.finalFirText}
                onChange={(e) => {
                  if (submitError) setSubmitError('');
                  onUpdateForm({
                    finalFirText: e.target.value,
                    hasEditedFirText: true,
                  });
                }}
                className="w-full rounded-xl border border-slate-300 dark:border-[#1E293B] bg-slate-50 dark:bg-[#0B1120] p-4 text-sm leading-relaxed text-[#0F172A] dark:text-[#F1F5F9] font-sans focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
              />
            </div>

            <div className="hidden print:block whitespace-pre-wrap font-serif text-[11pt] leading-[1.6] text-[#111827]">
              {formData.finalFirText}
            </div>
          </>
        ) : formData.hasEditedFirText ? (
          <div className="space-y-4">
            <div className="no-print flex items-center justify-between border-b border-slate-200 dark:border-[#1E293B] pb-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#059669] dark:text-[#34D399]">
                <Check className="h-4 w-4" aria-hidden="true" />
                {t('firPaperBadge')}
              </span>
              <button
                type="button"
                onClick={handleResetDraft}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-[#1D4ED8]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('firResetEditBtn')}</span>
              </button>
            </div>
            <pre className="whitespace-pre-wrap font-sans print:font-serif text-sm print:text-[11pt] leading-relaxed print:leading-[1.6] text-[#0F172A] dark:text-[#F1F5F9]">
              {formData.finalFirText}
            </pre>
          </div>
        ) : (
          <div className="space-y-5 sm:space-y-6 text-sm print:text-[11pt] leading-relaxed print:leading-[1.6] print:font-serif text-[#0F172A] dark:text-[#F1F5F9]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-slate-800 dark:border-slate-600 pb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8] dark:text-blue-400">
                {t('firPaperBadge')}
              </span>
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {t('firDatePrefix')} {formattedDate}
              </span>
            </div>

            <div className="space-y-0.5 print-avoid-break">
              <p className="font-semibold">{t('firToLine')}</p>
              <p className="font-bold">{t('firShoLine')}</p>
              <p>
                <span className="font-semibold">{t('firPoliceStationPrefix')}</span>{' '}
                {formData.policeStation?.trim() || t('firPoliceStationFallback')}
              </p>
              <p>
                <span className="font-semibold">{t('firDistrictPrefix')}</span>{' '}
                {formData.districtState?.trim() || t('firDistrictFallback')}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-[#1E293B] bg-slate-50/80 dark:bg-[#0B1120] p-3.5 print-avoid-break">
              <p className="font-bold">
                <span className="underline underline-offset-4 me-1.5">
                  {t('firSubjectPrefix')}
                </span>
                {subjectLine}
              </p>
            </div>

            <div className="space-y-3">
              <p className="font-semibold">{t('firSalutation')}</p>
              <p>
                {t('firComplainantIntro', {
                  name: formData.reporterName?.trim() || t('firComplainantFallback'),
                  guardian: formData.guardianName?.trim() || t('firGuardianFallback'),
                  address: formData.reporterAddress?.trim() || t('firAddressFallback'),
                  phone: formData.reporterPhone?.trim() || t('firPhoneFallback'),
                })}
              </p>
            </div>

            <div className="space-y-3 print-avoid-break">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-[#1E293B] pb-1">
                {t('firFactsHeading')}
              </h2>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-slate-200 dark:border-[#1E293B] p-3.5 bg-slate-50/50 dark:bg-[#0B1120]/60 text-xs sm:text-sm">
                <div>
                  <dt className="font-semibold text-slate-500 dark:text-slate-400 text-xs">
                    {t('firFactDateTime')}
                  </dt>
                  <dd className="font-medium mt-0.5">
                    {resolvedFields.dateTimeDisplay ||
                      `${formattedDate} (${t('firFilingDateSuffix')})`}
                  </dd>
                </div>

                <div>
                  <dt className="font-semibold text-slate-500 dark:text-slate-400 text-xs">
                    {t('firFactPlace')}
                  </dt>
                  <dd className="font-medium mt-0.5">
                    {translatedPlace || resolvedFields.placeOfOccurrence || t('firDistrictFallback')}
                  </dd>
                </div>

                <div>
                  <dt className="font-semibold text-slate-500 dark:text-slate-400 text-xs">
                    {t('firFactCategory')}
                  </dt>
                  <dd className="font-medium mt-0.5">{t(categoryMeta.titleKey)}</dd>
                </div>

                <div>
                  <dt className="font-semibold text-slate-500 dark:text-slate-400 text-xs">
                    {t('firFactAccused')}
                  </dt>
                  <dd className="font-medium mt-0.5">
                    {translatedAccused || resolvedFields.accusedDetails || t('firAccusedUnknown')}
                  </dd>
                </div>

                <div className="sm:col-span-2">
                  <dt className="font-semibold text-slate-500 dark:text-slate-400 text-xs">
                    {t('firFactEvidence')}
                  </dt>
                  <dd className="font-medium mt-0.5">{evidenceSummaryText}</dd>
                </div>
              </dl>
            </div>

            <div className="space-y-2 print-avoid-break">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-[#1E293B] pb-1">
                {t('firNarrativeSectionTitle')}
              </h2>
              <p className="whitespace-pre-wrap leading-relaxed text-[#0F172A] dark:text-[#F1F5F9]">
                {translatedNarrative || t('narrativePlaceholder')}
              </p>
            </div>

            {selectedSections.length > 0 ? (
              <div className="space-y-2 print-avoid-break">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-[#1E293B] pb-1">
                  {t('firTableTitle')}
                </h2>
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-[#1E293B]">
                  <table className="w-full text-start text-xs sm:text-sm border-collapse">
                    <thead className="bg-slate-100 dark:bg-[#0B1120] text-slate-700 dark:text-slate-300">
                      <tr>
                        <th className="px-3 py-2 text-start font-bold">
                          {t('firTableColBns')}
                        </th>
                        <th className="px-3 py-2 text-start font-bold">
                          {t('firTableColIpc')}
                        </th>
                        <th className="px-3 py-2 text-start font-bold">
                          {t('firTableColLaw')}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedSections.map((sec) => (
                        <TranslatedBnsRow key={sec.id} section={sec} t={t} />
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="space-y-2 print-avoid-break">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-[#1E293B] pb-1">
                  {t('firTableTitle')}
                </h2>
                <p className="rounded-xl border border-slate-200 dark:border-[#1E293B] bg-slate-50/70 dark:bg-[#0B1120] px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-[#1D4ED8] dark:text-blue-400">
                  {translatedPendingClassification || PENDING_CLASSIFICATION_LABEL}
                </p>
              </div>
            )}

            <div className="space-y-1.5 print-avoid-break">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-[#1E293B] pb-1">
                {t('firPrayerHeading')}
              </h2>
              <p className="leading-relaxed">{t('firPrayerBody')}</p>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-[#1E293B] flex flex-wrap items-end justify-between gap-6 print-avoid-break">
              <div className="space-y-1">
                <p>{t('firThankingYou')}</p>
                <p className="font-semibold">{t('firYoursFaithfully')}</p>
              </div>

              <div className="text-end space-y-1 min-w-[200px]">
                <div className="h-8 border-b border-dashed border-slate-400 dark:border-slate-600" />
                <p className="font-bold">
                  {formData.reporterName?.trim() || t('firComplainantFallback')}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {t('firSignatureLabel')}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {formData.reporterPhone?.trim() || t('firPhoneFallback')}
                </p>
              </div>
            </div>
          </div>
        )}
      </article>

      <div className="no-print flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3 pt-1">
        <button
          type="button"
          onClick={onBack}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#111827] px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
        >
          <BackIcon className="h-4 w-4" aria-hidden="true" />
          <span>{t('backBtn')}</span>
        </button>

        <button
          type="button"
          onClick={onNext}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] hover:bg-blue-800 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors"
        >
          <span>{t('nextVerifyAwsBtn')}</span>
          <ForwardIcon className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
