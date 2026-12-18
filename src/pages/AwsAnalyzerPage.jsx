import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Copy,
  ExternalLink,
  FileCheck2,
  Loader2,
  PhoneCall,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import {
  INCIDENT_CATEGORIES,
  PENDING_CLASSIFICATION_LABEL,
  getRequiredDocumentsForCategory,
} from '../data/bnsDatabase';
import { useDynamicText, useLanguage } from '../i18n/LanguageContext';
import { useToast } from '../components/Toast';
import { verifyComplaintSummary } from '../services/api';
import { resolveFirDraftFields } from '../utils/firDraftFields';

const SESSION_VERIFIER_STORAGE_KEY = 'nyaya_session_verifier_v1';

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

const HELPLINES = [
  { id: '112', titleKey: 'helpline112Title', numKey: 'helpline112Num', tel: '112', Icon: PhoneCall },
  { id: '1930', titleKey: 'helpline1930Title', numKey: 'helpline1930Num', tel: '1930', Icon: Smartphone },
  { id: '1091', titleKey: 'helpline1091Title', numKey: 'helpline1091Num', tel: '1091', Icon: ShieldCheck },
];

const SEVERITY_BADGE_MAP = {
  High: 'bg-rose-100/80 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300',
  Medium: 'bg-amber-100/80 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  Low: 'bg-emerald-100/80 text-[#059669] dark:bg-emerald-950/60 dark:text-[#34D399]',
  Invalid: 'bg-rose-100/80 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300',
};

function buildVerificationSignature(formData, lang) {
  const sections = (formData?.selectedSections || [])
    .map((s) => String(s?.bnsSection || s?.bns || s?.id || '').trim())
    .filter(Boolean)
    .sort();
  const evidence = (formData?.evidenceFiles || [])
    .map((f) => String(f?.name || f || '').trim())
    .filter(Boolean);

  return JSON.stringify({
    lang: lang || 'en',
    category: formData?.category || '',
    narrative: formData?.narrative || '',
    formalStatement: formData?.formalStatement || '',
    refinedNarrative: formData?.refinedNarrative || '',
    incidentDate: formData?.incidentDate || '',
    incidentTime: formData?.incidentTime || '',
    location: formData?.location || '',
    policeStation: formData?.policeStation || '',
    accusedDetails: formData?.accusedDetails || '',
    evidence,
    sections,
  });
}

function readSessionVerification(signature) {
  if (typeof window === 'undefined' || !signature) return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_VERIFIER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.signature === signature && parsed?.result) {
      return parsed.result;
    }
    return null;
  } catch {
    return null;
  }
}

function writeSessionVerification(signature, result) {
  if (typeof window === 'undefined' || !signature || !result) return;
  try {
    window.sessionStorage.setItem(
      SESSION_VERIFIER_STORAGE_KEY,
      JSON.stringify({ signature, result })
    );
  } catch {
    return;
  }
}

function normalizeVerifiedSection(sec) {
  const code = String(sec?.bnsSection || sec?.bns || '').trim();
  if (!code) return null;
  const slug = code.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return {
    ...sec,
    id: sec.id || `bns-verified-${slug}`,
    bnsSection: code,
    title: sec.title || `Section ${code} BNS, 2023`,
    ipcEquivalent: sec.ipcEquivalent || sec.ipc || 'BNS 2023',
    cognizable: Boolean(sec.cognizable),
    legalSummary: sec.legalSummary || sec.applicability || '',
  };
}

function DynamicTextSpan({ text }) {
  const translated = useDynamicText(text || '');
  return <>{translated || text}</>;
}

