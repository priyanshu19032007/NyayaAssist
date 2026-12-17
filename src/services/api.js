import { detectBnsSections } from '../data/bnsDatabase.js';

export const API_BASE =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) ||
  'http://localhost:8000';
const REQUEST_TIMEOUT_MS = 5000;
const TRACKED_STORAGE_KEY = 'nyaya_tracked_complaints';

const DEMO_RECORDS = {
  'CMP-2026-00123': {
    found: true,
    trackingId: 'CMP-2026-00123',
    status: 'Under Investigation',
    currentStageIndex: 2, // 0: Submitted, 1: Verified by Thane, 2: Under Investigation
    complainantName: 'Anita Deshmukh',
    category: 'theft',
    policeStation: 'Connaught Place Police Station, New Delhi',
    officerNote:
      'Zero-FIR verified by Thane SHO. Investigating Officer SI R. K. Verma assigned and reviewing Metro Gate CCTV footage.',
    lastUpdated: '2026-12-16T14:20:00.000Z',
    submittedAt: '2026-12-16T09:15:00.000Z',
    bnsSections: ['304', '303(2)'],
    narrativeSummary:
      'Two unidentified riders snatched a mobile phone near Rajiv Chowk Metro Gate No. 4 around 7:45 PM.',
    steps: [
      {
        key: 'submitted',
        label: 'Submitted',
        timestamp: '16 Dec 2026, 02:45 PM IST',
        completed: true,
      },
      {
        key: 'verified',
        label: 'Verified by Thane',
        timestamp: '16 Dec 2026, 05:10 PM IST',
        completed: true,
      },
      {
        key: 'investigation',
        label: 'Under Investigation',
        timestamp: '16 Dec 2026, 07:50 PM IST',
        completed: true,
      },
    ],
  },
};

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`API HTTP ${response.status}`);
    }
    return await response.json();
  } finally {
    clearTimeout(timeoutId);
  }
}

