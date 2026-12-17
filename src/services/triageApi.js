import {
  readTriageComplaints,
  writeTriageComplaints,
} from '../data/mockComplaints.js';
import { getAuthHeaders } from './authService.js';

const API_BASE =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) ||
  'http://localhost:8000';
const REQUEST_TIMEOUT_MS = 5000;
const ALERTS_STORAGE_KEY = 'nyaya_sns_alerts_v1';

const URGENCY_WEIGHT = {
  High: 3,
  Medium: 2,
  Low: 1,
};

const SEED_ALERTS = [
  {
    id: 'SNS-1002',
    trackingId: 'CMP-2026-00127',
    citizenName: 'Suresh Patel',
    channels: ['SMS', 'Email'],
    phone: '9898112233',
    email: 'suresh.patel@example.in',
    status: 'Under Investigation',
    policeStation: 'Navrangpura Police Station, Ahmedabad',
    message:
      'NyayaAssist Update: Your complaint CMP-2026-00127 is now Under Investigation at Navrangpura Police Station, Ahmedabad.',
    timestamp: '2026-12-16T11:20:00.000Z',
  },
  {
    id: 'SNS-1001',
    trackingId: 'CMP-2026-00125',
    citizenName: 'Kavita Sharma',
    channels: ['SMS', 'Email'],
    phone: '9876501234',
    email: 'kavita.sharma@example.in',
    status: 'Verified by Thane',
    policeStation: 'Shivajinagar Police Station, Pune',
    message:
      'NyayaAssist Update: Your complaint CMP-2026-00125 has been Verified by Thane at Shivajinagar Police Station, Pune.',
    timestamp: '2026-12-17T06:45:00.000Z',
  },
];

async function fetchJsonWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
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
      const err = new Error(`HTTP ${response.status}`);
      err.status = response.status;
      if (response.status === 401 || response.status === 403) {
        err.isAuthError = true;
      }
      throw err;
    }
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

export function sortComplaintsByPriority(list = []) {
  return [...list].sort((a, b) => {
    const demoDiff = (a.isDemo ? 1 : 0) - (b.isDemo ? 1 : 0);
    if (demoDiff !== 0) return demoDiff;
    const weightDiff =
      (URGENCY_WEIGHT[b.urgency] || 0) - (URGENCY_WEIGHT[a.urgency] || 0);
    if (weightDiff !== 0) return weightDiff;
    return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
  });
}

