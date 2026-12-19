import {
  PENDING_CLASSIFICATION_LABEL,
  detectBnsSections,
  getRequiredDocumentsForCategory,
} from '../data/bnsDatabase.js';
import {
  readTriageComplaints,
  writeTriageComplaints,
} from '../data/mockComplaints.js';
import {
  buildLocalDeepVerification,
  extractUniversalEntitiesOffline,
  validateComplaintInput,
  validateMeaningfulAddress,
} from '../utils/complaintValidation.js';
import {
  API_BASE,
  appendDemoOfflineNotification,
  getAuthHeaders,
  getStoredUser,
  isDemoSession,
  isOfflineDemoSession,
} from './authService.js';

const AI_TIMEOUT_MS = 20000;
const STANDARD_TIMEOUT_MS = 8000;
const TRACKED_STORAGE_KEY = 'nyaya_tracked_complaints';
const DEMO_TRACKED_STORAGE_KEY = 'nyaya_demo_tracked_complaints_v1';
const DEMO_PROFILE_STORAGE_KEY = 'nyaya_demo_profile_v1';

async function fetchWithTimeout(url, options = {}, timeoutMs = AI_TIMEOUT_MS) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        ...getAuthHeaders(),
        ...(options.headers || {}),
      },
      signal: controller.signal,
    });
    if (!response.ok) {
      let errBody = null;
      try {
        errBody = await response.json();
      } catch {
        errBody = null;
      }
      const msg =
        errBody?.rejection_reason ||
        (typeof errBody?.detail === 'string'
          ? errBody.detail
          : errBody?.detail?.rejection_reason) ||
        `API HTTP ${response.status}`;
      const err = new Error(msg);
      err.status = response.status;
      if (response.status === 422 || response.status === 400) {
        err.isValidationError = true;
        err.rejectionReason = msg;
      }
      if (response.status === 401 || response.status === 403) {
        err.isAuthError = true;
        err.isForbidden = response.status === 403;
      }
      throw err;
    }
    return await response.json();
  } finally {
    clearTimeout(timeoutId);
  }
}

function getTrackedStorageKey() {
  return isDemoSession() ? DEMO_TRACKED_STORAGE_KEY : TRACKED_STORAGE_KEY;
}

