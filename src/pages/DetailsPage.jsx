import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileText,
  Loader2,
  MapPin,
  Mic,
  Plus,
  Scale,
  Search,
  Sparkles,
  Square,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  BNS_SECTIONS,
  INCIDENT_CATEGORIES,
  PENDING_CLASSIFICATION_LABEL,
  detectBnsSections,
  getRequiredDocumentsForCategory,
} from '../data/bnsDatabase';
import { useDynamicText, useLanguage } from '../i18n/LanguageContext';
import { useToast } from '../components/Toast';
import { useScrollReveal } from '../hooks/useScrollReveal';
import {
  detectComplaintLanguage,
  validateDetailsForm,
  validateMeaningfulAddress,
} from '../utils/complaintValidation';
import {
  formatDistrictState,
  formatIncidentLocation,
  formatMediumAccuracyFallback,
  formatPostalOfficeAddress,
  formatResidentialAddress,
  getBestDeviceLocation,
  lookupIndianPincode,
  reverseGeocodeStructured,
} from '../utils/locationUtils';

const MAX_EVIDENCE_FILES = 5;
const MAX_EVIDENCE_BYTES = 10 * 1024 * 1024;
const ALLOWED_EVIDENCE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
]);
const ALLOWED_EVIDENCE_EXT_RE = /\.(jpe?g|png|webp|pdf)$/i;

function isSafeEvidenceFile(file) {
  if (!file || file.size <= 0 || file.size > MAX_EVIDENCE_BYTES) return false;
  const typeOk = !file.type || ALLOWED_EVIDENCE_TYPES.has(file.type.toLowerCase());
  const extOk = ALLOWED_EVIDENCE_EXT_RE.test(file.name || '');
  return typeOk && extOk;
}