function VerifiedSectionItem({ section, t }) {
  const title = useDynamicText(section.title || '');
  const ipc = useDynamicText(section.ipcEquivalent || section.ipc || '');
  const summary = useDynamicText(section.legalSummary || section.applicability || '');

  return (
    <div className="rounded-lg bg-slate-50/70 dark:bg-[#0B1120]/50 px-3 py-2 space-y-0.5">
      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 min-w-0">
        <span className="inline-flex items-center rounded bg-blue-50 dark:bg-blue-950/60 px-1.5 py-0.5 text-[11px] font-bold text-[#1D4ED8] dark:text-blue-300 shrink-0">
          {t('bnsSecFullPrefix')} {section.bnsSection || section.bns}
        </span>
        <span className="text-slate-400 dark:text-slate-500 text-xs" aria-hidden="true">
          —
        </span>
        <span className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9] leading-snug">
          {title || section.title}
        </span>
        <span
          title={section.cognizable ? t('bnsDirectFirLabel') : t('bnsNonCognizableShort')}
          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold shrink-0 ${
            section.cognizable
              ? 'bg-emerald-50 text-[#059669] dark:bg-emerald-950/60 dark:text-[#34D399]'
              : 'bg-slate-200/70 text-slate-700 dark:bg-neutral-800 dark:text-slate-300'
          }`}
        >
          {section.cognizable ? t('bnsDirectFirShort') : t('bnsNonCognizableShort')}
        </span>
      </div>

      {(ipc || summary) && (
        <p className="text-xs text-slate-600 dark:text-slate-400 leading-snug">
          {ipc ? (
            <span className="font-medium text-slate-700 dark:text-slate-300">
              {t('bnsIpcLegacyLabel')}: {ipc}
            </span>
          ) : null}
          {ipc && summary ? ' • ' : ''}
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

  const verificationSignature = useMemo(
    () => buildVerificationSignature(formData, lang),
    [formData, lang]
  );

  const [translatedSectionTitles, setTranslatedSectionTitles] = useState({});
  const [isCopying, setIsCopying] = useState(false);
  const [verificationResult, setVerificationResult] = useState(() =>
    readSessionVerification(verificationSignature)
  );
  const [isVerifying, setIsVerifying] = useState(
    () => !readSessionVerification(verificationSignature)
  );
  const [showWhyNote, setShowWhyNote] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const latestVerifyInputsRef = useRef({
    formData,
    awsSummaryText: '',
    lang,
    verificationSignature,
  });
  const verifyRequestIdRef = useRef(0);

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
  const legalValidityStatusText = useDynamicText(verificationResult?.legal_validity?.status || '');
  const legalValiditySummaryText = useDynamicText(verificationResult?.legal_validity?.summary || '');
  const severityRationaleText = useDynamicText(verificationResult?.severity?.rationale || '');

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

  latestVerifyInputsRef.current = {
    formData,
    awsSummaryText,
    lang,
    verificationSignature,
  };

  const runInAppVerification = useCallback(async ({ force = false } = {}) => {
    const {
      formData: latestForm,
      awsSummaryText: latestSummary,
      lang: latestLang,
      verificationSignature: sig,
    } = latestVerifyInputsRef.current;

    if (!force) {
      const cached = readSessionVerification(sig);
      if (cached) {
        setVerificationResult(cached);
        setIsVerifying(false);
        return;
      }
    }

    const reqId = ++verifyRequestIdRef.current;
    setIsVerifying(true);
    try {
      const result = await verifyComplaintSummary({
        formData: latestForm,
        summaryText: latestSummary,
        selectedSections: latestForm.selectedSections || [],
        lang: latestLang,
      });
      if (reqId !== verifyRequestIdRef.current) return;
      setVerificationResult(result);
      writeSessionVerification(sig, result);
    } finally {
      if (reqId === verifyRequestIdRef.current) {
        setIsVerifying(false);
      }
    }
  }, []);

  useEffect(() => {
    runInAppVerification({ force: false });
  }, [verificationSignature, runInAppVerification]);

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

  const normalizedVerifiedSections = useMemo(
    () =>
      (verificationResult?.verified_sections || [])
        .map(normalizeVerifiedSection)
        .filter(Boolean),
    [verificationResult?.verified_sections]
  );

  const areVerifiedApplied = useMemo(() => {
    if (normalizedVerifiedSections.length === 0) return false;
    const selectedCodes = new Set(
      (formData.selectedSections || []).map((s) =>
        String(s?.bnsSection || s?.bns || '').trim().toLowerCase()
      )
    );
    return normalizedVerifiedSections.every((s) =>
      selectedCodes.has(s.bnsSection.toLowerCase())
    );
  }, [normalizedVerifiedSections, formData.selectedSections]);

  const handleApplyVerifiedSections = () => {
    if (normalizedVerifiedSections.length === 0) return;

    const current = Array.isArray(formData.selectedSections) ? formData.selectedSections : [];
    const existingCustoms = Array.isArray(formData.customSectionObjects)
      ? formData.customSectionObjects
      : [];
    const map = new Map();
    current.forEach((s) => map.set(String(s.bnsSection || s.bns || '').toLowerCase(), s));
    normalizedVerifiedSections.forEach((s) => map.set(s.bnsSection.toLowerCase(), s));

    const customMap = new Map();
    existingCustoms.forEach((s) =>
      customMap.set(String(s.bnsSection || s.bns || '').toLowerCase(), s)
    );
    normalizedVerifiedSections.forEach((s) => customMap.set(s.bnsSection.toLowerCase(), s));

    const nextSelected = Array.from(map.values());
    const verifiedIds = new Set(normalizedVerifiedSections.map((s) => s.id));
    const nextRemoved = (formData.removedSectionIds || []).filter((id) => !verifiedIds.has(id));

    const nextSignature = buildVerificationSignature(
      { ...formData, selectedSections: nextSelected },
      lang
    );
    if (verificationResult) {
      writeSessionVerification(nextSignature, verificationResult);
    }

    if (onUpdateForm) {
      onUpdateForm({
        selectedSections: nextSelected,
        aiAnalyzedSections: nextSelected,
        customSectionObjects: Array.from(customMap.values()),
        removedSectionIds: nextRemoved,
      });
    }

    showToast(
      t('awsApplyBnsSuccessToast', {
        sections: normalizedVerifiedSections.map((s) => s.bnsSection).join(', '),
      }),
      'success',
      3000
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
  const missingDetailsList = Array.isArray(verificationResult?.missing_details)
    ? verificationResult.missing_details
    : [];
  const checklistDocsList = Array.isArray(checklistDocs) ? checklistDocs : [];
  const totalChecklistItems = missingDetailsList.length + checklistDocsList.length;

  return (
    <div className="space-y-3">
      <section
        data-tour="aws-verify"
        className="rounded-xl sm:rounded-2xl border border-slate-200/80 dark:border-[#1E293B] bg-white dark:bg-[#111827] p-4 sm:p-5 shadow-sm space-y-3.5 transition-colors duration-300"
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 pb-3 border-b border-slate-100 dark:border-[#1E293B]">
          <div>
            <h1 className="text-base sm:text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9] leading-tight">
              {t('awsVerifierTitle')}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {t('awsVerifierShortNote')}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyForAws}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1D4ED8] hover:bg-blue-800 px-3 py-1.5 text-xs font-semibold text-white transition-colors"
            >
              {isCopying ? (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{t('awsCopySummaryBtn')}</span>
            </button>

            <a
              href={PARTYROCK_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleOpenLivePartyRock}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#EA580C] hover:bg-orange-700 dark:bg-[#FB923C] dark:text-[#0B1120] dark:hover:bg-orange-300 px-3 py-1.5 text-xs font-bold text-white transition-colors"
            >
              <span>{t('awsOpenLiveBtn')}</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="space-y-3">
          {isVerifying && !verificationResult ? (
            <div className="py-5 flex flex-col items-center justify-center gap-2 text-center">
              <Loader2 className="h-6 w-6 animate-spin text-[#1D4ED8]" aria-hidden="true" />
              <p className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300">
                {t('awsVerifierPanelLoading')}
              </p>
            </div>
          ) : verificationResult ? (
            <div className="space-y-3.5">
              {!verificationResult.is_valid_complaint && verificationResult.rejection_reason && (
                <div
                  role="alert"
                  className="rounded-lg bg-rose-50 dark:bg-rose-950/40 px-3 py-2 flex items-start gap-2 text-xs text-rose-800 dark:text-rose-200"
                >
                  <AlertTriangle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="leading-snug">
                    <DynamicTextSpan text={verificationResult.rejection_reason} />
                  </p>
                </div>
              )}

              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5">
                  <ClipboardCheck
                    className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-blue-400 shrink-0"
                    aria-hidden="true"
                  />
                  <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('awsVerifierPanelTitle')}
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 rounded-lg bg-slate-50/80 dark:bg-[#0B1120]/60 px-2.5 py-1.5 text-xs">
                  <span
                    title={legalValiditySummaryText || t('awsVerifierValidityLabel')}
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      verificationResult.legal_validity?.zero_fir_eligible
                        ? 'bg-emerald-100/75 text-[#059669] dark:bg-emerald-950/60 dark:text-[#34D399]'
                        : 'bg-amber-100/75 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                    }`}
                  >
                    <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{legalValidityStatusText}</span>
                  </span>

                  <span className="text-slate-300 dark:text-slate-600 select-none" aria-hidden="true">
                    •
                  </span>

                  <span
                    title={severityRationaleText || t('awsVerifierSeverityLabel')}
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      SEVERITY_BADGE_MAP[severityLevel] || SEVERITY_BADGE_MAP.Medium
                    }`}
                  >
                    <ShieldAlert className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{t('awsVerifierSeverityShort', { level: severityLevel })}</span>
                  </span>

                  {verificationResult?.detected_language && (
                    <>
                      <span className="text-slate-300 dark:text-slate-600 select-none" aria-hidden="true">
                        •
                      </span>
                      <span
                        title={`${t('awsVerifierDetectedLangLabel')}: ${verificationResult.detected_language}`}
                        className="text-[11px] font-medium text-slate-600 dark:text-slate-300"
                      >
                        {verificationResult.detected_language}
                      </span>
                    </>
                  )}

                  <span className="text-slate-300 dark:text-slate-600 select-none" aria-hidden="true">
                    •
                  </span>

                  <button
                    type="button"
                    disabled={isVerifying}
                    onClick={() => runInAppVerification({ force: true })}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline disabled:opacity-60 transition-colors"
                  >
                    <RefreshCw
                      className={`h-3 w-3 ${isVerifying ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>{t('awsVerifierReverifyBtn')}</span>
                  </button>

                  {(legalValiditySummaryText || severityRationaleText) && (
                    <>
                      <span className="text-slate-300 dark:text-slate-600 select-none" aria-hidden="true">
                        •
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowWhyNote((prev) => !prev)}
                        aria-expanded={showWhyNote}
                        className="inline-flex items-center gap-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
                      >
                        <span>{t('awsVerifierWhyBtn')}</span>
                        <ChevronDown
                          className={`h-3 w-3 transition-transform duration-200 ${
                            showWhyNote ? 'rotate-180' : ''
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                    </>
                  )}
                </div>

                {showWhyNote && (legalValiditySummaryText || severityRationaleText) && (
                  <div className="rounded-lg bg-slate-50/60 dark:bg-[#0B1120]/40 px-3 py-2 text-xs text-slate-600 dark:text-slate-300 space-y-1">
                    {legalValiditySummaryText && (
                      <p className="leading-snug">
                        <span className="font-semibold text-slate-700 dark:text-slate-200">
                          {t('awsVerifierValidityLabel')}:
                        </span>{' '}
                        {legalValiditySummaryText}
                      </p>
                    )}
                    {severityRationaleText && (
                      <p className="leading-snug">
                        <span className="font-semibold text-slate-700 dark:text-slate-200">
                          {t('awsVerifierSeverityLabel')}:
                        </span>{' '}
                        {severityRationaleText}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {t('awsVerifierSectionsLabel')} ({normalizedVerifiedSections.length})
                </h3>
                {normalizedVerifiedSections.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-amber-300 dark:border-amber-800/70 bg-amber-50/60 dark:bg-amber-950/30 px-3 py-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
                    <DynamicTextSpan
                      text={verificationResult.classificationLabel || PENDING_CLASSIFICATION_LABEL}
                    />
                  </p>
                ) : (
                  <>
                    <div className="space-y-1.5">
                      {normalizedVerifiedSections.map((sec, idx) => (
                        <VerifiedSectionItem
                          key={`${sec.id || sec.bnsSection || idx}`}
                          section={sec}
                          t={t}
                        />
                      ))}
                    </div>

                    {onUpdateForm && (
                      <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                        <button
                          type="button"
                          onClick={handleApplyVerifiedSections}
                          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1D4ED8] hover:bg-blue-800 px-3 py-1.5 text-xs font-semibold text-white transition-colors"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{t('awsApplyBnsBtn')}</span>
                        </button>
                        {areVerifiedApplied && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#059669] dark:text-[#34D399]">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{t('awsAppliedBnsBadge')}</span>
                          </span>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>

              <details className="group border-t border-slate-100 dark:border-[#1E293B] pt-2.5">
                <summary className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#0B1120]/50 hover:text-[#1D4ED8] dark:hover:text-blue-400 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden transition-colors">
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <ClipboardCheck
                      className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400 shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      {totalChecklistItems === 1
                        ? t('awsVerifierChecklistToggleLabelSingle')
                        : t('awsVerifierChecklistToggleLabel', { count: totalChecklistItems })}
                    </span>
                  </span>
                  <ChevronDown
                    className="h-4 w-4 text-slate-400 shrink-0 transition-transform duration-200 group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2.5 px-2">
                  <div className="space-y-1.5">
                    <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {t('awsVerifierMissingLabel')}
                    </h3>
                    {missingDetailsList.length === 0 ? (
                      <p className="text-xs font-medium text-[#059669] dark:text-[#34D399] flex items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{t('awsVerifierAllComplete')}</span>
                      </p>
                    ) : (
                      <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300 list-disc ps-4">
                        {missingDetailsList.map((item, idx) => (
                          <li key={idx} className="leading-snug">
                            <DynamicTextSpan text={item} />
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {t('docsChecklistTitle')}
                    </h3>
                    <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300 list-disc ps-4">
                      {checklistDocsList.map((doc, idx) => (
                        <li key={idx} className="leading-snug">
                          <DynamicTextSpan text={doc} />
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </details>
            </div>
          ) : null}
        </div>
      </section>

      <section className="rounded-xl border border-orange-200/70 dark:border-orange-900/40 bg-orange-50/40 dark:bg-orange-950/15 p-2.5 sm:p-3 space-y-2 transition-colors duration-300">
        <h2 className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
          {t('helplinesStripTitle')}
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {HELPLINES.map((line) => {
            const IconComponent = line.Icon;
            return (
              <a
                key={line.id}
                href={`tel:${line.tel}`}
                className="flex items-center justify-between gap-2 rounded-lg border border-orange-200/80 dark:border-orange-900/50 bg-white dark:bg-[#111827] px-2.5 py-1.5 hover:border-[#EA580C] dark:hover:border-[#FB923C] transition-colors"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-orange-100/80 dark:bg-orange-950/70 text-[#EA580C] dark:text-[#FB923C]">
                    <IconComponent className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate leading-tight">
                      {t(line.titleKey)}
                    </p>
                    <p className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9] leading-tight">
                      {t(line.numKey)}
                    </p>
                  </div>
                </div>

                <span className="rounded bg-[#EA580C] dark:bg-[#FB923C] dark:text-[#0B1120] px-2 py-0.5 text-[10px] font-bold text-white shrink-0">
                  {t('dialNowBtn')}
                </span>
              </a>
            );
          })}
        </div>
      </section>

      {isSubmitted && (
        <section className="rounded-xl border border-emerald-300/80 dark:border-[#34D399]/40 bg-emerald-50/70 dark:bg-emerald-950/30 p-3 space-y-2">
          <div className="flex flex-wrap items-start justify-between gap-2.5">
            <div className="flex items-start gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#059669] dark:bg-[#34D399] text-white dark:text-[#0B1120]">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-900/70 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#059669] dark:text-[#34D399]">
                    {t('firSubmittedBadge')}
                  </span>
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {t('currentStatusLabel')}: <strong>{trackingResult.status || 'Submitted'}</strong>
                  </span>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-200 mt-0.5">
                  {t('step4SubmittedBannerDesc')}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-white dark:bg-[#111827] px-2.5 py-1">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {t('trackingIdLabel')}:
              </span>
              <span className="font-mono text-sm font-bold text-[#059669] dark:text-[#34D399]">
                {trackingResult.trackingId}
              </span>
              <button
                type="button"
                onClick={handleCopyTrackingId}
                aria-label={t('copyTrackingIdBtn')}
                className="inline-flex items-center gap-1 rounded border border-slate-200 dark:border-[#1E293B] bg-slate-50 dark:bg-[#0B1120] hover:border-[#059669] px-1.5 py-0.5 text-[11px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] transition-colors"
              >
                <Copy className="h-3 w-3" aria-hidden="true" />
                <span>{t('copyTrackingIdBtn')}</span>
              </button>
            </div>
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