function readStoredComplaints() {
  if (typeof window === 'undefined') return {};
  try {
    const raw = sessionStorage.getItem(getTrackedStorageKey());
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveStoredComplaint(record, forceDemoIsolation = false) {
  if (typeof window === 'undefined' || !record?.trackingId) return;
  const key = forceDemoIsolation || isDemoSession() ? DEMO_TRACKED_STORAGE_KEY : TRACKED_STORAGE_KEY;
  try {
    const raw = sessionStorage.getItem(key);
    const existing = raw ? JSON.parse(raw) : {};
    const safeMap = existing && typeof existing === 'object' ? existing : {};
    safeMap[record.trackingId] = record;
    sessionStorage.setItem(key, JSON.stringify(safeMap));
  } catch {
    return;
  }
}

function buildRefinedNarrative(formData = {}, extraAnswers = {}) {
  const name = formData.reporterName?.trim() || 'the complainant';
  const date = formData.incidentDate?.trim() || 'the reported date';
  const time = formData.incidentTime?.trim()
    ? ` at approximately ${formData.incidentTime.trim()}`
    : '';
  const location = formData.location?.trim() || 'the reported location';
  const baseNarrative = formData.narrative?.trim() || '';

  const answerLines = Object.values(extraAnswers || {})
    .map((val) => String(val || '').trim())
    .filter(Boolean);

  const combined = [
    baseNarrative,
    answerLines.length > 0 ? `Additional details: ${answerLines.join(' ')}` : '',
    formData.accusedDetails?.trim()
      ? `Suspect / vehicle / account details: ${formData.accusedDetails.trim()}.`
      : '',
  ]
    .filter(Boolean)
    .join(' ');

  if (!combined) {
    return `On ${date}${time} at ${location}, ${name} reported an incident requiring police inquiry.`;
  }

  return baseNarrative
    ? `${baseNarrative}${
        answerLines.length > 0 ? ` Additional details: ${answerLines.join(' ')}` : ''
      }`
    : `On ${date}${time} at ${location}, ${name} states: ${combined}`;
}

function buildContextualQuestions(
  formData = {},
  evidenceFiles = [],
  audioBlob = null,
  extractedEntities = {}
) {
  const questions = [];
  const narrative = String(formData.narrative || '').trim();
  const category = formData.category || '';
  const effectiveTime = extractedEntities?.incidentTime || formData.incidentTime?.trim();
  const effectiveAccused = extractedEntities?.accusedDetails || formData.accusedDetails?.trim();

  if (!effectiveTime) {
    questions.push({
      id: 'q_time',
      question: 'What was the exact or approximate time when the incident happened?',
      placeholder: 'e.g. Between 7:15 PM and 7:30 PM',
    });
  }

  if (!effectiveAccused) {
    if (category === 'fraud') {
      questions.push({
        id: 'q_accused',
        question: 'Can you share the scammer’s UPI ID, phone number, bank account, or transaction reference (UTR)?',
        placeholder: 'e.g. UTR 4123987654, UPI xyz@okaxis, +91-98XXXXXXXX',
      });
    } else if (category === 'traffic') {
      questions.push({
        id: 'q_accused',
        question: 'Do you recall the vehicle registration number, colour/type, or direction it went?',
        placeholder: 'e.g. White Swift Dzire, partial plate DL-01-XX-4321',
      });
    } else {
      questions.push({
        id: 'q_accused',
        question: 'Do you know the suspect’s name, appearance, vehicle number, or any identifying clue?',
        placeholder: 'e.g. Name of person/entity, address, or any vehicle/contact clue',
      });
    }
  }

  if (evidenceFiles.length === 0 && !audioBlob && questions.length < 2) {
    questions.push({
      id: 'q_evidence',
      question: 'Do you have any screenshots, bills, medical reports, witnesses, or nearby CCTV cameras that recorded this?',
      placeholder: 'e.g. Hospital slip, photo, WhatsApp chat, or neighbour witness',
    });
  }

  if (narrative.length < 90 && questions.length < 2) {
    questions.push({
      id: 'q_sequence',
      question: 'Please briefly mention what happened right before and right after the incident.',
      placeholder: 'e.g. Informed 112 immediately or visited nearby clinic/hospital',
    });
  }

  return questions.slice(0, 2);
}

function inferOfflineUrgency(category, narrative, sections = []) {
  const cat = String(category || '').toLowerCase();
  const text = String(narrative || '').toLowerCase();
  if (cat === 'harassment' || cat === 'traffic' || cat === 'fraud') return 'High';
  if (
    /(snatch|robbery|weapon|knife|gun|fracture|blood|assault|accident|extortion|blackmail|threat|dog bite)/.test(
      text
    )
  ) {
    return 'High';
  }
  if (
    sections.some((s) =>
      ['304', '309', '318(4)', '117', '281', '74', '75', '78', '85', '291'].includes(
        s?.bnsSection || s?.bns || s
      )
    )
  ) {
    return 'High';
  }
  if (cat === 'theft' || cat === 'assault' || sections.some((s) => s?.cognizable)) {
    return 'Medium';
  }
  return 'Low';
}

function appendOfflineTriageComplaint(
  record,
  formData,
  selectedSections,
  narrativeText,
  useDemoScope = false
) {
  try {
    const existing = readTriageComplaints(useDemoScope);
    if (existing.some((c) => c.trackingId === record.trackingId)) return;

    const normalizedSections = (selectedSections || []).map((sec) =>
      typeof sec === 'object'
        ? {
            bns: sec.bnsSection || sec.bns || '',
            ipc: sec.ipcEquivalent || sec.ipc || 'BNS 2023',
            title: sec.title || '',
            cognizable: Boolean(sec.cognizable),
          }
        : { bns: String(sec), ipc: 'BNS 2023', title: `BNS ${sec}`, cognizable: true }
    );

    const evidenceNames = (formData?.evidenceFiles || []).map((f) =>
      typeof f === 'object' ? f.name || 'attachment' : String(f)
    );

    const triageEntry = {
      trackingId: record.trackingId,
      isDemo: false,
      citizenName: formData?.reporterName?.trim() || record.complainantName || 'Citizen Complainant',
      phone: formData?.reporterPhone?.trim() || 'Not provided',
      email: formData?.reporterEmail?.trim() || '',
      language: formData?.language || 'en',
      category: record.category || 'other',
      urgency: inferOfflineUrgency(record.category, narrativeText, normalizedSections),
      status: record.status || 'Submitted',
      currentStageIndex: record.currentStageIndex ?? 0,
      bnsSections: normalizedSections,
      narrative: narrativeText,
      evidenceFiles: evidenceNames,
      policeStation: record.policeStation,
      latestNote: record.officerNote,
      createdAt: record.submittedAt,
      updatedAt: record.lastUpdated,
    };

    writeTriageComplaints([triageEntry, ...existing], useDemoScope);
  } catch {
    return;
  }
}

function syncMediaUploadsInBackground(audioBlob, evidenceFiles, lang) {
  if (typeof FormData === 'undefined' || isOfflineDemoSession()) return;
  const authHeaders = getAuthHeaders();
  try {
    if (audioBlob) {
      const audioForm = new FormData();
      audioForm.append('audio', audioBlob, 'voice_statement.webm');
      audioForm.append('language', lang || 'hi-IN');
      fetch(`${API_BASE}/api/complaints/transcribe`, {
        method: 'POST',
        headers: authHeaders,
        body: audioForm,
      }).catch(() => {});
    }

    (evidenceFiles || []).slice(0, 5).forEach((item) => {
      if (item?.file) {
        const fileForm = new FormData();
        fileForm.append('file', item.file, item.name || 'evidence');
        fetch(`${API_BASE}/api/complaints/extract`, {
          method: 'POST',
          headers: authHeaders,
          body: fileForm,
        }).catch(() => {});
      }
    });
  } catch {
    return;
  }
}

function runOfflineAnalyze({ formData, audioBlob = null, evidenceFiles = [] }) {
  const narrative = formData?.narrative || '';
  const extractedEntities = extractUniversalEntitiesOffline(narrative, formData);
  const questions = buildContextualQuestions(
    formData,
    evidenceFiles,
    audioBlob,
    extractedEntities
  );
  const effectiveTime = extractedEntities.incidentTime || formData?.incidentTime?.trim();
  const effectiveAccused = extractedEntities.accusedDetails || formData?.accusedDetails?.trim();
  const needsFollowUp =
    questions.length > 0 &&
    (narrative.trim().length < 120 || !effectiveTime || !effectiveAccused);
  const detectedSections = detectBnsSections(narrative, formData?.category);

  return {
    sessionId: `LOCAL-${Date.now()}`,
    needsFollowUp,
    questions: needsFollowUp ? questions : [],
    refinedNarrative: buildRefinedNarrative(formData),
    formalStatement: '',
    extractedEntities,
    detectedSections,
    requiredDocuments: getRequiredDocumentsForCategory(formData?.category),
    needsDeepVerification: detectedSections.length === 0,
    classificationLabel: detectedSections.length === 0 ? PENDING_CLASSIFICATION_LABEL : '',
    offlineMode: true,
    aiUsed: false,
  };
}

export async function analyzeComplaint({
  formData,
  audioBlob = null,
  evidenceFiles = [],
  lang = 'en',
}) {
  if (isOfflineDemoSession()) {
    return runOfflineAnalyze({ formData, audioBlob, evidenceFiles });
  }

  try {
    const payload = {
      formData,
      lang,
      hasAudio: Boolean(audioBlob),
      evidenceCount: evidenceFiles.length,
      evidenceNames: evidenceFiles.map((f) => f.name || 'attachment'),
    };

    const data = await fetchWithTimeout(
      `${API_BASE}/api/complaints/analyze`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
      AI_TIMEOUT_MS
    );

    if (audioBlob || evidenceFiles.length > 0) {
      syncMediaUploadsInBackground(audioBlob, evidenceFiles, lang);
    }

    const aiSections = Array.isArray(data.detectedSections) ? data.detectedSections : [];
    const extractedEntities =
      data.extractedEntities || extractUniversalEntitiesOffline(formData?.narrative, formData);

    return {
      sessionId: data.sessionId || `SES-${Date.now()}`,
      needsFollowUp: Boolean(data.needsFollowUp),
      questions: Array.isArray(data.questions) ? data.questions.slice(0, 2) : [],
      refinedNarrative: data.refinedNarrative || buildRefinedNarrative(formData),
      formalStatement: data.aiUsed ? data.formalStatement || data.refinedNarrative || '' : '',
      extractedEntities,
      detectedSections: aiSections,
      requiredDocuments:
        Array.isArray(data.requiredDocuments) && data.requiredDocuments.length > 0
          ? data.requiredDocuments
          : getRequiredDocumentsForCategory(formData?.category),
      needsDeepVerification:
        typeof data.needsDeepVerification === 'boolean'
          ? data.needsDeepVerification
          : aiSections.length === 0,
      classificationLabel:
        data.classificationLabel ||
        (aiSections.length === 0 ? PENDING_CLASSIFICATION_LABEL : ''),
      detectedLanguage: data.detectedLanguage || 'English',
      offlineMode: false,
      aiUsed: Boolean(data.aiUsed),
    };
  } catch (err) {
    if (err?.isValidationError || err?.isAuthError) {
      throw err;
    }
    return runOfflineAnalyze({ formData, audioBlob, evidenceFiles });
  }
}

function runOfflineFollowUp({ sessionId, answers = {}, skipped = false, round = 1, formData }) {
  const mergedText = `${formData?.narrative || ''} ${Object.values(answers || {}).join(' ')}`;
  const refinedNarrative = buildRefinedNarrative(formData, skipped ? {} : answers);
  const extractedEntities = extractUniversalEntitiesOffline(mergedText, formData);
  const detectedSections = detectBnsSections(mergedText, formData?.category);

  const hasAnyAnswer = Object.values(answers || {}).some(
    (val) => String(val || '').trim().length > 0
  );

  const shouldAskRoundTwo = !skipped && round < 2 && !hasAnyAnswer;
  const roundTwoQuestions = shouldAskRoundTwo
    ? [
        {
          id: 'q_round2_loss',
          question:
            'Can you share any approximate financial loss, damaged item, or nearby landmark/CCTV location?',
          placeholder: 'e.g. Lost ₹18,500 via UPI / CCTV camera on opposite shop',
        },
      ]
    : [];

  return {
    sessionId: sessionId || `LOCAL-${Date.now()}`,
    needsFollowUp: shouldAskRoundTwo,
    questions: roundTwoQuestions,
    refinedNarrative,
    formalStatement: '',
    extractedEntities,
    detectedSections,
    requiredDocuments: getRequiredDocumentsForCategory(formData?.category),
    needsDeepVerification: detectedSections.length === 0,
    classificationLabel: detectedSections.length === 0 ? PENDING_CLASSIFICATION_LABEL : '',
    offlineMode: true,
    aiUsed: false,
  };
}

export async function submitFollowUp({
  sessionId,
  answers = {},
  skipped = false,
  round = 1,
  formData,
  lang = 'en',
}) {
  if (isOfflineDemoSession()) {
    return runOfflineFollowUp({ sessionId, answers, skipped, round, formData });
  }

  try {
    const data = await fetchWithTimeout(
      `${API_BASE}/api/complaints/followup`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          answers,
          skipped,
          round,
          formData,
          lang,
        }),
      },
      AI_TIMEOUT_MS
    );

    const forceProceed = Boolean(skipped) || round >= 2;
    const aiSections = Array.isArray(data.detectedSections) ? data.detectedSections : [];
    return {
      sessionId: data.sessionId || sessionId,
      needsFollowUp: forceProceed ? false : Boolean(data.needsFollowUp),
      questions: forceProceed ? [] : Array.isArray(data.questions) ? data.questions.slice(0, 2) : [],
      refinedNarrative: data.refinedNarrative || buildRefinedNarrative(formData, answers),
      formalStatement: data.aiUsed ? data.formalStatement || data.refinedNarrative || '' : '',
      extractedEntities: data.extractedEntities || formData?.extractedEntities || {},
      detectedSections: aiSections,
      requiredDocuments:
        Array.isArray(data.requiredDocuments) && data.requiredDocuments.length > 0
          ? data.requiredDocuments
          : formData?.requiredDocuments || getRequiredDocumentsForCategory(formData?.category),
      needsDeepVerification:
        typeof data.needsDeepVerification === 'boolean'
          ? data.needsDeepVerification
          : aiSections.length === 0,
      classificationLabel:
        data.classificationLabel ||
        (aiSections.length === 0 ? PENDING_CLASSIFICATION_LABEL : ''),
      offlineMode: false,
      aiUsed: Boolean(data.aiUsed),
    };
  } catch (err) {
    if (err?.isValidationError || err?.isAuthError) {
      throw err;
    }
    return runOfflineFollowUp({ sessionId, answers, skipped, round, formData });
  }
}