function readLocalAlerts() {
  if (typeof window === 'undefined') return [...SEED_ALERTS];
  try {
    const raw = localStorage.getItem(ALERTS_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(ALERTS_STORAGE_KEY, JSON.stringify(SEED_ALERTS));
      return [...SEED_ALERTS];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [...SEED_ALERTS];
  } catch {
    return [...SEED_ALERTS];
  }
}

function appendLocalAlert(alertEntry) {
  if (typeof window === 'undefined') return [alertEntry];
  const existing = readLocalAlerts();
  const updated = [alertEntry, ...existing].slice(0, 50);
  try {
    localStorage.setItem(ALERTS_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage errors
  }
  return updated;
}

/**
 * Fetch triage complaints from FastAPI or offline localStorage/mock fallback.
 * Auto-sorts High -> Medium -> Low urgency, then newest createdAt.
 */
export async function fetchComplaints() {
  try {
    const data = await fetchJsonWithTimeout(`${API_BASE}/api/admin/complaints`, {
      method: 'GET',
    });
    const list = Array.isArray(data)
      ? data
      : Array.isArray(data?.complaints)
      ? data.complaints
      : [];
    return sortComplaintsByPriority(list);
  } catch (err) {
    if (err?.isAuthError) {
      throw err;
    }
    return sortComplaintsByPriority(readTriageComplaints());
  }
}

export async function updateComplaintStatus(trackingId, payload) {
  const body = {
    status: payload.status,
    currentStageIndex: payload.currentStageIndex,
    policeStation: payload.policeStation,
    officerNote: payload.officerNote,
    reviewRemarks: payload.reviewRemarks ?? payload.officerNote,
    notifyChannel: payload.notifyChannel || ['sms', 'email'],
  };

  try {
    const data = await fetchJsonWithTimeout(
      `${API_BASE}/api/admin/complaints/${encodeURIComponent(trackingId)}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }
    );
    return {
      ok: true,
      complaint: data.complaint || data,
      offlineMode: false,
    };
  } catch (err) {
    if (err?.isAuthError) {
      throw err;
    }
    const now = new Date().toISOString();
    const current = readTriageComplaints();
    let updatedItem = null;

    const nextList = current.map((item) => {
      if (String(item.trackingId || '').toUpperCase() !== String(trackingId || '').toUpperCase()) {
        return item;
      }
      updatedItem = {
        ...item,
        status: body.status,
        currentStageIndex: body.currentStageIndex,
        policeStation: body.policeStation || item.policeStation,
        latestNote: body.officerNote ?? item.latestNote,
        updatedAt: now,
      };
      return updatedItem;
    });

    writeTriageComplaints(nextList);

    try {
      const rawTracked = localStorage.getItem('nyaya_tracked_complaints');
      if (rawTracked && updatedItem) {
        const trackedMap = JSON.parse(rawTracked);
        if (trackedMap && trackedMap[updatedItem.trackingId]) {
          trackedMap[updatedItem.trackingId] = {
            ...trackedMap[updatedItem.trackingId],
            status: updatedItem.status,
            currentStageIndex: updatedItem.currentStageIndex,
            policeStation: updatedItem.policeStation,
            officerNote: updatedItem.latestNote,
            lastUpdated: now,
          };
          localStorage.setItem('nyaya_tracked_complaints', JSON.stringify(trackedMap));
        }
      }
    } catch {
      // Ignore secondary cache sync errors cleanly
    }

    const newAlert = {
      id: `SNS-${Math.floor(1000 + Math.random() * 9000)}`,
      trackingId,
      citizenName: updatedItem?.citizenName || 'Citizen',
      channels: ['SMS', 'Email'],
      phone: updatedItem?.phone || '',
      email: updatedItem?.email || '',
      status: body.status,
      policeStation: updatedItem?.policeStation || body.policeStation || '',
      message: `NyayaAssist Update: Your complaint ${trackingId} is now "${body.status}" (${
        updatedItem?.policeStation || 'Police Station'
      }).`,
      timestamp: now,
    };

    appendLocalAlert(newAlert);

    return {
      ok: true,
      complaint: updatedItem,
      alert: newAlert,
      offlineMode: true,
    };
  }
}

export async function deleteComplaintRecord(trackingId) {
  try {
    return await fetchJsonWithTimeout(
      `${API_BASE}/api/complaints/${encodeURIComponent(trackingId)}`,
      { method: 'DELETE' }
    );
  } catch (err) {
    if (err?.isAuthError) {
      throw err;
    }
    const target = String(trackingId || '').toUpperCase();
    const current = readTriageComplaints();
    const nextList = current.filter(
      (item) => String(item.trackingId || '').toUpperCase() !== target
    );
    writeTriageComplaints(nextList);

    try {
      const rawTracked = localStorage.getItem('nyaya_tracked_complaints');
      if (rawTracked) {
        const trackedMap = JSON.parse(rawTracked);
        if (trackedMap && trackedMap[trackingId]) {
          delete trackedMap[trackingId];
          localStorage.setItem('nyaya_tracked_complaints', JSON.stringify(trackedMap));
        }
      }
    } catch {
      // Ignore cache sync cleanup error
    }

    return { ok: true, deletedTrackingId: trackingId, offlineMode: true };
  }
}

/**
 * Fetch dispatched Amazon SNS alert logs.
 */
export async function fetchAlertLogs() {
  try {
    const data = await fetchJsonWithTimeout(`${API_BASE}/api/alerts/logs`, {
      method: 'GET',
    });
    return Array.isArray(data)
      ? data
      : Array.isArray(data?.logs)
      ? data.logs
      : [];
  } catch (err) {
    if (err?.isAuthError) {
      throw err;
    }
    return readLocalAlerts();
  }
}
