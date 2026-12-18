import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BrainCircuit,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Cloud,
  Copy,
  Database,
  ExternalLink,
  FileCheck,
  FileCheck2,
  FileScan,
  Loader2,
  Mic,
  PhoneCall,
  RefreshCw,
  RotateCcw,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import {
  INCIDENT_CATEGORIES,
  PENDING_CLASSIFICATION_LABEL,
  getRequiredDocumentsForCategory,
  parseCustomBnsInput,
} from '../data/bnsDatabase';
import { useDynamicText, useLanguage } from '../i18n/LanguageContext';
import { useToast } from '../components/Toast';
import { useScrollReveal } from '../hooks/useScrollReveal';
import { verifyComplaintSummary } from '../services/api';
import { resolveFirDraftFields } from '../utils/firDraftFields';

const DEFAULT_PARTYROCK_URL =
  'https://partyrock.aws/u/priyanshu19032007/rQdj8EA0G-tY/NyayaAssist%3A-BNS-Legal-Section-Verifier';

function sanitizeHttpsUrl(rawUrl, fallback) {
  try {
    const parsed = new URL(rawUrl || fallback);
    return parsed.protocol === 'https:' ? parsed.toString() : fallback;
  } catch {
    return fallback;
  }
}

const PARTYROCK_URL = sanitizeHttpsUrl(
  import.meta.env.VITE_PARTYROCK_URL,
  DEFAULT_PARTYROCK_URL
);

const AWS_STACK_ITEMS = [
  { id: 'partyrock', Icon: Sparkles, titleKey: 'awsArchPartyRock', descKey: 'awsArchPartyRockDesc' },
  { id: 'bedrock', Icon: BrainCircuit, titleKey: 'awsArchBedrock', descKey: 'awsArchBedrockDesc' },
  { id: 'transcribe', Icon: Mic, titleKey: 'awsArchTranscribe', descKey: 'awsArchTranscribeDesc' },
  { id: 'textract', Icon: FileScan, titleKey: 'awsArchTextract', descKey: 'awsArchTextractDesc' },
  { id: 'polly', Icon: Volume2, titleKey: 'awsArchPolly', descKey: 'awsArchPollyDesc' },
  { id: 'infra', Icon: Database, titleKey: 'awsArchInfra', descKey: 'awsArchInfraDesc' },
];

const BNSS_RIGHTS = [
  { id: 'zero-fir', Icon: Scale, titleKey: 'bnssRight1Title', descKey: 'bnssRight1Desc' },
  { id: 'free-copy', Icon: FileCheck, titleKey: 'bnssRight2Title', descKey: 'bnssRight2Desc' },
  { id: 'efir-women', Icon: ShieldCheck, titleKey: 'bnssRight3Title', descKey: 'bnssRight3Desc' },
];

const HELPLINES = [
  { id: '112', titleKey: 'helpline112Title', numKey: 'helpline112Num', tel: '112', Icon: PhoneCall },
  { id: '1930', titleKey: 'helpline1930Title', numKey: 'helpline1930Num', tel: '1930', Icon: Smartphone },
  { id: '1091', titleKey: 'helpline1091Title', numKey: 'helpline1091Num', tel: '1091', Icon: ShieldCheck },
];

const SEVERITY_BADGE_MAP = {
  High: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-900/70',
  Medium:
    'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900/70',
  Low: 'bg-emerald-100 text-[#059669] border-emerald-200 dark:bg-emerald-950/60 dark:text-[#34D399] dark:border-emerald-900/70',
  Invalid:
    'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800',
};

function DynamicTextSpan({ text }) {
  const translated = useDynamicText(text || '');
  return <>{translated || text}</>;
}