function formatBytes(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatTimer(seconds) {
  const mins = String(Math.floor(seconds / 60)).padStart(2, '0');
  const secs = String(seconds % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

function ChecklistLine({ text }) {
  const translated = useDynamicText(text);
  return (
    <li className="flex items-start gap-1.5 text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 leading-snug">
      <CheckCircle2 className="h-3.5 w-3.5 text-[#059669] dark:text-[#34D399] shrink-0 mt-0.5" aria-hidden="true" />
      <span>{translated || text}</span>
    </li>
  );
}

function BnsLawCard({ section, onRemove, t }) {
  const translatedTitle = useDynamicText(section.title);
  const translatedIpc = useDynamicText(section.ipcEquivalent);
  const translatedSummary = useDynamicText(section.legalSummary);

  const ipcLabel =
    section.ipcEquivalent === 'New in BNS'
      ? translatedIpc
      : `${t('bnsOldLabel')} ${translatedIpc}`;

  return (
    <div className="min-w-0 rounded-2xl border border-slate-200/90 dark:border-[#1E293B] bg-slate-50/70 dark:bg-[#0B1120] p-3 sm:p-3.5 transition-colors">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-1.5">
            <span className="inline-block shrink-0 rounded-md bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 text-[11px] font-bold text-[#1D4ED8] dark:text-blue-300">
              {t('bnsSecFullPrefix')} {section.bnsSection}
            </span>
            <h4 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9] break-words leading-snug">
              {translatedTitle}
            </h4>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onRemove(section.id)}
          aria-label={`${t('uploadRemoveBtn')} ${section.bnsSection}`}
          className="shrink-0 -mt-0.5 -me-0.5 p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
        <span>{ipcLabel}</span>
        <span aria-hidden="true" className="text-slate-400 dark:text-slate-600">
          •
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
          <span
            aria-hidden="true"
            className={`h-2 w-2 rounded-full shrink-0 ${
              section.cognizable
                ? 'bg-[#059669] dark:bg-[#34D399]'
                : 'bg-slate-400 dark:bg-slate-500'
            }`}
          />
          <span>
            {section.cognizable
              ? t('bnsDirectFirLabel')
              : t('bnsNonCognizableShort')}
          </span>
        </span>
      </div>

      <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
        {translatedSummary}
      </p>
    </div>
  );
}

function CustomBnsOption({ section, onSelect, t }) {
  const translatedTitle = useDynamicText(section.title);
  return (
    <button
      type="button"
      onClick={() => onSelect(section)}
      className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-start text-xs hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
    >
      <div className="min-w-0">
        <span className="font-bold text-[#1D4ED8] dark:text-blue-400 me-1.5">
          {t('bnsSecFullPrefix')} {section.bnsSection}
        </span>
        <span className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">
          {translatedTitle}
        </span>
      </div>
      <span className="shrink-0 text-[11px] text-slate-500 dark:text-slate-400">
        {section.ipcEquivalent}
      </span>
    </button>
  );
}

function DynamicFollowUpField({ question, index, value, onChange, fallbackPlaceholder }) {
  const translatedQuestion = useDynamicText(question.question);
  const translatedPlaceholder = useDynamicText(question.placeholder || fallbackPlaceholder);

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-[#1E293B] bg-slate-50/70 dark:bg-[#0B1120] p-3.5 sm:p-4">
      <label className="block">
        <span className="block text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9] mb-2">
          {index + 1}. {translatedQuestion}
        </span>
        <input
          type="text"
          maxLength={1000}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={translatedPlaceholder}
          className="w-full rounded-xl border border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#111827] px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
        />
      </label>
    </div>
  );
}

function LocationFieldControls({
  fieldKey,
  extractingField,
  pinTargetField,
  onTogglePin,
  onExtract,
  t,
}) {
  const isBusy = extractingField === fieldKey;
  return (
    <div className="flex items-center gap-1.5 shrink-0">
      <button
        type="button"
        onClick={() => onTogglePin(fieldKey)}
        className={`inline-flex items-center rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors ${
          pinTargetField === fieldKey
            ? 'border-[#1D4ED8] bg-blue-50 dark:bg-blue-950/50 text-[#1D4ED8] dark:text-blue-300'
            : 'border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#0B1120] hover:border-[#1D4ED8] text-slate-600 dark:text-slate-300'
        }`}
      >
        {t('pinQuickFillBtn')}
      </button>
      <button
        type="button"
        disabled={extractingField !== null}
        onClick={() => onExtract(fieldKey)}
        className="inline-flex items-center gap-1 rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/50 hover:border-[#1D4ED8] disabled:opacity-60 px-2.5 py-1 text-[11px] font-semibold text-[#1D4ED8] dark:text-blue-300 transition-colors"
      >
        {isBusy ? (
          <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
        ) : (
          <MapPin className="h-3 w-3" aria-hidden="true" />
        )}
        <span>{isBusy ? t('extractingLocationBtn') : t('extractLocationBtn')}</span>
      </button>
    </div>
  );
}

function FieldErrorAlert({ error, onDismiss, closeLabel, large = false }) {
  const translatedTitle = useDynamicText(error?.title || '');
  const translatedMessage = useDynamicText(error?.message || '');

  return (
    <div
      role="alert"
      className={`${
        large ? 'rounded-2xl p-3.5 text-xs sm:text-sm' : 'mt-1.5 rounded-xl p-2.5 sm:p-3 text-xs'
      } border border-rose-300 dark:border-rose-800/80 bg-rose-50 dark:bg-rose-950/40 flex items-start justify-between gap-2.5 text-rose-800 dark:text-rose-200`}
    >
      <div className="flex items-start gap-2 min-w-0">
        <AlertTriangle
          className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5"
          aria-hidden="true"
        />
        <div className="min-w-0">
          <p className="font-bold leading-snug">{translatedTitle || error.title}</p>
          <p className="mt-0.5 leading-relaxed">{translatedMessage || error.message}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label={closeLabel}
        className="p-0.5 rounded-lg text-rose-500 hover:text-rose-800 dark:hover:text-rose-200 shrink-0"
      >
        <X className={large ? 'h-4 w-4' : 'h-3.5 w-3.5'} />
      </button>
    </div>
  );
}

function LocationHintBanner({ hint }) {
  const translatedMessage = useDynamicText(hint?.message || '');
  return (
    <p
      className={`text-[11px] mt-1.5 leading-snug ${
        hint.tone === 'info'
          ? 'text-slate-600 dark:text-slate-300'
          : 'text-amber-700 dark:text-amber-300'
      }`}
    >
      {translatedMessage || hint.message}
    </p>
  );
}

function LocationFieldExtras({
  fieldKey,
  pinTargetField,
  pinInput,
  pinInputRef,
  onPinChange,
  onLookupPin,
  onDismissPin,
  isLookingUpPin,
  pinOffices,
  pinLookupCode,
  onSelectPinOffice,
  locationHint,
  t,
}) {
  const showOffices =
    pinTargetField === fieldKey &&
    Array.isArray(pinOffices) &&
    pinOffices.length > 0 &&
    pinLookupCode === pinInput;

  return (
    <>
      {pinTargetField === fieldKey && (
        <div className="mt-2 space-y-2 rounded-xl border border-slate-200 dark:border-[#1E293B] bg-slate-50/80 dark:bg-[#0B1120] p-2.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            <input
              ref={pinInputRef}
              type="text"
              inputMode="numeric"
              maxLength={6}
              disabled={isLookingUpPin}
              aria-label={t('pinInputPlaceholder')}
              value={pinInput}
              onChange={(e) => onPinChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (!isLookingUpPin && pinInput.length === 6) {
                    onLookupPin(fieldKey);
                  }
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  onDismissPin();
                }
              }}
              placeholder={t('pinInputPlaceholder')}
              className="w-28 rounded-lg border border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#111827] px-2.5 py-1 text-xs text-[#0F172A] dark:text-[#F1F5F9] disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
            />
            <button
              type="button"
              disabled={isLookingUpPin || pinInput.length !== 6}
              onClick={() => onLookupPin(fieldKey)}
              className="inline-flex items-center gap-1 rounded-lg bg-[#1D4ED8] hover:bg-blue-800 disabled:opacity-50 px-2.5 py-1 text-[11px] font-semibold text-white transition-colors"
            >
              {isLookingUpPin && <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />}
              <span>{isLookingUpPin ? 'Looking up...' : t('pinApplyBtn')}</span>
            </button>
            <button
              type="button"
              onClick={onDismissPin}
              aria-label={t('closeBtn')}
              className="ms-auto p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {isLookingUpPin && (
            <p className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <Loader2 className="h-3 w-3 animate-spin text-[#1D4ED8] dark:text-blue-400" aria-hidden="true" />
              <span>Fetching post offices for PIN {pinInput}...</span>
            </p>
          )}

          {showOffices && (
            <div className="space-y-1.5 pt-1.5 border-t border-slate-200/80 dark:border-[#1E293B]">
              <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Select your town / village for PIN {pinLookupCode}:
              </p>
              <div
                role="listbox"
                aria-label={`Post offices for PIN ${pinLookupCode}`}
                className="max-h-40 overflow-y-auto flex flex-wrap gap-1.5 pe-0.5"
              >
                {pinOffices.map((office) => {
                  const isMainOffice = /head|sub/i.test(office.branchType || '');
                  const showBlock =
                    office.block &&
                    office.block.toLowerCase() !== office.name.toLowerCase();
                  const key = `${office.pincode}-${office.name}-${office.block}-${office.branchType}`;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => onSelectPinOffice(fieldKey, office)}
                      title={`${office.name}${showBlock ? `, ${office.block}` : ''}, ${office.district}, ${office.state} (${office.branchType})`}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-start text-[11px] transition-colors ${
                        isMainOffice
                          ? 'border-blue-300 dark:border-blue-800 bg-blue-50/90 dark:bg-blue-950/50 text-[#1D4ED8] dark:text-blue-200 font-semibold hover:bg-blue-100 dark:hover:bg-blue-900/60'
                          : 'border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 font-medium hover:border-[#1D4ED8] hover:text-[#1D4ED8] dark:hover:text-blue-300'
                      }`}
                    >
                      <span>{office.name}</span>
                      {showBlock && (
                        <span className="text-[10px] text-slate-500 dark:text-slate-400">
                          · {office.block}
                        </span>
                      )}
                      {isMainOffice && (
                        <span className="rounded bg-blue-100 dark:bg-blue-900/70 px-1 text-[9px] font-bold uppercase text-[#1D4ED8] dark:text-blue-300">
                          {office.branchType.toLowerCase().includes('head') ? 'HPO' : 'Main'}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
      {locationHint?.field === fieldKey && <LocationHintBanner hint={locationHint} />}
    </>
  );
}

const INPUT_BASE_CLASS =
  'w-full rounded-xl border bg-slate-50/70 dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-slate-400 focus:outline-none focus:ring-2';

const INPUT_CLASS = `${INPUT_BASE_CLASS} border-slate-200 dark:border-[#1E293B] focus:ring-[#1D4ED8]`;

const INPUT_ERROR_CLASS = `${INPUT_BASE_CLASS} border-rose-400 dark:border-rose-600 focus:ring-rose-500`;

const LABEL_CLASS =
  'block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5';

export default function DetailsPage({
  formData,
  onUpdateForm,
  onBack,
  onAnalyze,
  onSubmitFollowUp,
  isAnalyzing,
  isSubmittingFollowUp,
}) {
  const { t, currentLanguage } = useLanguage();
  const { showToast } = useToast();
  const { ref: sectionRef, isRevealed } = useScrollReveal();

  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [liveInterimText, setLiveInterimText] = useState('');
  const [audioPreviewUrl, setAudioPreviewUrl] = useState('');
  const [speechSupported, setSpeechSupported] = useState(true);

  const [isCustomPickerOpen, setIsCustomPickerOpen] = useState(false);
  const [bnsQuery, setBnsQuery] = useState('');
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [extractingField, setExtractingField] = useState(null);
  const [locationHint, setLocationHint] = useState(null);
  const [pinTargetField, setPinTargetField] = useState(null);
  const [pinInput, setPinInput] = useState('');
  const [isLookingUpPin, setIsLookingUpPin] = useState(false);
  const [pinOffices, setPinOffices] = useState([]);
  const [pinLookupCode, setPinLookupCode] = useState('');

  const fullNameInputRef = useRef(null);
  const mobileInputRef = useRef(null);
  const residentialInputRef = useRef(null);
  const incidentLocationInputRef = useRef(null);
  const narrativeInputRef = useRef(null);
  const pinInputRef = useRef(null);

  const mediaRecorderRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recognitionRef = useRef(null);
  const timerRef = useRef(null);
  const fileInputRef = useRef(null);
  const pickerContainerRef = useRef(null);
  const latestNarrativeRef = useRef(formData.narrative || '');

  useEffect(() => {
    latestNarrativeRef.current = formData.narrative || '';
  }, [formData.narrative]);

  useEffect(() => {
    if (!isCustomPickerOpen) return undefined;
    const onOutside = (e) => {
      if (pickerContainerRef.current && !pickerContainerRef.current.contains(e.target)) {
        setIsCustomPickerOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setIsCustomPickerOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [isCustomPickerOpen]);

  useEffect(() => {
    if (!formData.audioBlob) {
      setAudioPreviewUrl('');
      return undefined;
    }
    const url = URL.createObjectURL(formData.audioBlob);
    setAudioPreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [formData.audioBlob]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          void 0;
        }
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          void 0;
        }
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const liveDetected = useMemo(
    () => detectBnsSections(formData.narrative, formData.category),
    [formData.narrative, formData.category]
  );

  const activeSections = useMemo(() => {
    const removedSet = new Set(formData.removedSectionIds || []);
    const customSet = new Set(formData.customSectionIds || []);
    const hasNarrative = Boolean((formData.narrative || '').trim());
    const aiAnalyzed = Array.isArray(formData.aiAnalyzedSections)
      ? formData.aiAnalyzedSections
      : [];
    const customObjects = Array.isArray(formData.customSectionObjects)
      ? formData.customSectionObjects
      : [];

    const autoItems =
      aiAnalyzed.length > 0
        ? aiAnalyzed.filter((item) => !removedSet.has(item.id))
        : hasNarrative || formData.category
        ? liveDetected.filter((item) => !removedSet.has(item.id))
        : [];

    const map = new Map();
    autoItems.forEach((item) => map.set(item.id, item));

    BNS_SECTIONS.forEach((item) => {
      if (customSet.has(item.id) && !removedSet.has(item.id) && !map.has(item.id)) {
        map.set(item.id, item);
      }
    });

    customObjects.forEach((item) => {
      if (item?.id && !removedSet.has(item.id) && !map.has(item.id)) {
        map.set(item.id, item);
      }
    });

    return Array.from(map.values());
  }, [
    liveDetected,
    formData.aiAnalyzedSections,
    formData.customSectionObjects,
    formData.removedSectionIds,
    formData.customSectionIds,
    formData.narrative,
    formData.category,
  ]);

  useEffect(() => {
    onUpdateForm({ selectedSections: activeSections });
  }, [activeSections, onUpdateForm]);

  const availableCustomSections = useMemo(() => {
    const activeIds = new Set(activeSections.map((s) => s.id));
    const q = bnsQuery.trim().toLowerCase();
    return BNS_SECTIONS.filter((item) => {
      if (activeIds.has(item.id)) return false;
      if (!q) return true;
      return (
        item.bnsSection.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.ipcEquivalent.toLowerCase().includes(q) ||
        item.keywords.some((kw) => kw.toLowerCase().includes(q))
      );
    });
  }, [activeSections, bnsQuery]);

  const categoryMeta = useMemo(
    () => INCIDENT_CATEGORIES.find((c) => c.id === formData.category) || INCIDENT_CATEGORIES[5],
    [formData.category]
  );

  const requiredDocs = useMemo(
    () =>
      Array.isArray(formData.requiredDocuments) && formData.requiredDocuments.length > 0
        ? formData.requiredDocuments
        : getRequiredDocumentsForCategory(formData.category),
    [formData.requiredDocuments, formData.category]
  );

  const stopRecording = () => {
    setIsRecording(false);
    setLiveInterimText('');
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        void 0;
      }
      recognitionRef.current = null;
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        void 0;
      }
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  };

  const startRecording = async () => {
    const SpeechRec =
      typeof window !== 'undefined' &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);

    let startedAny = false;

    if (navigator?.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined') {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        audioChunksRef.current = [];
        const recorder = new MediaRecorder(stream);

        recorder.ondataavailable = (event) => {
          if (event.data && event.data.size > 0) {
            audioChunksRef.current.push(event.data);
          }
        };

        recorder.onstop = () => {
          if (audioChunksRef.current.length > 0) {
            const blob = new Blob(audioChunksRef.current, {
              type: recorder.mimeType || 'audio/webm',
            });
            onUpdateForm({ audioBlob: blob });
          }
        };

        recorder.start(250);
        mediaRecorderRef.current = recorder;
        startedAny = true;
      } catch {
        void 0;
      }
    }

    if (SpeechRec) {
      try {
        const recognition = new SpeechRec();
        recognition.lang = currentLanguage.speechLocale || 'en-IN';
        recognition.continuous = true;
        recognition.interimResults = true;

        recognition.onresult = (event) => {
          let finalized = '';
          let interim = '';
          for (let i = event.resultIndex; i < event.results.length; i += 1) {
            const transcript = event.results[i][0]?.transcript || '';
            if (event.results[i].isFinal) {
              finalized += `${transcript} `;
            } else {
              interim += transcript;
            }
          }

          setLiveInterimText(interim.trim());

          if (finalized.trim()) {
            const currentText = latestNarrativeRef.current.trim();
            const updated = currentText
              ? `${currentText} ${finalized.trim()}`
              : finalized.trim();
            latestNarrativeRef.current = updated;
            clearFieldError('description');
            onUpdateForm({ narrative: updated });
          }
        };

        recognition.onerror = () => {
          setLiveInterimText('');
        };

        recognition.start();
        recognitionRef.current = recognition;
        setSpeechSupported(true);
        startedAny = true;
      } catch {
        setSpeechSupported(false);
      }
    } else {
      setSpeechSupported(false);
    }

    if (!startedAny) {
      showToast(t('toastVoiceError'), 'warning', 3600);
      return;
    }

    setRecordingSeconds(0);
    setIsRecording(true);
    timerRef.current = setInterval(() => {
      setRecordingSeconds((prev) => prev + 1);
    }, 1000);
    showToast(t('toastVoiceStarted'), 'info', 2500);
  };

  const handleFilesSelected = (fileList) => {
    const incoming = Array.from(fileList || []);
    if (incoming.length === 0) return;

    const validIncoming = incoming.filter(isSafeEvidenceFile);
    if (validIncoming.length < incoming.length) {
      showToast(t('uploadInvalidFile'), 'warning', 3200);
    }
    if (validIncoming.length === 0) return;

    const existing = formData.evidenceFiles || [];
    const remainingSlots = MAX_EVIDENCE_FILES - existing.length;

    if (remainingSlots <= 0) {
      showToast(t('toastFileLimit'), 'warning');
      return;
    }

    const accepted = validIncoming.slice(0, remainingSlots).map((file) => ({
      id: `${file.name}-${file.size}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: file.name,
      size: file.size,
      type: file.type,
      file,
      previewUrl: file.type?.startsWith('image/') && file.type !== 'image/svg+xml'
        ? URL.createObjectURL(file)
        : null,
    }));

    onUpdateForm({ evidenceFiles: [...existing, ...accepted] });
    showToast(t('toastFileAdded', { count: accepted.length }), 'success', 2200);

    if (validIncoming.length > remainingSlots) {
      showToast(t('toastFileLimit'), 'warning');
    }
  };

  const handleRemoveFile = (fileId) => {
    const current = formData.evidenceFiles || [];
    const target = current.find((item) => item.id === fileId);
    if (target?.previewUrl) {
      URL.revokeObjectURL(target.previewUrl);
    }
    onUpdateForm({
      evidenceFiles: current.filter((item) => item.id !== fileId),
    });
  };

  const handleRemoveBns = (sectionId) => {
    onUpdateForm((prev) => ({
      removedSectionIds: Array.from(new Set([...(prev.removedSectionIds || []), sectionId])),
      customSectionIds: (prev.customSectionIds || []).filter((id) => id !== sectionId),
      customSectionObjects: (prev.customSectionObjects || []).filter((s) => s.id !== sectionId),
    }));
  };

  const handleAddCustomBns = (section) => {
    onUpdateForm((prev) => ({
      removedSectionIds: (prev.removedSectionIds || []).filter((id) => id !== section.id),
      customSectionIds: Array.from(new Set([...(prev.customSectionIds || []), section.id])),
    }));
    setIsCustomPickerOpen(false);
    setBnsQuery('');
  };

  const detectedInputLanguage = useMemo(
    () =>
      (formData.narrative || '').trim().length >= 3
        ? detectComplaintLanguage(formData.narrative)
        : '',
    [formData.narrative]
  );

  const clearFieldError = (fieldKey) => {
    setFieldErrors((prev) => {
      if (!prev[fieldKey]) return prev;
      const next = { ...prev };
      delete next[fieldKey];
      return next;
    });
  };

  const applyNormalizedAddressToField = (fieldTarget, addr, accuracyMeters = 0) => {
    const distState = formatDistrictState(addr);
    const isMediumBand = accuracyMeters > 5000 && accuracyMeters <= 30000;

    let formattedValue = '';
    if (isMediumBand) {
      formattedValue = formatMediumAccuracyFallback(addr) || distState;
    } else if (fieldTarget === 'residential') {
      formattedValue = formatResidentialAddress(addr) || formatMediumAccuracyFallback(addr);
    } else {
      formattedValue = formatIncidentLocation(addr) || formatMediumAccuracyFallback(addr);
    }

    const patch = {};
    if (formattedValue) {
      if (fieldTarget === 'residential') {
        const currentVal = String(formData.reporterAddress || '').trim();
        if (
          !isMediumBand ||
          !currentVal ||
          !validateMeaningfulAddress(currentVal, 'Residential Address', { optional: true }).isValid
        ) {
          patch.reporterAddress = formattedValue;
          clearFieldError('residentialAddress');
        }
      } else {
        const currentVal = String(formData.location || '').trim();
        if (
          !isMediumBand ||
          formData.locationSource === 'gps' ||
          !currentVal ||
          !validateMeaningfulAddress(currentVal, 'Place / Landmark').isValid
        ) {
          patch.location = formattedValue;
          patch.gpsLocation = formattedValue;
          patch.locationSource = 'gps';
          clearFieldError('incidentLocation');
        }
      }
    }

    if (fieldTarget === 'incident' && distState) {
      patch.districtState = distState;
    }

    if (Object.keys(patch).length > 0) {
      onUpdateForm(patch);
    }
  };

  const handleExtractLocation = async (fieldTarget) => {
    setLocationHint(null);
    setPinOffices([]);
    setPinLookupCode('');
    const targetInput =
      fieldTarget === 'residential'
        ? residentialInputRef.current
        : incidentLocationInputRef.current;

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      const msg = t('toastLocationError');
      setLocationHint({ field: fieldTarget, tone: 'info', message: msg });
      showToast(msg, 'info', 3600);
      targetInput?.focus();
      return;
    }

    setExtractingField(fieldTarget);
    try {
      const fix = await getBestDeviceLocation();
      const accuracyMeters = typeof fix?.accuracy === 'number' ? fix.accuracy : 999999;

      if (accuracyMeters > 30000) {
        const approxKm = Math.max(30, Math.round(accuracyMeters / 1000));
        const coarseMsg = t('locationApproxCoarseHint', { km: approxKm });
        setLocationHint({ field: fieldTarget, tone: 'info', message: coarseMsg });
        showToast(coarseMsg, 'info', 4600);
        setPinTargetField(fieldTarget);
        targetInput?.focus();
        return;
      }

      const addr = await reverseGeocodeStructured(fix.lat, fix.lng);
      applyNormalizedAddressToField(fieldTarget, addr, accuracyMeters);

      if (accuracyMeters > 5000) {
        const approxKm = Math.max(5, Math.round(accuracyMeters / 1000));
        const medMsg = t('locationApproxMediumHint', { km: approxKm });
        setLocationHint({ field: fieldTarget, tone: 'info', message: medMsg });
        showToast(t('toastLocationApproximate', { km: approxKm }), 'info', 4200);
        targetInput?.focus();
      } else {
        setLocationHint(null);
        showToast(t('toastLocationExtracted'), 'success', 3200);
      }
    } catch (err) {
      const msg = err?.message || t('toastLocationError');
      setLocationHint({ field: fieldTarget, tone: 'info', message: msg });
      showToast(msg, 'info', 3600);
      targetInput?.focus();
    } finally {
      setExtractingField(null);
    }
  };

  const dismissPinSelector = () => {
    setPinTargetField(null);
    setPinInput('');
    setPinOffices([]);
    setPinLookupCode('');
  };

  const togglePinTarget = (fieldKey) => {
    if (pinTargetField === fieldKey) {
      dismissPinSelector();
      return;
    }
    const existingValue =
      fieldKey === 'residential' ? formData.reporterAddress : formData.location;
    const prefilledPin = String(existingValue || '').trim().match(/^(\d{6})$/)?.[1] || '';
    setPinInput(prefilledPin);
    setPinOffices([]);
    setPinLookupCode('');
    setLocationHint(null);
    setPinTargetField(fieldKey);
    if (typeof window !== 'undefined' && window.requestAnimationFrame) {
      window.requestAnimationFrame(() => pinInputRef.current?.focus());
    }
  };

  const handlePinInputChange = (nextPin) => {
    setPinInput(nextPin);
    if (nextPin !== pinLookupCode) {
      setPinOffices([]);
      setPinLookupCode('');
    }
    if (locationHint) {
      setLocationHint(null);
    }
  };

  const applySelectedPostalOffice = (fieldTarget, office) => {
    const formattedAddress = formatPostalOfficeAddress(office);
    if (!formattedAddress) return;

    if (fieldTarget === 'residential') {
      onUpdateForm({ reporterAddress: formattedAddress });
      clearFieldError('residentialAddress');
    } else {
      const distState = formatDistrictState({
        district: office.district,
        state: office.state,
      });
      const patch = {
        location: formattedAddress,
        locationSource: 'manual',
      };
      if (distState) {
        patch.districtState = distState;
      }
      onUpdateForm(patch);
      clearFieldError('incidentLocation');
    }

    dismissPinSelector();
    setLocationHint(null);
    showToast(t('toastLocationExtracted'), 'success', 2800);
  };

  const handleLookupPincode = async (fieldTarget) => {
    const cleanedPin = pinInput.replace(/\D/g, '').slice(0, 6);
    const targetInput =
      fieldTarget === 'residential'
        ? residentialInputRef.current
        : incidentLocationInputRef.current;

    if (cleanedPin.length !== 6) {
      setLocationHint({
        field: fieldTarget,
        tone: 'info',
        message: 'PIN lookup unavailable right now — enter your village/town and district manually.',
      });
      return;
    }

    setIsLookingUpPin(true);
    setPinOffices([]);
    setPinLookupCode('');
    setLocationHint(null);

    try {
      const offices = await lookupIndianPincode(cleanedPin);
      if (!Array.isArray(offices) || offices.length === 0) {
        setLocationHint({
          field: fieldTarget,
          tone: 'info',
          message:
            'PIN lookup unavailable right now — enter your village/town and district manually.',
        });
        targetInput?.focus();
        return;
      }

      if (offices.length === 1) {
        applySelectedPostalOffice(fieldTarget, offices[0]);
        return;
      }

      setPinOffices(offices);
      setPinLookupCode(cleanedPin);
    } catch {
      setPinOffices([]);
      setPinLookupCode('');
      setLocationHint({
        field: fieldTarget,
        tone: 'info',
        message:
          'PIN lookup unavailable right now — enter your village/town and district manually.',
      });
      targetInput?.focus();
    } finally {
      setIsLookingUpPin(false);
    }
  };

  const handleTriggerAnalyze = (e) => {
    e.preventDefault();
    const validation = validateDetailsForm(formData, {
      descriptionErrorTitle: t('validationBannerTitle'),
    });

    if (!validation.isValid) {
      setFieldErrors(validation.errors);
      const first = validation.firstError;
      if (first?.code === 'PIN_ONLY') {
        const pinTarget = first.field === 'residentialAddress' ? 'residential' : 'incident';
        const rawPinSource =
          pinTarget === 'residential' ? formData.reporterAddress : formData.location;
        setPinTargetField(pinTarget);
        setPinInput(String(rawPinSource || '').trim().replace(/\D/g, '').slice(0, 6));
        setPinOffices([]);
        setPinLookupCode('');
      }
      if (first) {
        const fieldRefMap = {
          fullName: fullNameInputRef,
          mobile: mobileInputRef,
          residentialAddress: residentialInputRef,
          incidentLocation: incidentLocationInputRef,
          description: narrativeInputRef,
        };
        const targetEl = fieldRefMap[first.field]?.current;
        if (targetEl) {
          targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          try {
            targetEl.focus({ preventScroll: true });
          } catch {
            targetEl.focus();
          }
        }
        showToast(first.message, 'warning', 4200);
      }
      return;
    }

    setFieldErrors({});
    if (isRecording) {
      stopRecording();
    }
    onAnalyze();
  };

  const BackIcon = currentLanguage.rtl ? ArrowRight : ArrowLeft;
  const ForwardIcon = currentLanguage.rtl ? ArrowLeft : ArrowRight;

  if (formData.needsFollowUp && formData.followUpQuestions?.length > 0) {
    const round = Math.min(2, Math.max(1, formData.followUpRound || 1));

    return (
      <section className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#111827] p-4 sm:p-8 shadow-sm animate-step-in space-y-4 sm:space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 rounded-full bg-orange-50 dark:bg-orange-950/60 border border-orange-200 dark:border-orange-900/50 px-3 py-1 text-xs font-bold text-[#EA580C] dark:text-[#FB923C]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('followUpBadge')}</span>
          </div>

          <span className="rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200/80 dark:border-blue-900 px-3 py-1 text-xs font-bold text-[#1D4ED8] dark:text-blue-300">
            {t('followUpRoundBadge', { round })}
          </span>
        </div>

        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            {t('followUpTitle')}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {t('followUpSubtitle')}
          </p>
        </div>

        <div className="space-y-3 sm:space-y-4">
          {formData.followUpQuestions.map((question, idx) => (
            <DynamicFollowUpField
              key={question.id || idx}
              question={question}
              index={idx}
              value={formData.followUpAnswers?.[question.id] || ''}
              fallbackPlaceholder={t('followUpAnswerPlaceholder')}
              onChange={(val) =>
                onUpdateForm((prev) => ({
                  followUpAnswers: {
                    ...(prev.followUpAnswers || {}),
                    [question.id]: val,
                  },
                }))
              }
            />
          ))}
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 border-t border-slate-100 dark:border-[#1E293B]">
          <button
            type="button"
            disabled={isSubmittingFollowUp}
            onClick={() => onUpdateForm({ needsFollowUp: false })}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#1E293B] px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <BackIcon className="h-4 w-4" aria-hidden="true" />
            <span>{t('followUpEditFormBtn')}</span>
          </button>

          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5">
            <button
              type="button"
              disabled={isSubmittingFollowUp}
              onClick={() => onSubmitFollowUp({ skipped: true })}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-[#1E293B] bg-slate-50 dark:bg-[#0B1120] hover:bg-slate-100 dark:hover:bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 transition-colors"
            >
              <span>{t('followUpSkipBtn')}</span>
            </button>

            <button
              type="button"
              disabled={isSubmittingFollowUp}
              onClick={() => onSubmitFollowUp({ skipped: false })}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] hover:bg-blue-800 disabled:opacity-60 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors"
            >
              {isSubmittingFollowUp ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>{t('followUpCheckingNext')}</span>
                </>
              ) : (
                <>
                  <span>{t('followUpSubmitAnswersBtn')}</span>
                  <ForwardIcon className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <form onSubmit={handleTriggerAnalyze} className="space-y-3 sm:space-y-4">
      <div className="flex items-center gap-2 flex-wrap px-0.5 sm:px-1">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200/70 dark:border-blue-900/70 px-3 py-1 text-xs font-semibold text-[#1D4ED8] dark:text-blue-300">
          <span className="h-1.5 w-1.5 rounded-full bg-[#1D4ED8] dark:bg-blue-400" aria-hidden="true" />
          <span>{t(categoryMeta.titleKey)}</span>
        </span>
        <button
          type="button"
          onClick={onBack}
          className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-[#1D4ED8] dark:hover:text-blue-400 underline underline-offset-2 px-1 py-0.5 transition-colors"
        >
          {t('changeCategoryShortBtn')}
        </button>
      </div>

      <section className="rounded-2xl sm:rounded-3xl border border-slate-200/90 dark:border-[#1E293B] bg-white dark:bg-[#111827] p-3.5 sm:p-8 shadow-sm space-y-4 sm:space-y-7 transition-colors duration-300">
        <div>
          <h2 className="text-lg sm:text-2xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            {t('step2Heading')}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5 sm:mt-1">
            {t('step2Subheading')}
          </p>
        </div>

        <div className="pt-3.5 sm:pt-5 border-t border-slate-200 dark:border-slate-800/80 space-y-3 sm:space-y-4">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {t('step2SectionYourDetails')}
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
            <div className="block">
              <label htmlFor="details-full-name" className={LABEL_CLASS}>
                {t('reporterNameLabel')}
                <span className="text-[#EA580C] dark:text-[#FB923C] ms-0.5" aria-hidden="true">
                  *
                </span>
              </label>
              <input
                id="details-full-name"
                ref={fullNameInputRef}
                type="text"
                maxLength={120}
                aria-invalid={Boolean(fieldErrors.fullName)}
                value={formData.reporterName}
                onChange={(e) => {
                  clearFieldError('fullName');
                  onUpdateForm({ reporterName: e.target.value });
                }}
                placeholder={t('reporterNamePlaceholder')}
                className={fieldErrors.fullName ? INPUT_ERROR_CLASS : INPUT_CLASS}
              />
              {fieldErrors.fullName && (
                <FieldErrorAlert
                  error={fieldErrors.fullName}
                  onDismiss={() => clearFieldError('fullName')}
                  closeLabel={t('closeBtn')}
                />
              )}
            </div>

            <label className="block">
              <span className={LABEL_CLASS}>{t('guardianNameLabel')}</span>
              <input
                type="text"
                maxLength={120}
                value={formData.guardianName}
                onChange={(e) => onUpdateForm({ guardianName: e.target.value })}
                placeholder={t('guardianNamePlaceholder')}
                className={INPUT_CLASS}
              />
            </label>

            <div className="block">
              <label htmlFor="details-mobile" className={LABEL_CLASS}>
                {t('reporterPhoneLabel')}
              </label>
              <input
                id="details-mobile"
                ref={mobileInputRef}
                type="tel"
                inputMode="numeric"
                maxLength={10}
                aria-invalid={Boolean(fieldErrors.mobile)}
                value={formData.reporterPhone}
                onChange={(e) => {
                  clearFieldError('mobile');
                  onUpdateForm({
                    reporterPhone: e.target.value.replace(/\D/g, '').slice(0, 10),
                  });
                }}
                placeholder={t('reporterPhonePlaceholder')}
                className={fieldErrors.mobile ? INPUT_ERROR_CLASS : INPUT_CLASS}
              />
              {fieldErrors.mobile && (
                <FieldErrorAlert
                  error={fieldErrors.mobile}
                  onDismiss={() => clearFieldError('mobile')}
                  closeLabel={t('closeBtn')}
                />
              )}
            </div>

            <div className="block">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="details-residential-address"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  {t('reporterAddressLabel')}
                </label>
                <LocationFieldControls
                  fieldKey="residential"
                  extractingField={extractingField}
                  pinTargetField={pinTargetField}
                  onTogglePin={togglePinTarget}
                  onExtract={handleExtractLocation}
                  t={t}
                />
              </div>
              <input
                id="details-residential-address"
                ref={residentialInputRef}
                type="text"
                maxLength={400}
                aria-invalid={Boolean(fieldErrors.residentialAddress)}
                value={formData.reporterAddress}
                onChange={(e) => {
                  clearFieldError('residentialAddress');
                  onUpdateForm({ reporterAddress: e.target.value });
                }}
                placeholder={t('reporterAddressPlaceholder')}
                className={fieldErrors.residentialAddress ? INPUT_ERROR_CLASS : INPUT_CLASS}
              />
              {fieldErrors.residentialAddress && (
                <FieldErrorAlert
                  error={fieldErrors.residentialAddress}
                  onDismiss={() => clearFieldError('residentialAddress')}
                  closeLabel={t('closeBtn')}
                />
              )}
              <LocationFieldExtras
                fieldKey="residential"
                pinTargetField={pinTargetField}
                pinInput={pinInput}
                pinInputRef={pinInputRef}
                onPinChange={handlePinInputChange}
                onLookupPin={handleLookupPincode}
                onDismissPin={dismissPinSelector}
                isLookingUpPin={isLookingUpPin}
                pinOffices={pinOffices}
                pinLookupCode={pinLookupCode}
                onSelectPinOffice={applySelectedPostalOffice}
                locationHint={locationHint}
                t={t}
              />
            </div>
          </div>
        </div>

        <div className="pt-4 sm:pt-6 border-t border-slate-200 dark:border-slate-800/80 space-y-3 sm:space-y-4">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {t('step2SectionIncidentDetails')}
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
            <label className="block">
              <span className={LABEL_CLASS}>{t('incidentDateLabel')}</span>
              <input
                type="date"
                value={formData.incidentDate}
                onChange={(e) => onUpdateForm({ incidentDate: e.target.value })}
                className={INPUT_CLASS}
              />
            </label>

            <label className="block">
              <span className={LABEL_CLASS}>{t('incidentTimeLabel')}</span>
              <input
                type="text"
                maxLength={64}
                value={formData.incidentTime}
                onChange={(e) => onUpdateForm({ incidentTime: e.target.value })}
                placeholder={t('incidentTimePlaceholder')}
                className={INPUT_CLASS}
              />
            </label>

            <div className="block">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="details-incident-location"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  {t('locationLabel')}
                  <span className="text-[#EA580C] dark:text-[#FB923C] ms-0.5" aria-hidden="true">
                    *
                  </span>
                </label>
                <LocationFieldControls
                  fieldKey="incident"
                  extractingField={extractingField}
                  pinTargetField={pinTargetField}
                  onTogglePin={togglePinTarget}
                  onExtract={handleExtractLocation}
                  t={t}
                />
              </div>
              <input
                id="details-incident-location"
                ref={incidentLocationInputRef}
                type="text"
                maxLength={400}
                aria-invalid={Boolean(fieldErrors.incidentLocation)}
                value={formData.location}
                onChange={(e) => {
                  clearFieldError('incidentLocation');
                  onUpdateForm({ location: e.target.value, locationSource: 'manual' });
                }}
                placeholder={t('locationPlaceholder')}
                className={fieldErrors.incidentLocation ? INPUT_ERROR_CLASS : INPUT_CLASS}
              />
              {fieldErrors.incidentLocation && (
                <FieldErrorAlert
                  error={fieldErrors.incidentLocation}
                  onDismiss={() => clearFieldError('incidentLocation')}
                  closeLabel={t('closeBtn')}
                />
              )}
              <LocationFieldExtras
                fieldKey="incident"
                pinTargetField={pinTargetField}
                pinInput={pinInput}
                pinInputRef={pinInputRef}
                onPinChange={handlePinInputChange}
                onLookupPin={handleLookupPincode}
                onDismissPin={dismissPinSelector}
                isLookingUpPin={isLookingUpPin}
                pinOffices={pinOffices}
                pinLookupCode={pinLookupCode}
                onSelectPinOffice={applySelectedPostalOffice}
                locationHint={locationHint}
                t={t}
              />
            </div>

            <label className="block">
              <span className={LABEL_CLASS}>{t('policeStationLabel')}</span>
              <input
                type="text"
                maxLength={200}
                value={formData.policeStation}
                onChange={(e) => onUpdateForm({ policeStation: e.target.value })}
                placeholder={t('policeStationPlaceholder')}
                className={INPUT_CLASS}
              />
            </label>

            <label className="block">
              <span className={LABEL_CLASS}>{t('districtStateLabel')}</span>
              <input
                type="text"
                maxLength={160}
                value={formData.districtState}
                onChange={(e) => onUpdateForm({ districtState: e.target.value })}
                placeholder={t('districtStatePlaceholder')}
                className={INPUT_CLASS}
              />
            </label>

            <label className="block">
              <span className={LABEL_CLASS}>{t('accusedLabel')}</span>
              <input
                type="text"
                maxLength={500}
                value={formData.accusedDetails}
                onChange={(e) => onUpdateForm({ accusedDetails: e.target.value })}
                placeholder={t('accusedPlaceholder')}
                className={INPUT_CLASS}
              />
            </label>
          </div>
        </div>

        <div className="pt-4 sm:pt-6 border-t border-slate-200 dark:border-slate-800/80 space-y-3 sm:space-y-5">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {t('step2SectionComplaintEvidence')}
          </h3>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4">
            <div className="rounded-2xl border border-slate-200 dark:border-[#1E293B] bg-slate-50/70 dark:bg-[#0B1120] p-3.5 sm:p-4 space-y-2.5 sm:space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9] flex items-center gap-2">
                  <Mic className="h-4 w-4 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
                  <span>{t('voiceSectionTitle')}</span>
                </h4>
                {isRecording && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 dark:bg-rose-950/70 px-2.5 py-0.5 text-xs font-bold text-rose-700 dark:text-rose-300">
                    <span className="h-2 w-2 rounded-full bg-rose-600 animate-ping" />
                    {t('voiceRecordingTimer', { time: formatTimer(recordingSeconds) })}
                  </span>
                )}
              </div>

              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2">
                {!isRecording ? (
                  <button
                    type="button"
                    onClick={startRecording}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#EA580C] hover:bg-orange-700 dark:bg-[#FB923C] dark:text-[#0B1120] dark:hover:bg-orange-300 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white transition-colors"
                  >
                    <Mic className="h-4 w-4" aria-hidden="true" />
                    <span>{t('voiceStartBtn')}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopRecording}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white transition-colors"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                    <span>{t('voiceStopBtn')}</span>
                  </button>
                )}

                {formData.audioBlob && !isRecording && (
                  <button
                    type="button"
                    onClick={() => onUpdateForm({ audioBlob: null })}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#111827] px-3 py-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-rose-600 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('voiceClearAudioBtn')}</span>
                  </button>
                )}
              </div>

              {isRecording && (
                <p className="text-xs text-[#1D4ED8] dark:text-blue-400 font-medium">
                  {t('voiceListeningText', { language: currentLanguage.nativeName })}
                  {liveInterimText ? ` "${liveInterimText}"` : ''}
                </p>
              )}

              {!speechSupported && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t('voiceUnsupported')}
                </p>
              )}

              {audioPreviewUrl && !isRecording && (
                <div className="space-y-1.5 pt-1">
                  <p className="text-xs font-semibold text-[#059669] dark:text-[#34D399]">
                    {t('voiceRecordedReady')} ({formatBytes(formData.audioBlob?.size)})
                  </p>
                  <audio controls src={audioPreviewUrl} className="w-full h-9" />
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-[#1E293B] bg-slate-50/70 dark:bg-[#0B1120] p-3.5 sm:p-4 space-y-2.5 sm:space-y-3">
              <h4 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9] flex items-center gap-2">
                <UploadCloud className="h-4 w-4 text-[#1D4ED8] dark:text-blue-400" aria-hidden="true" />
                <span>{t('uploadSectionTitle')}</span>
              </h4>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingFiles(true);
                }}
                onDragLeave={() => setIsDraggingFiles(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingFiles(false);
                  handleFilesSelected(e.dataTransfer?.files);
                }}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className={`cursor-pointer rounded-xl border-2 border-dashed p-3 sm:p-3.5 text-center transition-colors ${
                  isDraggingFiles
                    ? 'border-[#1D4ED8] bg-blue-50/70 dark:bg-blue-950/30'
                    : 'border-slate-300 dark:border-[#1E293B] hover:border-[#1D4ED8] dark:hover:border-blue-500'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,.pdf"
                  multiple
                  onChange={(e) => {
                    handleFilesSelected(e.target.files);
                    e.target.value = '';
                  }}
                  className="sr-only"
                />
                <p className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  {t('uploadDropHint')}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {t('uploadTypesHint')}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200/80 dark:border-[#1E293B] bg-white/80 dark:bg-[#111827]/70 p-2.5 sm:p-3 space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {t('docsChecklistTitle')}
                </p>
                <ul className="space-y-1">
                  {requiredDocs.map((doc) => (
                    <ChecklistLine key={doc} text={doc} />
                  ))}
                </ul>
              </div>

              {formData.evidenceFiles?.length > 0 && (
                <ul className="space-y-2 max-h-40 overflow-y-auto pe-1">
                  {formData.evidenceFiles.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-2.5 rounded-xl border border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#111827] p-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {item.previewUrl ? (
                          <img
                            src={item.previewUrl}
                            alt={item.name}
                            className="h-9 w-9 rounded-lg object-cover shrink-0 border border-slate-200 dark:border-[#1E293B]"
                          />
                        ) : (
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-orange-50 dark:bg-orange-950/50 text-[#EA580C] dark:text-[#FB923C]">
                            <FileText className="h-4 w-4" aria-hidden="true" />
                          </span>
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] truncate">
                            {item.name}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {item.type === 'application/pdf' || item.name?.toLowerCase().endsWith('.pdf')
                              ? `${t('uploadPdfBadge')} • ${formatBytes(item.size)}`
                              : formatBytes(item.size)}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveFile(item.id)}
                        aria-label={`${t('uploadRemoveBtn')} ${item.name}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="details-narrative" className={LABEL_CLASS}>
              {t('narrativeLabel')}
              <span className="text-[#EA580C] dark:text-[#FB923C] ms-0.5" aria-hidden="true">
                *
              </span>
            </label>
            <textarea
              id="details-narrative"
              ref={narrativeInputRef}
              rows={5}
              maxLength={5000}
              aria-invalid={Boolean(fieldErrors.description)}
              value={formData.narrative}
              onChange={(e) => {
                clearFieldError('description');
                onUpdateForm({
                  narrative: e.target.value,
                  aiAnalyzedSections: [],
                  formalStatement: '',
                  extractedEntities: null,
                });
              }}
              placeholder={t('narrativePlaceholder')}
              className={`w-full rounded-2xl border bg-slate-50/70 dark:bg-[#0B1120] px-3.5 sm:px-4 py-2.5 sm:py-3 text-sm leading-relaxed text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                fieldErrors.description
                  ? 'border-rose-400 dark:border-rose-600 focus:ring-rose-500'
                  : 'border-slate-200 dark:border-[#1E293B] focus:ring-[#1D4ED8]'
              }`}
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t('narrativeHint')}
              </p>
              {detectedInputLanguage && detectedInputLanguage !== 'Unknown' && (
                <span className="inline-flex items-center rounded-full border border-slate-200 dark:border-neutral-800 bg-slate-100 dark:bg-black px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  {t('narrativeLanguageDetected', { language: detectedInputLanguage })}
                </span>
              )}
            </div>

            {fieldErrors.description && (
              <FieldErrorAlert
                error={fieldErrors.description}
                onDismiss={() => clearFieldError('description')}
                closeLabel={t('closeBtn')}
                large
              />
            )}
          </div>
        </div>

        <div
          ref={sectionRef}
          className={`reveal-item ${
            isRevealed ? 'is-revealed' : ''
          } pt-4 sm:pt-6 border-t border-slate-200 dark:border-slate-800/80 space-y-3 sm:space-y-3.5`}
        >
          <div>
            <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9] flex items-center gap-2">
              <Scale className="h-4 w-4 text-[#1D4ED8] dark:text-blue-400 shrink-0" aria-hidden="true" />
              <span>{t('bnsDetectorTitle')}</span>
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              {t('bnsDetectorSubtitle')}
            </p>
          </div>

          {activeSections.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 dark:border-[#1E293B] bg-slate-50/60 dark:bg-[#0B1120] p-3 space-y-1">
              <p className="text-xs font-semibold text-[#1D4ED8] dark:text-blue-400">
                {(formData.narrative || '').trim().length >= 15
                  ? PENDING_CLASSIFICATION_LABEL
                  : t('bnsNoMatchYet')}
              </p>
              {(formData.narrative || '').trim().length >= 15 && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {t('bnsCustomPendingHint')}
                </p>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3">
              {activeSections.map((sec) => (
                <BnsLawCard
                  key={sec.id}
                  section={sec}
                  onRemove={handleRemoveBns}
                  t={t}
                />
              ))}
            </div>
          )}

          <div className="relative pt-1" ref={pickerContainerRef}>
            <button
              type="button"
              onClick={() => setIsCustomPickerOpen((prev) => !prev)}
              aria-expanded={isCustomPickerOpen}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#1E293B] bg-slate-50 dark:bg-[#0B1120] hover:border-[#1D4ED8] dark:hover:border-blue-500 px-3.5 py-2 text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 transition-colors"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('bnsAddCustomBtn').replace(/^\+\s*/, '')}</span>
            </button>

            {isCustomPickerOpen && (
              <div className="mt-2 w-full sm:w-80 rounded-2xl border border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#111827] shadow-xl z-30 p-2.5 space-y-2 animate-step-in">
                <div className="relative">
                  <Search
                    className="h-3.5 w-3.5 text-slate-400 absolute start-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={bnsQuery}
                    onChange={(e) => setBnsQuery(e.target.value)}
                    placeholder={t('bnsSearchPlaceholder')}
                    className="w-full rounded-xl border border-slate-200 dark:border-[#1E293B] bg-slate-50 dark:bg-[#0B1120] ps-8 pe-3 py-1.5 text-xs text-[#0F172A] dark:text-[#F1F5F9] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                  />
                </div>
                <div className="max-h-52 overflow-y-auto space-y-0.5">
                  {availableCustomSections.length === 0 ? (
                    <p className="py-4 text-center text-xs text-slate-500 dark:text-slate-400">
                      {t('bnsAllAdded')}
                    </p>
                  ) : (
                    availableCustomSections.map((sec) => (
                      <CustomBnsOption
                        key={sec.id}
                        section={sec}
                        onSelect={handleAddCustomBns}
                        t={t}
                      />
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3 pt-3 sm:pt-4 border-t border-slate-200 dark:border-slate-800/80">
          <button
            type="button"
            onClick={onBack}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#1E293B] px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <BackIcon className="h-4 w-4" aria-hidden="true" />
            <span>{t('backBtn')}</span>
          </button>

          <button
            type="submit"
            disabled={isAnalyzing}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] hover:bg-blue-800 disabled:opacity-60 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>{t('analyzingBtn')}</span>
              </>
            ) : (
              <>
                <span>{t('analyzeAndContinueBtn')}</span>
                <ForwardIcon className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      </section>
    </form>
  );
}