export async function verifyComplaintSummary({
  formData,
  summaryText = '',
  selectedSections = [],
  lang = 'en',
}) {
  if (isOfflineDemoSession()) {
    return buildLocalDeepVerification({ formData, summaryText, selectedSections });
  }

  try {
    const data = await fetchWithTimeout(
      `${API_BASE}/api/complaints/verify`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          formData,
          summaryText,
          selectedSections: selectedSections.map((s) => s.bnsSection || s),
          selectedSectionObjects: selectedSections,
          lang,
        }),
      },
      AI_TIMEOUT_MS
    );

    return {
      ...data,
      offlineMode: false,
    };
  } catch {
    return buildLocalDeepVerification({
      formData,
      summaryText,
      selectedSections,
    });
  }
}

function saveOfflineFinalizedComplaint({ formData, firText, selectedSections, lang }) {
  const randomNum = Math.floor(10000 + Math.random() * 90000);
  const trackingId = `CMP-2026-${randomNum}`;
  const timestamp = new Date().toISOString();
  const useDemoScope = isDemoSession();

  const resolvedPlace =
    formData?.extractedEntities?.placeOfOccurrence || formData?.location || '';
  const resolvedStation =
    formData?.policeStation?.trim() ||
    (resolvedPlace
      ? `Nearest Station — ${resolvedPlace}`
      : 'Central Zero-FIR Desk (Pending Routing)');

  const record = {
    found: true,
    trackingId,
    status: 'Submitted',
    currentStageIndex: 0,
    complainantName: formData?.reporterName || 'Citizen Complainant',
    category: formData?.category || 'other',
    policeStation: resolvedStation,
    officerNote:
      'Complaint registered and saved in NyayaAssist. Awaiting verification by the concerned police station (Thane).',
    lastUpdated: timestamp,
    submittedAt: timestamp,
    offlineOnly: true,
    bnsSections: selectedSections.map((s) => s.bnsSection || String(s)),
    narrativeSummary: (
      formData?.formalStatement ||
      formData?.refinedNarrative ||
      formData?.narrative ||
      firText ||
      ''
    ).slice(0, 220),
    steps: [
      {
        key: 'submitted',
        label: 'Submitted',
        timestamp: new Date(timestamp).toLocaleString('en-IN'),
        completed: true,
      },
      {
        key: 'verified',
        label: 'Verified by Thane',
        timestamp: 'Pending station verification',
        completed: false,
      },
      {
        key: 'investigation',
        label: 'Under Investigation',
        timestamp: 'Awaiting officer assignment',
        completed: false,
      },
    ],
  };

  saveStoredComplaint(record, useDemoScope);
  appendOfflineTriageComplaint(
    record,
    { ...formData, language: lang },
    selectedSections,
    formData?.formalStatement || formData?.refinedNarrative || formData?.narrative || firText || '',
    useDemoScope
  );

  if (useDemoScope) {
    appendDemoOfflineNotification({
      id: `NOTIF-DEMO-${Date.now()}`,
      user_id: 'demo-citizen-01',
      complaint_id: trackingId,
      event_type: 'COMPLAINT_SUBMITTED',
      title: `Complaint Submitted (${trackingId})`,
      message: `Queued for ${resolvedStation}. Switch to Demo SHO Admin to review.`,
      is_read: false,
      created_at: timestamp,
    });
  }

  return {
    trackingId,
    status: 'Submitted',
    audioUrl: null,
    timestamp,
    offlineMode: true,
  };
}