function VerifiedSectionItem({ section, t }) {
  const title = useDynamicText(section.title || '');
  const ipc = useDynamicText(section.ipcEquivalent || section.ipc || '');
  const summary = useDynamicText(section.legalSummary || section.applicability || '');

  return (
    <div className="rounded-xl border border-slate-200/90 dark:border-[#1E293B] bg-white dark:bg-[#111827] p-3.5 space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="inline-flex items-center rounded-md bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 text-xs font-bold text-[#1D4ED8] dark:text-blue-300">
            {t('bnsSecFullPrefix')} {section.bnsSection || section.bns}
          </span>
          <span className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            {title || section.title}
          </span>
        </div>

        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
            section.cognizable
              ? 'bg-emerald-50 text-[#059669] dark:bg-emerald-950/60 dark:text-[#34D399]'
              : 'bg-slate-100 text-slate-700 dark:bg-neutral-900 dark:text-slate-300'
          }`}
        >
          {section.cognizable ? t('bnsDirectFirLabel') : t('bnsNonCognizableShort')}
        </span>
      </div>

      {ipc && (
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {t('bnsIpcLegacyLabel')}: {ipc}
        </p>
      )}

      {summary && (
        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          {summary}
        </p>
      )}
    </div>
  );
}

export default function AwsAnalyzerPage({
  formData,
  onUpdateForm,
  onBack,
  onFinalize,
  onTrackId,
  onNewComplaint,
  isFinalizing = false,
}) {
  const { lang, currentLanguage, t, translateDynamic } = useLanguage();
  const { showToast } = useToast();

  const { ref: rightsRef, isRevealed: rightsRevealed } = useScrollReveal();
  const { ref: archRef, isRevealed: archRevealed } = useScrollReveal();

  const [translatedSectionTitles, setTranslatedSectionTitles] = useState({});
  const [isCopying, setIsCopying] = useState(false);
  const [isVerifying, setIsVerifying] = useState(true);
  const [verificationResult, setVerificationResult] = useState(null);
  const [submitError, setSubmitError] = useState('');
  const [manualBnsInput, setManualBnsInput] = useState('');

  const resolvedFields = useMemo(
    () =>
      resolveFirDraftFields(
        verificationResult?.extractedEntities
          ? {
              ...formData,
              extractedEntities: {
                ...(formData.extractedEntities || {}),
                ...verificationResult.extractedEntities,
              },
            }
          : formData,
        {
          districtFallback: t('firDistrictFallback'),
          accusedUnknown: t('firAccusedUnknown'),
          filingDateSuffix: t('firFilingDateSuffix'),
        }
      ),
    [formData, verificationResult?.extractedEntities, t]
  );

  const rawNarrative = resolvedFields.detailedStatement;
  const translatedNarrative = useDynamicText(rawNarrative);

  const categoryMeta = useMemo(
    () => INCIDENT_CATEGORIES.find((c) => c.id === formData.category) || INCIDENT_CATEGORIES[5],
    [formData.category]
  );

  useEffect(() => {
    let active = true;
    const sections = formData.selectedSections || [];
    if (lang === 'en' || sections.length === 0) {
      setTranslatedSectionTitles({});
      return undefined;
    }

    Promise.all(
      sections.map(async (sec) => [sec.id, await translateDynamic(sec.title, lang)])
    ).then((pairs) => {
      if (active) {
        setTranslatedSectionTitles(Object.fromEntries(pairs));
      }
    });

    return () => {
      active = false;
    };
  }, [lang, formData.selectedSections, translateDynamic]);

  const awsSummaryText = useMemo(() => {
    const sections =
      verificationResult?.verified_sections?.length > 0
        ? verificationResult.verified_sections
        : formData.selectedSections || [];
    const sectionLines =
      sections.length > 0
        ? sections
            .map(
              (s) =>
                `- ${t('bnsSectionPrefix')} ${s.bnsSection || s.bns}: ${
                  translatedSectionTitles[s.id] || s.title
                } (${s.ipcEquivalent || s.ipc || 'BNS 2023'})`
            )
            .join('\n')
        : `- ${PENDING_CLASSIFICATION_LABEL}`;

    const evidenceFiles = formData.evidenceFiles || [];
    const evidenceText =
      evidenceFiles.length > 0
        ? evidenceFiles.map((f) => f.name || String(f)).join(', ')
        : t('firNoEvidenceText');

    return [
      t('awsSummaryPromptHeader'),
      '',
      `${t('firFactCategory')}: ${t(categoryMeta.titleKey)}`,
      `${t('firFactDateTime')}: ${resolvedFields.dateTimeDisplay || '-'}`,
      `${t('firFactPlace')}: ${resolvedFields.placeOfOccurrence || '-'}`,
      `${t('firPoliceStationPrefix')} ${formData.policeStation || t('firPoliceStationFallback')}`,
      `${t('firFactAccused')}: ${resolvedFields.accusedDetails}`,
      `${t('firFactEvidence')}: ${evidenceText}`,
      '',
      `${t('firNarrativeSectionTitle')}:`,
      translatedNarrative || t('awsSummaryNoNarrative'),
      '',
      `${t('firTableTitle')}:`,
      sectionLines,
    ].join('\n');
  }, [
    formData.selectedSections,
    formData.policeStation,
    formData.evidenceFiles,
    verificationResult?.verified_sections,
    resolvedFields,
    categoryMeta.titleKey,
    translatedNarrative,
    translatedSectionTitles,
    t,
  ]);

  const runInAppVerification = useCallback(async () => {
    setIsVerifying(true);
    try {
      const result = await verifyComplaintSummary({
        formData,
        summaryText: awsSummaryText,
        selectedSections: formData.selectedSections || [],
        lang,
      });
      setVerificationResult(result);
    } finally {
      setIsVerifying(false);
    }
  }, [formData, awsSummaryText, lang]);

  useEffect(() => {
    runInAppVerification();
  }, [runInAppVerification]);

  const copyTextToClipboard = async (text) => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      void 0;
    }

    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      return true;
    } catch {
      return false;
    }
  };

  const handleCopyForAws = async () => {
    await copyTextToClipboard(awsSummaryText);
    setIsCopying(true);
    setTimeout(() => setIsCopying(false), 2200);
    showToast(t('toastAwsSummaryCopied'), 'success', 3200);
  };

  const handleOpenLivePartyRock = (e) => {
    e.preventDefault();
    copyTextToClipboard(awsSummaryText);
    setIsCopying(true);
    setTimeout(() => setIsCopying(false), 2200);
    showToast(t('awsVerifierAutoCopiedOpen'), 'success', 3400);
    window.open(PARTYROCK_URL, '_blank', 'noopener,noreferrer');
  };

  const handleDirectSubmit = async () => {
    if (!onFinalize || formData.trackingResult?.trackingId) return;
    setSubmitError('');
    try {
      await onFinalize();
    } catch (err) {
      setSubmitError(
        err?.rejectionReason || err?.message || t('toastValidationInvalidComplaint')
      );
    }
  };

  const handleApplyPartyRockSections = (e) => {
    e.preventDefault();
    const { sections: parsed, invalidTokens } = parseCustomBnsInput(manualBnsInput);
    if (parsed.length === 0) {
      showToast(t('awsApplyBnsInvalidToast'), 'warning', 3200);
      return;
    }
    if (onUpdateForm) {
      onUpdateForm((prev) => {
        const current = Array.isArray(prev.selectedSections) ? prev.selectedSections : [];
        const existingCustoms = Array.isArray(prev.customSectionObjects)
          ? prev.customSectionObjects
          : [];
        const map = new Map();
        current.forEach((s) => map.set(String(s.bnsSection || '').toLowerCase(), s));
        parsed.forEach((s) => map.set(String(s.bnsSection || '').toLowerCase(), s));
        const customMap = new Map();
        existingCustoms.forEach((s) => customMap.set(String(s.bnsSection || '').toLowerCase(), s));
        parsed.forEach((s) => customMap.set(String(s.bnsSection || '').toLowerCase(), s));
        return {
          selectedSections: Array.from(map.values()),
          aiAnalyzedSections: Array.from(map.values()),
          customSectionObjects: Array.from(customMap.values()),
        };
      });
    }
    setManualBnsInput('');
    const suffix = invalidTokens.length > 0 ? ` (Skipped invalid: ${invalidTokens.join(', ')})` : '';
    showToast(
      `${t('awsApplyBnsSuccessToast', {
        sections: parsed.map((s) => s.bnsSection).join(', '),
      })}${suffix}`,
      'success',
      3200
    );
  };

  const handleCopyTrackingId = async () => {
    const id = formData.trackingResult?.trackingId;
    if (!id) return;
    if (await copyTextToClipboard(id)) {
      showToast(t('toastCopied'), 'success', 2200);
    }
  };

  const trackingResult = formData.trackingResult;
  const isSubmitted = Boolean(trackingResult?.trackingId);
  const BackIcon = currentLanguage.rtl ? ArrowRight : ArrowLeft;
  const severityLevel = verificationResult?.severity?.level || 'Medium';
  const checklistDocs =
    verificationResult?.required_documents ||
    formData.requiredDocuments ||
    getRequiredDocumentsForCategory(formData.category);

  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <h1 className="text-lg sm:text-2xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
          {t('step4Heading')}
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
          {t('step4Subheading')}
        </p>
      </div>

      <section
        data-tour="aws-verify"
        className="rounded-2xl sm:rounded-3xl border border-slate-200/90 dark:border-[#1E293B] bg-white dark:bg-[#111827] p-4 sm:p-7 shadow-sm space-y-4 sm:space-y-5 transition-colors duration-300"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 dark:bg-orange-950/60 border border-orange-200 dark:border-orange-900/50 px-3 py-1 text-xs font-bold text-[#EA580C] dark:text-[#FB923C]">
              <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('awsPoweredBadge')}</span>
            </span>
            <h2 className="text-lg sm:text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              {t('awsVerifierTitle')}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              {t('awsVerifierInstruction')}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 w-full lg:w-auto">
            <button
              type="button"
              onClick={handleCopyForAws}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] hover:bg-blue-800 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-sm transition-colors"
            >
              {isCopying ? (
                <Check className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{t('awsCopySummaryBtn')}</span>
            </button>

            <a
              href={PARTYROCK_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleOpenLivePartyRock}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#EA580C] hover:bg-orange-700 dark:bg-[#FB923C] dark:text-[#0B1120] dark:hover:bg-orange-300 px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm transition-colors"
            >
              <span>{t('awsOpenLiveBtn')}</span>
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-[#1E293B] bg-slate-50/80 dark:bg-[#0B1120] p-3.5 sm:p-5 space-y-4 sm:space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 dark:border-[#1E293B] pb-3">
            <div className="flex items-center gap-2 min-w-0">
              <ClipboardCheck
                className="h-4 w-4 text-[#1D4ED8] dark:text-blue-400 shrink-0"
                aria-hidden="true"
              />
              <h3 className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {t('awsVerifierPanelTitle')}
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {verificationResult?.detected_language && (
                <span className="inline-flex items-center rounded-full border border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#111827] px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  {t('awsVerifierDetectedLangLabel')}: {verificationResult.detected_language}
                </span>
              )}
              <button
                type="button"
                disabled={isVerifying}
                onClick={runInAppVerification}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:border-[#1D4ED8] px-3 py-1.5 text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 disabled:opacity-60 transition-colors"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isVerifying ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{t('awsVerifierReverifyBtn')}</span>
              </button>
            </div>
          </div>

          {isVerifying && !verificationResult ? (
            <div className="py-10 flex flex-col items-center justify-center gap-3 text-center">
              <Loader2 className="h-8 w-8 animate-spin text-[#1D4ED8]" aria-hidden="true" />
              <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                {t('awsVerifierPanelLoading')}
              </p>
            </div>
          ) : verificationResult ? (
            <div className="space-y-4">
              {!verificationResult.is_valid_complaint && verificationResult.rejection_reason && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-3.5 flex items-start gap-2.5 text-xs sm:text-sm text-rose-800 dark:text-rose-200"
                >
                  <AlertTriangle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="leading-relaxed">
                    <DynamicTextSpan text={verificationResult.rejection_reason} />
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className="rounded-xl border border-slate-200/90 dark:border-[#1E293B] bg-white dark:bg-[#111827] p-3.5 sm:p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {t('awsVerifierValidityLabel')}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        verificationResult.legal_validity?.zero_fir_eligible
                          ? 'bg-emerald-50 text-[#059669] dark:bg-emerald-950/60 dark:text-[#34D399]'
                          : 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                      }`}
                    >
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      <span>
                        <DynamicTextSpan
                          text={verificationResult.legal_validity?.status || ''}
                        />
                      </span>
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    <DynamicTextSpan text={verificationResult.legal_validity?.summary || ''} />
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200/90 dark:border-[#1E293B] bg-white dark:bg-[#111827] p-3.5 sm:p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {t('awsVerifierSeverityLabel')}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                        SEVERITY_BADGE_MAP[severityLevel] || SEVERITY_BADGE_MAP.Medium
                      }`}
                    >
                      <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                      <span>{severityLevel}</span>
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    <DynamicTextSpan text={verificationResult.severity?.rationale || ''} />
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {t('awsVerifierSectionsLabel')} (
                  {(verificationResult.verified_sections || []).length})
                </h4>
                {(verificationResult.verified_sections || []).length === 0 ? (
                  <p className="rounded-xl border border-dashed border-amber-300 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 p-3 text-xs sm:text-sm font-semibold text-amber-800 dark:text-amber-300">
                    <DynamicTextSpan
                      text={verificationResult.classificationLabel || PENDING_CLASSIFICATION_LABEL}
                    />
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {(verificationResult.verified_sections || []).map((sec, idx) => (
                      <VerifiedSectionItem
                        key={`${sec.id || sec.bnsSection || idx}`}
                        section={sec}
                        t={t}
                      />
                    ))}
                  </div>
                )}

                {onUpdateForm && (
                  <form
                    onSubmit={handleApplyPartyRockSections}
                    className="rounded-xl border border-blue-200/80 dark:border-[#1E293B] bg-white dark:bg-[#111827] p-3 flex flex-col sm:flex-row sm:items-center gap-2"
                  >
                    <input
                      type="text"
                      maxLength={80}
                      value={manualBnsInput}
                      onChange={(e) => setManualBnsInput(e.target.value)}
                      placeholder={t('awsApplyBnsPlaceholder')}
                      aria-label={t('awsApplyBnsBtn')}
                      className="flex-1 min-w-0 rounded-lg border border-slate-200 dark:border-[#1E293B] bg-slate-50 dark:bg-[#0B1120] px-3 py-1.5 text-xs sm:text-sm text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                    />
                    <button
                      type="submit"
                      className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1D4ED8] hover:bg-blue-800 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t('awsApplyBnsBtn')}</span>
                    </button>
                  </form>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className="rounded-xl border border-slate-200/90 dark:border-[#1E293B] bg-white dark:bg-[#111827] p-3.5 sm:p-4 space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('awsVerifierMissingLabel')}
                  </h4>
                  {(verificationResult.missing_details || []).length === 0 ? (
                    <p className="text-xs sm:text-sm font-medium text-[#059669] dark:text-[#34D399] flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{t('awsVerifierAllComplete')}</span>
                    </p>
                  ) : (
                    <ul className="space-y-1.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300 list-disc ps-5">
                      {verificationResult.missing_details.map((item, idx) => (
                        <li key={idx} className="leading-relaxed">
                          <DynamicTextSpan text={item} />
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200/90 dark:border-[#1E293B] bg-white dark:bg-[#111827] p-3.5 sm:p-4 space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('docsChecklistTitle')}
                  </h4>
                  <ul className="space-y-1.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300 list-disc ps-5">
                    {checklistDocs.map((doc, idx) => (
                      <li key={idx} className="leading-relaxed">
                        <DynamicTextSpan text={doc} />
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </section>

      <section
        ref={archRef}
        className={`reveal-item ${
          archRevealed ? 'is-revealed' : ''
        } rounded-2xl border border-slate-200/90 dark:border-[#1E293B] bg-white dark:bg-[#111827] p-4 sm:p-5 shadow-sm transition-colors duration-300`}
      >
        <div className="mb-3.5">
          <h2 className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            {t('awsArchHeading')}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t('awsArchSubheading')}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {AWS_STACK_ITEMS.map((item) => {
            const IconComponent = item.Icon;
            return (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200/80 dark:border-[#1E293B] bg-slate-50/70 dark:bg-[#0B1120] p-3 text-start"
              >
                <IconComponent
                  className="h-4 w-4 text-[#EA580C] dark:text-[#FB923C] mb-1.5"
                  aria-hidden="true"
                />
                <p className="text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  {t(item.titleKey)}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                  {t(item.descKey)}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <section
        ref={rightsRef}
        className={`reveal-item ${rightsRevealed ? 'is-revealed' : ''} space-y-3.5 sm:space-y-4`}
      >
        <div className="px-1">
          <h2 className="text-lg sm:text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            {t('bnssRightsTitle')}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            {t('bnssRightsSubtitle')}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
          {BNSS_RIGHTS.map((right) => {
            const IconComponent = right.Icon;
            return (
              <div
                key={right.id}
                className="rounded-2xl border border-slate-200/90 dark:border-[#1E293B] bg-white dark:bg-[#111827] p-4 sm:p-5 shadow-sm transition-colors duration-300"
              >
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-[#059669] dark:text-[#34D399] mb-2.5 sm:mb-3">
                  <IconComponent className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="text-base font-bold text-[#0F172A] dark:text-[#F1F5F9] mb-1.5">
                  {t(right.titleKey)}
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {t(right.descKey)}
                </p>
              </div>
            );
          })}
        </div>

        <div className="rounded-2xl border border-orange-200/90 dark:border-orange-900/50 bg-orange-50/70 dark:bg-orange-950/25 p-3.5 sm:p-5 space-y-3 transition-colors duration-300">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              {t('helplinesStripTitle')}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {t('helplinesStripSubtitle')}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
            {HELPLINES.map((line) => {
              const IconComponent = line.Icon;
              return (
                <a
                  key={line.id}
                  href={`tel:${line.tel}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-orange-200 dark:border-orange-900/60 bg-white dark:bg-[#111827] px-3.5 sm:px-4 py-2.5 sm:py-3 hover:border-[#EA580C] dark:hover:border-[#FB923C] hover:shadow-sm transition-all"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-100 dark:bg-orange-950/70 text-[#EA580C] dark:text-[#FB923C]">
                      <IconComponent className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 truncate">
                        {t(line.titleKey)}
                      </p>
                      <p className="text-lg font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                        {t(line.numKey)}
                      </p>
                    </div>
                  </div>

                  <span className="rounded-lg bg-[#EA580C] dark:bg-[#FB923C] dark:text-[#0B1120] px-2.5 py-1 text-[11px] font-bold text-white shrink-0">
                    {t('dialNowBtn')}
                  </span>
                </a>
              );
            })}
          </div>
        </div>
      </section>

      {isSubmitted ? (
        <section className="rounded-2xl border border-emerald-300/80 dark:border-[#34D399]/40 bg-emerald-50/80 dark:bg-emerald-950/30 p-4 sm:p-5 shadow-sm space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#059669] dark:bg-[#34D399] text-white dark:text-[#0B1120]">
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-900/70 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#059669] dark:text-[#34D399]">
                    {t('firSubmittedBadge')}
                  </span>
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {t('currentStatusLabel')}: <strong>{trackingResult.status || 'Submitted'}</strong>
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 mt-1">
                  {t('step4SubmittedBannerDesc')}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-white dark:bg-[#111827] px-3.5 py-2">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {t('trackingIdLabel')}:
              </span>
              <span className="font-mono text-sm sm:text-base font-bold text-[#059669] dark:text-[#34D399]">
                {trackingResult.trackingId}
              </span>
              <button
                type="button"
                onClick={handleCopyTrackingId}
                aria-label={t('copyTrackingIdBtn')}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-[#1E293B] bg-slate-50 dark:bg-[#0B1120] hover:border-[#059669] px-2 py-1 text-[11px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] transition-colors"
              >
                <Copy className="h-3 w-3" aria-hidden="true" />
                <span>{t('copyTrackingIdBtn')}</span>
              </button>
            </div>
          </div>
        </section>
      ) : (
        <section className="rounded-2xl border border-slate-200/90 dark:border-[#1E293B] bg-white dark:bg-[#111827] p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              {t('step4SubmitReadyTitle')}
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
              {t('step4SubmitReadyDesc')}
            </p>
          </div>
        </section>
      )}

      {submitError && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-300 dark:border-rose-800/80 bg-rose-50 dark:bg-rose-950/40 p-3.5 sm:p-4 flex items-start justify-between gap-3 text-xs sm:text-sm text-rose-800 dark:text-rose-200"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <AlertTriangle className="h-5 w-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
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

      <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3 pt-1 sm:pt-2">
        <button
          type="button"
          onClick={onBack}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#111827] px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
        >
          <BackIcon className="h-4 w-4" aria-hidden="true" />
          <span>{t('backToFirDraftBtn')}</span>
        </button>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
          <button
            type="button"
            onClick={onNewComplaint}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:border-[#1D4ED8] px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 transition-colors"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>{t('startNewComplaintBtn')}</span>
          </button>

          {isSubmitted ? (
            <button
              type="button"
              onClick={() => onTrackId?.(trackingResult.trackingId)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#059669] hover:bg-emerald-700 dark:bg-[#34D399] dark:text-[#0B1120] dark:hover:bg-emerald-300 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-colors"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              <span>{t('trackLiveStatusBtn')}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={isFinalizing}
              onClick={handleDirectSubmit}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#059669] hover:bg-emerald-700 dark:bg-[#34D399] dark:text-[#0B1120] dark:hover:bg-emerald-300 disabled:opacity-60 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-colors"
            >
              {isFinalizing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>{t('submittingFirBtn')}</span>
                </>
              ) : (
                <>
                  <FileCheck2 className="h-4 w-4" aria-hidden="true" />
                  <span>{t('submitFirBtn')}</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