function readStoredComplaints() {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(TRACKED_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveStoredComplaint(record) {
  if (typeof window === 'undefined' || !record?.trackingId) return;
  try {
    const existing = readStoredComplaints();
    existing[record.trackingId] = record;
    localStorage.setItem(TRACKED_STORAGE_KEY, JSON.stringify(existing));
  } catch {
    // Ignore storage failures cleanly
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

function buildContextualQuestions(formData = {}, evidenceFiles = [], audioBlob = null) {
  const questions = [];
  const narrative = String(formData.narrative || '').trim();
  const category = formData.category || '';

  if (!formData.incidentTime?.trim()) {
    questions.push({
      id: 'q_time',
      question: 'What was the exact or approximate time when the incident happened?',
      placeholder: 'e.g. Between 7:15 PM and 7:30 PM',
    });
  }

  if (!formData.accusedDetails?.trim()) {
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
        placeholder: 'e.g. Two men on a black Pulsar bike wearing dark jackets',
      });
    }
  }

  if (evidenceFiles.length === 0 && !audioBlob && questions.length < 2) {
    if (category === 'theft') {
      questions.push({
        id: 'q_evidence',
        question: 'What is the approximate value of lost items, and are there CCTV cameras or bills/IMEI numbers available?',
        placeholder: 'e.g. Phone worth ₹24,000, IMEI available, metro gate CCTV nearby',
      });
    } else {
      questions.push({
        id: 'q_evidence',
        question: 'Do you have any screenshots, medical reports, witnesses, or nearby CCTV cameras that recorded this?',
        placeholder: 'e.g. Payment screenshot saved, shop CCTV right across the street',
      });
    }
  }

  if (narrative.length < 90 && questions.length < 2) {
    questions.push({
      id: 'q_sequence',
      question: 'Please briefly mention what happened right before and right after the incident.',
      placeholder: 'e.g. I tried calling 112 immediately and informed the nearby security guard',
    });
  }

  return questions.slice(0, 2);
}

/**
 * Step 2 -> Analyze complaint narrative, audio, and attachments.
 * Falls back silently to local BNS analysis + contextual follow-ups when offline.
 */
export async function analyzeComplaint({
  formData,
  audioBlob = null,
  evidenceFiles = [],
  lang = 'en',
}) {
  try {
    const payload = {
      formData,
      lang,
      hasAudio: Boolean(audioBlob),
      evidenceCount: evidenceFiles.length,
      evidenceNames: evidenceFiles.map((f) => f.name || 'attachment'),
    };

    const data = await fetchWithTimeout(`${API_BASE}/api/complaints/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    return {
      sessionId: data.sessionId || `SES-${Date.now()}`,
      needsFollowUp: Boolean(data.needsFollowUp),
      questions: Array.isArray(data.questions) ? data.questions.slice(0, 2) : [],
      refinedNarrative: data.refinedNarrative || buildRefinedNarrative(formData),
      detectedSections:
        Array.isArray(data.detectedSections) && data.detectedSections.length > 0
          ? data.detectedSections
          : detectBnsSections(formData?.narrative, formData?.category),
      offlineMode: false,
    };
  } catch {
    const questions = buildContextualQuestions(formData, evidenceFiles, audioBlob);
    const narrativeLength = String(formData?.narrative || '').trim().length;
    const needsFollowUp =
      questions.length > 0 &&
      (narrativeLength < 140 || !formData?.incidentTime?.trim() || !formData?.accusedDetails?.trim());

    const detectedSections = detectBnsSections(formData?.narrative, formData?.category);

    return {
      sessionId: `LOCAL-${Date.now()}`,
      needsFollowUp,
      questions: needsFollowUp ? questions : [],
      refinedNarrative: buildRefinedNarrative(formData),
      detectedSections,
      offlineMode: true,
    };
  }
}

/**
 * Follow-up clarification submission (supports max 2 rounds; always advances on Skip or round 2).
 */
export async function submitFollowUp({
  sessionId,
  answers = {},
  skipped = false,
  round = 1,
  formData,
  lang = 'en',
}) {
  try {
    const data = await fetchWithTimeout(`${API_BASE}/api/complaints/followup`, {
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
    });

    const forceProceed = Boolean(skipped) || round >= 2;
    return {
      sessionId: data.sessionId || sessionId,
      needsFollowUp: forceProceed ? false : Boolean(data.needsFollowUp),
      questions: forceProceed ? [] : Array.isArray(data.questions) ? data.questions.slice(0, 2) : [],
      refinedNarrative: data.refinedNarrative || buildRefinedNarrative(formData, answers),
      detectedSections:
        Array.isArray(data.detectedSections) && data.detectedSections.length > 0
          ? data.detectedSections
          : detectBnsSections(
              `${formData?.narrative || ''} ${Object.values(answers || {}).join(' ')}`,
              formData?.category
            ),
      offlineMode: false,
    };
  } catch {
    const mergedText = `${formData?.narrative || ''} ${Object.values(answers || {}).join(' ')}`;
    const refinedNarrative = buildRefinedNarrative(formData, skipped ? {} : answers);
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
            placeholder: 'e.g. Lost ₹18,500 via UPI / CCTV camera on opposite medical store',
          },
        ]
      : [];

    return {
      sessionId: sessionId || `LOCAL-${Date.now()}`,
      needsFollowUp: shouldAskRoundTwo,
      questions: roundTwoQuestions,
      refinedNarrative,
      detectedSections,
      offlineMode: true,
    };
  }
}

/**
 * Step 3 -> Finalize complaint and generate official Tracking ID.
 * Saves offline submissions in localStorage so Track Status immediately works.
 */
export async function finalizeComplaint({
  formData,
  firText,
  selectedSections = [],
  lang = 'en',
}) {
  try {
    const data = await fetchWithTimeout(`${API_BASE}/api/complaints/finalize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        formData,
        firText,
        selectedSections: selectedSections.map((s) => s.bnsSection || s),
        lang,
      }),
    });

    const result = {
      trackingId: data.trackingId,
      status: data.status || 'Submitted',
      audioUrl: data.audioUrl || null,
      timestamp: data.timestamp || new Date().toISOString(),
      offlineMode: false,
    };

    saveStoredComplaint({
      found: true,
      trackingId: result.trackingId,
      status: result.status,
      currentStageIndex: 0,
      complainantName: formData?.reporterName || 'Citizen Complainant',
      category: formData?.category || 'theft',
      policeStation: 'Pending Zero-FIR Jurisdiction Routing',
      officerNote:
        'Your complaint draft has been logged. Present this Tracking ID at your nearest police station or await SMS confirmation.',
      lastUpdated: result.timestamp,
      submittedAt: result.timestamp,
      bnsSections: selectedSections.map((s) => s.bnsSection || s),
      narrativeSummary: (formData?.narrative || firText || '').slice(0, 220),
    });

    return result;
  } catch {
    const randomNum = Math.floor(10000 + Math.random() * 90000);
    const trackingId = `CMP-2026-${randomNum}`;
    const timestamp = new Date().toISOString();

    const record = {
      found: true,
      trackingId,
      status: 'Submitted',
      currentStageIndex: 0, // Stage 0: Submitted (next: Verified by Thane)
      complainantName: formData?.reporterName || 'Citizen Complainant',
      category: formData?.category || 'other',
      policeStation:
        formData?.policeStation?.trim() ||
        (formData?.location
          ? `Nearest Station — ${formData.location}`
          : 'Central Zero-FIR Desk (Pending Routing)'),
      officerNote:
        'Complaint registered and saved in NyayaAssist. Awaiting verification by the concerned police station (Thane).',
      lastUpdated: timestamp,
      submittedAt: timestamp,
      bnsSections: selectedSections.map((s) => s.bnsSection || String(s)),
      narrativeSummary: (formData?.narrative || firText || '').slice(0, 220),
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

    saveStoredComplaint(record);

    return {
      trackingId,
      status: 'Submitted',
      audioUrl: null,
      timestamp,
      offlineMode: true,
    };
  }
}