export async function finalizeComplaint({
  sessionId = null,
  formData,
  firText,
  selectedSections = [],
  lang = 'en',
}) {
  const effectiveLocation =
    formData?.extractedEntities?.placeOfOccurrence || formData?.location || '';
  const locValidation = validateMeaningfulAddress(
    effectiveLocation,
    'Place / Landmark'
  );
  if (!locValidation.isValid) {
    const err = new Error(locValidation.reason);
    err.isValidationError = true;
    err.status = 422;
    err.rejectionReason = locValidation.reason;
    throw err;
  }

  if (formData?.reporterAddress?.trim()) {
    const resAddrValidation = validateMeaningfulAddress(
      formData.reporterAddress,
      'Residential Address'
    );
    if (!resAddrValidation.isValid) {
      const err = new Error(resAddrValidation.reason);
      err.isValidationError = true;
      err.status = 422;
      err.rejectionReason = resAddrValidation.reason;
      throw err;
    }
  }

  const clientValidation = validateComplaintInput(
    formData?.narrative?.trim() || firText || formData?.refinedNarrative || ''
  );
  if (!clientValidation.isValid) {
    const err = new Error(clientValidation.rejectionReason);
    err.isValidationError = true;
    err.status = 422;
    err.rejectionReason = clientValidation.rejectionReason;
    throw err;
  }

  if (formData?.hasEditedFirText && firText) {
    const editedValidation = validateComplaintInput(firText);
    if (!editedValidation.isValid) {
      const err = new Error(editedValidation.rejectionReason);
      err.isValidationError = true;
      err.status = 422;
      err.rejectionReason = editedValidation.rejectionReason;
      throw err;
    }
  }

  if (isOfflineDemoSession()) {
    return saveOfflineFinalizedComplaint({ formData, firText, selectedSections, lang });
  }

  try {
    const data = await fetchWithTimeout(
      `${API_BASE}/api/complaints/finalize`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: sessionId || formData?.followUpSessionId || null,
          formData,
          firText,
          selectedSections: selectedSections.map((s) => s.bnsSection || s),
          selectedSectionObjects: selectedSections,
          lang,
        }),
      },
      AI_TIMEOUT_MS
    );

    const result = {
      trackingId: data.trackingId,
      status: data.status || 'Submitted',
      audioUrl: data.audioUrl || null,
      timestamp: data.timestamp || new Date().toISOString(),
      offlineMode: false,
    };

    const resolvedStation =
      formData?.policeStation?.trim() ||
      (effectiveLocation
        ? `Nearest Station — ${effectiveLocation}`
        : 'Central Zero-FIR Desk (Pending Routing)');

    saveStoredComplaint({
      found: true,
      trackingId: result.trackingId,
      status: result.status,
      currentStageIndex: 0,
      complainantName: formData?.reporterName || 'Citizen Complainant',
      category: formData?.category || 'other',
      policeStation: resolvedStation,
      officerNote:
        'Your complaint draft has been logged. Present this Tracking ID at your nearest police station or await SMS confirmation.',
      lastUpdated: result.timestamp,
      submittedAt: result.timestamp,
      bnsSections: selectedSections.map((s) => s.bnsSection || s),
      narrativeSummary: (
        formData?.formalStatement ||
        formData?.refinedNarrative ||
        formData?.narrative ||
        firText ||
        ''
      ).slice(0, 220),
    });

    return result;
  } catch (err) {
    if (err?.isValidationError || err?.isAuthError) {
      throw err;
    }
    return saveOfflineFinalizedComplaint({ formData, firText, selectedSections, lang });
  }
}

