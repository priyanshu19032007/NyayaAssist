import {
  readTriageComplaints,
  writeTriageComplaints,
} from '../data/mockComplaints.js';
import {
  API_BASE,
  appendDemoOfflineNotification,
  getAuthHeaders,
  isDemoSession,
  isOfflineDemoSession,
} from './authService.js';

const REQUEST_TIMEOUT_MS = 8000;
const ALERTS_STORAGE_KEY = 'nyaya_sns_alerts_v1';
const DEMO_ALERTS_STORAGE_KEY = 'nyaya_demo_sns_alerts_v1';
const TRACKED_STORAGE_KEY = 'nyaya_tracked_complaints';
const DEMO_TRACKED_STORAGE_KEY = 'nyaya_demo_tracked_complaints_v1';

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

function sortComplaintsByPriority(list = []) {
  return [...list].sort((a, b) => {
    const demoDiff = (a.isDemo ? 1 : 0) - (b.isDemo ? 1 : 0);
    if (demoDiff !== 0) return demoDiff;
    const weightDiff =
      (URGENCY_WEIGHT[b.urgency] || 0) - (URGENCY_WEIGHT[a.urgency] || 0);
    if (weightDiff !== 0) return weightDiff;
    return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
  });
}

function getAlertStorageKey(useDemoScope = false) {
  return useDemoScope ? DEMO_ALERTS_STORAGE_KEY : ALERTS_STORAGE_KEY;
}

function getTrackedStorageKey(useDemoScope = false) {
  return useDemoScope ? DEMO_TRACKED_STORAGE_KEY : TRACKED_STORAGE_KEY;
}

function readLocalAlerts(useDemoScope = false) {
  if (typeof window === 'undefined') return [...SEED_ALERTS];
  const key = getAlertStorageKey(useDemoScope);
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) {
      sessionStorage.setItem(key, JSON.stringify(SEED_ALERTS));
      return [...SEED_ALERTS];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [...SEED_ALERTS];
  } catch {
    return [...SEED_ALERTS];
  }
}

function appendLocalAlert(alertEntry, useDemoScope = false) {
  if (typeof window === 'undefined') return [alertEntry];
  const existing = readLocalAlerts(useDemoScope);
  const updated = [alertEntry, ...existing].slice(0, 50);
  try {
    sessionStorage.setItem(getAlertStorageKey(useDemoScope), JSON.stringify(updated));
  } catch {
    return updated;
  }
  return updated;
}

export async function fetchComplaints() {
  const useDemoScope = isDemoSession();
  if (isOfflineDemoSession()) {
    return sortComplaintsByPriority(readTriageComplaints(true));
  }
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
    return sortComplaintsByPriority(readTriageComplaints(useDemoScope));
  }
}

function applyOfflineStatusUpdate(trackingId, body, useDemoScope) {
  const now = new Date().toISOString();
  const current = readTriageComplaints(useDemoScope);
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

  writeTriageComplaints(nextList, useDemoScope);

  try {
    const tKey = getTrackedStorageKey(useDemoScope);
    const rawTracked = sessionStorage.getItem(tKey);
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
        sessionStorage.setItem(tKey, JSON.stringify(trackedMap));
      }
    }
  } catch {
    void 0;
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

  appendLocalAlert(newAlert, useDemoScope);
  if (useDemoScope) {
    appendDemoOfflineNotification({
      id: `NOTIF-DEMO-${Date.now()}`,
      user_id: 'demo-citizen-01',
      complaint_id: trackingId,
      event_type: 'COMPLAINT_REVIEWED',
      title: `Status Updated: ${body.status} (${trackingId})`,
      message: `Remark: ${updatedItem?.latestNote || 'Updated by Demo SHO.'}`,
      is_read: false,
      created_at: now,
    });
  }

  return {
    ok: true,
    complaint: updatedItem,
    alert: newAlert,
    offlineMode: true,
  };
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
  const useDemoScope = isDemoSession();

  if (isOfflineDemoSession()) {
    return applyOfflineStatusUpdate(trackingId, body, true);
  }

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
    return applyOfflineStatusUpdate(trackingId, body, useDemoScope);
  }
}

export async function deleteComplaintRecord(trackingId) {
  const useDemoScope = isDemoSession();
  const deleteLocal = () => {
    const target = String(trackingId || '').toUpperCase();
    const current = readTriageComplaints(useDemoScope);
    const nextList = current.filter(
      (item) => String(item.trackingId || '').toUpperCase() !== target
    );
    writeTriageComplaints(nextList, useDemoScope);

    try {
      const tKey = getTrackedStorageKey(useDemoScope);
      const rawTracked = sessionStorage.getItem(tKey);
      if (rawTracked) {
        const trackedMap = JSON.parse(rawTracked);
        if (trackedMap && trackedMap[trackingId]) {
          delete trackedMap[trackingId];
          sessionStorage.setItem(tKey, JSON.stringify(trackedMap));
        }
      }
    } catch {
      void 0;
    }

    return { ok: true, deletedTrackingId: trackingId, offlineMode: true };
  };

  if (isOfflineDemoSession()) {
    return deleteLocal();
  }

  try {
    return await fetchJsonWithTimeout(
      `${API_BASE}/api/complaints/${encodeURIComponent(trackingId)}`,
      { method: 'DELETE' }
    );
  } catch (err) {
    if (err?.isAuthError) {
      throw err;
    }
    return deleteLocal();
  }
}

export async function fetchAlertLogs() {
  const useDemoScope = isDemoSession();
  if (isOfflineDemoSession()) {
    return readLocalAlerts(true);
  }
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
    return readLocalAlerts(useDemoScope);
  }
}