/**
 * Track complaint status by Tracking ID.
 * Recognizes localStorage submissions + built-in demo ID CMP-2026-00123.
 */
export async function trackComplaint(trackingId) {
  const normalizedId = String(trackingId || '').trim().toUpperCase();
  if (!normalizedId) {
    return { found: false, trackingId: '' };
  }

  try {
    const data = await fetchWithTimeout(
      `${API_BASE}/api/complaints/track/${encodeURIComponent(normalizedId)}`,
      { method: 'GET' }
    );
    return {
      ...data,
      found: data.found !== false,
      trackingId: data.trackingId || normalizedId,
      offlineMode: false,
    };
  } catch {
    if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
      try {
        const rawTriage = localStorage.getItem('nyaya_triage_complaints_v1');
        if (rawTriage) {
          const parsedTriage = JSON.parse(rawTriage);
          if (Array.isArray(parsedTriage)) {
            const triageMatch = parsedTriage.find(
              (item) =>
                String(item?.trackingId || '').trim().toUpperCase() === normalizedId
            );
            if (triageMatch) {
              return {
                found: true,
                trackingId: triageMatch.trackingId,
                status: triageMatch.status,
                currentStageIndex: triageMatch.currentStageIndex,
                complainantName: triageMatch.citizenName,
                category: triageMatch.category,
                policeStation: triageMatch.policeStation,
                officerNote: triageMatch.latestNote,
                lastUpdated: triageMatch.updatedAt,
                submittedAt: triageMatch.createdAt,
                bnsSections: (triageMatch.bnsSections || []).map((s) => s.bns || s),
                narrativeSummary: (triageMatch.narrative || '').slice(0, 220),
                offlineMode: true,
              };
            }
          }
        }
      } catch {
        // Ignore triage storage parse errors
      }
    }

    const stored = readStoredComplaints();
    const localMatch = stored[normalizedId] || DEMO_RECORDS[normalizedId];

    if (localMatch) {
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

/**
 * Helper to list locally saved tracking IDs for quick one-click lookup in Track Status view.
 */
export function getRecentTrackedIds() {
  const stored = readStoredComplaints();
  const list = Object.values(stored)
    .sort((a, b) => new Date(b.submittedAt || 0) - new Date(a.submittedAt || 0))
    .slice(0, 5)
    .map((item) => ({
      trackingId: item.trackingId,
      status: item.status,
      submittedAt: item.submittedAt,
    }));
  return list;
}