export async function fetchMyComplaints() {
  if (isOfflineDemoSession()) {
    return Object.values(readStoredComplaints()).filter((c) => !c?.isDeletedByUser);
  }
  try {
    const data = await fetchWithTimeout(
      `${API_BASE}/api/complaints`,
      { method: 'GET', cache: 'no-store' },
      STANDARD_TIMEOUT_MS
    );
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function removeStoredComplaint(trackingId) {
  if (typeof window === 'undefined' || !trackingId) return;
  const normalizedId = String(trackingId).trim().toUpperCase();
  const keys = [getTrackedStorageKey(), TRACKED_STORAGE_KEY, DEMO_TRACKED_STORAGE_KEY];
  keys.forEach((key) => {
    try {
      const raw = sessionStorage.getItem(key);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return;
      let changed = false;
      Object.keys(parsed).forEach((k) => {
        if (String(k).toUpperCase() === normalizedId) {
          delete parsed[k];
          changed = true;
        }
      });
      if (changed) {
        sessionStorage.setItem(key, JSON.stringify(parsed));
      }
    } catch {
      return;
    }
  });
}

function applyOfflineSoftDelete(trackingId, currentUser = null) {
  const normalizedId = String(trackingId || '').trim().toUpperCase();
  const now = new Date().toISOString();
  const stored = readStoredComplaints();
  const storedItem = Object.entries(stored).find(
    ([k]) => String(k).toUpperCase() === normalizedId
  )?.[1];

  removeStoredComplaint(normalizedId);

  const useDemoScope = isDemoSession();
  const triageList = readTriageComplaints(useDemoScope);
  let citizenName =
    storedItem?.complainantName ||
    storedItem?.citizenName ||
    currentUser?.fullName ||
    'Citizen';

  let foundInTriage = false;
  const nextTriage = triageList.map((item) => {
    if (String(item.trackingId || '').toUpperCase() !== normalizedId) {
      return item;
    }
    foundInTriage = true;
    citizenName = item.citizenName || citizenName;
    return {
      ...item,
      isDeletedByUser: true,
      deleted_by_user: true,
      deletedAt: now,
      updatedAt: now,
    };
  });

  if (!foundInTriage && storedItem) {
    nextTriage.unshift({
      trackingId: normalizedId,
      isDemo: false,
      isDeletedByUser: true,
      deleted_by_user: true,
      deletedAt: now,
      citizenName,
      phone: currentUser?.mobile || 'Not provided',
      email: '',
      language: 'en',
      category: storedItem.category || 'other',
      urgency: 'Medium',
      status: storedItem.status || 'Submitted',
      currentStageIndex: storedItem.currentStageIndex ?? 0,
      bnsSections: [],
      narrative: storedItem.narrativeSummary || '',
      evidenceFiles: [],
      policeStation: storedItem.policeStation || '',
      latestNote: storedItem.officerNote || '',
      createdAt: storedItem.submittedAt || now,
      updatedAt: now,
    });
  }

  writeTriageComplaints(nextTriage, useDemoScope);

  appendDemoOfflineNotification({
    id: `NOTIF-DEMO-${Date.now()}`,
    user_id: 'admin',
    complaint_id: normalizedId,
    tracking_id: normalizedId,
    event_type: 'user_deleted',
    type: 'user_deleted',
    title: `Complaint Deleted (${normalizedId})`,
    message: `${citizenName} deleted his/her complaint (${normalizedId}).`,
    is_read: false,
    created_at: now,
    timestamp: now,
  });

  return {
    ok: true,
    deletedTrackingId: normalizedId,
    isDeletedByUser: true,
    offlineMode: true,
  };
}

export async function softDeleteComplaint(trackingId, currentUser = null) {
  const normalizedId = String(trackingId || '').trim().toUpperCase();
  if (!normalizedId) {
    const err = new Error('Tracking ID is required.');
    err.status = 400;
    throw err;
  }

  if (isOfflineDemoSession()) {
    return applyOfflineSoftDelete(normalizedId, currentUser);
  }

  const stored = readStoredComplaints();
  const localMatch = Object.entries(stored).find(
    ([k]) => String(k).toUpperCase() === normalizedId
  )?.[1];
  if (localMatch?.offlineOnly) {
    return applyOfflineSoftDelete(normalizedId, currentUser);
  }

  const data = await fetchWithTimeout(
    `${API_BASE}/api/complaints/${encodeURIComponent(normalizedId)}/soft-delete`,
    { method: 'PATCH' },
    STANDARD_TIMEOUT_MS
  );
  removeStoredComplaint(normalizedId);
  return data;
}

export async function trackComplaint(trackingId) {
  const normalizedId = String(trackingId || '').trim().toUpperCase();
  if (!normalizedId) {
    return { found: false, trackingId: '' };
  }

  if (isOfflineDemoSession()) {
    const isAdmin = getStoredUser()?.role === 'admin';
    const stored = readStoredComplaints();
    if (stored[normalizedId] && (!stored[normalizedId].isDeletedByUser || isAdmin)) {
      return { ...stored[normalizedId], found: true, offlineMode: true };
    }
    const demoItem = readTriageComplaints(true).find(
      (c) => String(c.trackingId || '').toUpperCase() === normalizedId
    );
    if (demoItem && (!demoItem.isDeletedByUser || isAdmin)) {
      return {
        ...demoItem,
        found: true,
        officerNote: demoItem.latestNote,
        lastUpdated: demoItem.updatedAt,
        submittedAt: demoItem.createdAt,
        complainantName: demoItem.citizenName,
        bnsSections: (demoItem.bnsSections || []).map((s) => s.bns || s),
        narrativeSummary: String(demoItem.narrative || '').slice(0, 220),
        offlineMode: true,
      };
    }
    return { found: false, trackingId: normalizedId, offlineMode: true };
  }

  try {
    const data = await fetchWithTimeout(
      `${API_BASE}/api/complaints/track/${encodeURIComponent(normalizedId)}`,
      { method: 'GET', cache: 'no-store' },
      STANDARD_TIMEOUT_MS
    );
    return {
      ...data,
      found: data.found !== false,
      trackingId: data.trackingId || normalizedId,
      officerNote: data.officerNote || data.reviewRemarks || data.latestNote || '',
      offlineMode: false,
    };
  } catch (err) {
    if (err?.isAuthError || err?.isForbidden) {
      return {
        found: false,
        forbidden: true,
        trackingId: normalizedId,
        errorMessage:
          err.message || 'Access denied: you can only view your own complaints.',
      };
    }

    if (err?.status === 404) {
      return {
        found: false,
        trackingId: normalizedId,
        offlineMode: false,
      };
    }

    const isAdmin = getStoredUser()?.role === 'admin';
    const stored = readStoredComplaints();
    const localMatch = stored[normalizedId];

    if (localMatch && (!localMatch.isDeletedByUser || isAdmin)) {
      return {
        ...localMatch,
        found: true,
        offlineMode: true,
      };
    }

    return {
      found: false,
      trackingId: normalizedId,
      offlineMode: true,
    };
  }
}

export function clearTrackedComplaintsStorage() {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(TRACKED_STORAGE_KEY);
    sessionStorage.removeItem(DEMO_TRACKED_STORAGE_KEY);
    sessionStorage.removeItem(DEMO_PROFILE_STORAGE_KEY);
  } catch {
    return;
  }
}

function buildMaskedAadhaar(last4) {
  const digits = String(last4 || '').replace(/\D/g, '').slice(-4);
  return digits ? `XXXX-XXXX-${digits}` : 'XXXX-XXXX-XXXX';
}

function readOfflineDemoProfileExtras() {
  if (typeof window === 'undefined') {
    return { email: '', address: '', emergencyContact: '', preferredLanguage: '' };
  }
  try {
    const raw = sessionStorage.getItem(DEMO_PROFILE_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return {
      email: parsed?.email || '',
      address: parsed?.address || '',
      emergencyContact: parsed?.emergencyContact || '',
      preferredLanguage: parsed?.preferredLanguage || '',
    };
  } catch {
    return { email: '', address: '', emergencyContact: '', preferredLanguage: '' };
  }
}

export async function fetchUserProfile() {
  if (isOfflineDemoSession()) {
    const user = getStoredUser() || {};
    const extras = readOfflineDemoProfileExtras();
    const last4 = String(user.aadhaarLast4 || '').replace(/\D/g, '').slice(-4);
    return {
      id: user.id || 'demo-citizen-01',
      userCode: user.userCode || 'DEMO-CITIZEN-01',
      fullName: user.fullName || 'Aarav Sharma',
      verifiedDob: user.verifiedDob || '15/08/1998',
      dob: user.verifiedDob || '15/08/1998',
      mobile: user.mobile || '',
      aadhaarLast4: last4,
      maskedAadhaar: buildMaskedAadhaar(last4),
      ...extras,
      role: user.role || 'user',
      isVerified: Boolean(user.isVerified ?? true),
      isDemo: true,
      offlineMode: true,
    };
  }

  return fetchWithTimeout(
    `${API_BASE}/api/user/profile`,
    { method: 'GET', cache: 'no-store' },
    STANDARD_TIMEOUT_MS
  );
}

export async function updateUserProfile(payload = {}) {
  const body = {
    email: String(payload.email || '').trim(),
    address: String(payload.address || '').trim(),
    emergencyContact: String(payload.emergencyContact || '').trim(),
    preferredLanguage: String(payload.preferredLanguage || '').trim(),
  };

  if (isOfflineDemoSession()) {
    if (body.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(body.email)) {
      const err = new Error('Please enter a valid email address.');
      err.status = 422;
      err.isValidationError = true;
      throw err;
    }
    if (body.emergencyContact) {
      const digits = body.emergencyContact.replace(/\D/g, '');
      if (/[A-Za-z]/.test(body.emergencyContact) || digits.length < 10 || digits.length > 15) {
        const err = new Error('Please enter a valid 10-digit emergency contact number.');
        err.status = 422;
        err.isValidationError = true;
        throw err;
      }
    }
    try {
      sessionStorage.setItem(DEMO_PROFILE_STORAGE_KEY, JSON.stringify(body));
    } catch {
      void 0;
    }
    const profile = await fetchUserProfile();
    return { ok: true, profile, offlineMode: true };
  }

  return fetchWithTimeout(
    `${API_BASE}/api/user/profile`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify(body),
    },
    STANDARD_TIMEOUT_MS
  );
}

export async function deleteUserAccount() {
  if (isOfflineDemoSession()) {
    clearTrackedComplaintsStorage();
    return { ok: true, offlineMode: true };
  }

  const data = await fetchWithTimeout(
    `${API_BASE}/api/user/account`,
    { method: 'DELETE', cache: 'no-store' },
    STANDARD_TIMEOUT_MS
  );
  clearTrackedComplaintsStorage();
  return data;
}
