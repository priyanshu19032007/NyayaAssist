import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BrainCircuit,
  Cloud,
  Copy,
  Database,
  ExternalLink,
  FileCheck,
  FileScan,
  Mic,
  PhoneCall,
  RotateCcw,
  Scale,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { INCIDENT_CATEGORIES } from '../data/bnsDatabase';
import { useDynamicText, useLanguage } from '../i18n/LanguageContext';
import { useToast } from '../components/Toast';
import { useScrollReveal } from '../hooks/useScrollReveal';

const PARTYROCK_URL =
  import.meta.env.VITE_PARTYROCK_URL || 'https://partyrock.aws';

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

export default function AwsAnalyzerPage({
  formData,
  onBack,
  onNewComplaint,
}) {
  const { lang, currentLanguage, t, translateDynamic } = useLanguage();
  const { showToast } = useToast();

  const { ref: rightsRef, isRevealed: rightsRevealed } = useScrollReveal();
  const { ref: archRef, isRevealed: archRevealed } = useScrollReveal();

  const [isIframeReady, setIsIframeReady] = useState(false);
  const [translatedSectionTitles, setTranslatedSectionTitles] = useState({});

  const rawNarrative = formData.refinedNarrative || formData.narrative || '';
  const translatedNarrative = useDynamicText(rawNarrative);

  const categoryMeta = useMemo(
    () => INCIDENT_CATEGORIES.find((c) => c.id === formData.category) || INCIDENT_CATEGORIES[5],
    [formData.category]
  );

  // Gracefully stop loading skeleton even if X-Frame-Options delays/blocks frame onload
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsIframeReady(true);
    }, 2200);
    return () => clearTimeout(timer);
  }, []);

  // Translate matched BNS section titles when copying AWS summary in non-English languages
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
    const sections = formData.selectedSections || [];
    const sectionLines =
      sections.length > 0
        ? sections
            .map(
              (s) =>
                `- ${t('bnsSectionPrefix')} ${s.bnsSection}: ${
                  translatedSectionTitles[s.id] || s.title
                } (${s.ipcEquivalent})`
            )
            .join('\n')
        : `- ${t('firSubjectGeneric')}`;

    return [
      t('awsSummaryPromptHeader'),
      '',
      `${t('firFactCategory')}: ${t(categoryMeta.titleKey)}`,
      `${t('firFactDateTime')}: ${
        [formData.incidentDate, formData.incidentTime].filter(Boolean).join(', ') || '-'
      }`,
      `${t('firFactPlace')}: ${formData.location || formData.districtState || '-'}`,
      `${t('firPoliceStationPrefix')} ${formData.policeStation || t('firPoliceStationFallback')}`,
      '',
      `${t('firNarrativeSectionTitle')}:`,
      translatedNarrative || t('awsSummaryNoNarrative'),
      '',
      `${t('firTableTitle')}:`,
      sectionLines,
    ].join('\n');
  }, [formData, categoryMeta.titleKey, translatedNarrative, translatedSectionTitles, t]);

  const handleCopyForAws = async () => {
    try {
      await navigator.clipboard.writeText(awsSummaryText);
      showToast(t('toastAwsSummaryCopied'), 'success', 3200);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = awsSummaryText;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      showToast(t('toastAwsSummaryCopied'), 'success', 3200);
    }
  };

  const BackIcon = currentLanguage.rtl ? ArrowRight : ArrowLeft;

  return (
    <div className="space-y-6">
      {/* Page Heading */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
          {t('step4Heading')}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          {t('step4Subheading')}
        </p>
      </div>

      {/* 1. AWS PartyRock Deep BNS Verifier */}
      <section
        data-tour="aws-verify"
        className="rounded-3xl border border-slate-200/90 dark:border-[#1E293B] bg-white dark:bg-[#111827] p-5 sm:p-7 shadow-sm space-y-5 transition-colors duration-300"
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
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {t('awsVerifierInstruction')}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 w-full lg:w-auto">
            <button
              type="button"
              onClick={handleCopyForAws}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] hover:bg-blue-800 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-sm transition-colors"
            >
              <Copy className="h-4 w-4" aria-hidden="true" />
              <span>{t('awsCopySummaryBtn')}</span>
            </button>

            <a
              href={PARTYROCK_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#EA580C] hover:bg-orange-700 dark:bg-[#FB923C] dark:text-[#0B1120] dark:hover:bg-orange-300 px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm transition-colors"
            >
              <span>{t('awsOpenLiveBtn')}</span>
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Responsive Iframe Container with Loading Skeleton & Fallback */}
        <div className="relative rounded-2xl border border-slate-200 dark:border-[#1E293B] bg-slate-50 dark:bg-[#0B1120] overflow-hidden min-h-[380px] sm:min-h-[480px]">
          {!isIframeReady && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-slate-50 dark:bg-[#0B1120] p-6 text-center">
              <div className="h-10 w-10 rounded-full border-4 border-slate-200 dark:border-slate-700 border-t-[#1D4ED8] animate-spin" />
              <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                {t('awsIframeLoading')}
              </p>
            </div>
          )}

          <iframe
            title={t('awsIframeTitle')}
            src={PARTYROCK_URL}
            onLoad={() => setIsIframeReady(true)}
            className="w-full min-h-[380px] sm:min-h-[480px] h-[420px] sm:h-[500px] border-0 bg-white"
            loading="lazy"
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200/80 dark:border-[#1E293B] px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-400">
          <span>{t('awsIframeFallbackNote')}</span>
          <a
            href={PARTYROCK_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-bold text-[#EA580C] dark:text-[#FB923C] hover:underline shrink-0"
          >
            <span>{t('awsOpenLiveBtn')}</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </section>

      {/* 2. Compact AWS Hackathon Architecture Strip */}
      <section
        ref={archRef}
        className={`reveal-item ${
          archRevealed ? 'is-revealed' : ''
        } rounded-2xl border border-slate-200/90 dark:border-[#1E293B] bg-white dark:bg-[#111827] p-5 shadow-sm transition-colors duration-300`}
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

      {/* 3. Know Your Legal Rights (BNSS, 2023) & Emergency Helplines */}
      <section
        ref={rightsRef}
        className={`reveal-item ${rightsRevealed ? 'is-revealed' : ''} space-y-4`}
      >
        <div className="px-1">
          <h2 className="text-lg sm:text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            {t('bnssRightsTitle')}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {t('bnssRightsSubtitle')}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {BNSS_RIGHTS.map((right) => {
            const IconComponent = right.Icon;
            return (
              <div
                key={right.id}
                className="rounded-2xl border border-slate-200/90 dark:border-[#1E293B] bg-white dark:bg-[#111827] p-5 shadow-sm transition-colors duration-300"
              >
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-[#059669] dark:text-[#34D399] mb-3">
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

        {/* Clickable Emergency Helpline Strip */}
        <div className="rounded-2xl border border-orange-200/90 dark:border-orange-900/50 bg-orange-50/70 dark:bg-orange-950/25 p-4 sm:p-5 space-y-3 transition-colors duration-300">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              {t('helplinesStripTitle')}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {t('helplinesStripSubtitle')}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {HELPLINES.map((line) => {
              const IconComponent = line.Icon;
              return (
                <a
                  key={line.id}
                  href={`tel:${line.tel}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-orange-200 dark:border-orange-900/60 bg-white dark:bg-[#111827] px-4 py-3 hover:border-[#EA580C] dark:hover:border-[#FB923C] hover:shadow-sm transition-all"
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

      {/* Footer Controls */}
      <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-2">
        <button
          type="button"
          onClick={onBack}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#111827] px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
        >
          <BackIcon className="h-4 w-4" aria-hidden="true" />
          <span>{t('backToFirDraftBtn')}</span>
        </button>

        <button
          type="button"
          onClick={onNewComplaint}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] hover:bg-blue-800 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>{t('startNewComplaintBtn')}</span>
        </button>
      </div>
    </div>
  );
}
