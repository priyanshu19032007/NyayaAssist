const DEFAULT_API_BASE =
  typeof window !== 'undefined' &&
  window.location.hostname !== 'localhost' &&
  window.location.hostname !== '127.0.0.1'
    ? ''
    : 'http://localhost:8000';

export const API_BASE =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) ||
  DEFAULT_API_BASE;

const TOKEN_STORAGE_KEY = 'nyaya_auth_token_v1';
const USER_STORAGE_KEY = 'nyaya_auth_user_v1';
const DEMO_OFFLINE_USER_KEY = 'nyaya_demo_offline_user_v1';
const DEMO_NOTIFS_STORAGE_KEY = 'nyaya_demo_notifications_v1';
const DEMO_LOGIN_TIMEOUT_MS = 15000;

function buildOfflineDemoUser(role) {
  if (role === 'admin') {
    return {
      id: 'demo-sho-01',
      userCode: 'DEMO-SHO-01',
      mobile: '',
      fullName: 'Demo SHO Officer',
      verifiedDob: '15/08/1990',
      aadhaarLast4: '0002',
      role: 'admin',
      isVerified: true,
      isDemo: true,
      demoOffline: true,
    };
  }
  return {
    id: 'demo-citizen-01',
    userCode: 'DEMO-CITIZEN-01',
    mobile: '',
    fullName: 'Aarav Sharma',
    verifiedDob: '15/08/1998',
    aadhaarLast4: '5676',
    role: 'user',
    isVerified: true,
    isDemo: true,
    demoOffline: true,
  };
}

function readFromStorage(key) {
  if (typeof window === 'undefined') return '';
  try {
    return localStorage.getItem(key) || sessionStorage.getItem(key) || '';
  } catch {
    return '';
  }
}

function getAuthToken() {
  return readFromStorage(TOKEN_STORAGE_KEY);
}

export function getStoredUser() {
  const token = getAuthToken();
  const raw = readFromStorage(USER_STORAGE_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && (token || !parsed.demoOffline)) {
        return parsed;
      }
    } catch {
      void 0;
    }
  }
  if (!token) {
    const demoOfflineRaw = readFromStorage(DEMO_OFFLINE_USER_KEY);
    if (demoOfflineRaw) {
      try {
        return JSON.parse(demoOfflineRaw);
      } catch {
        return null;
      }
    }
  }
  return null;
}

export function isOfflineDemoSession() {
  if (getAuthToken()) return false;
  return Boolean(getStoredUser()?.demoOffline);
}

export function isDemoSession() {
  return Boolean(getStoredUser()?.isDemo);
}

function isTokenInLocalStorage() {
  if (typeof window === 'undefined') return true;
  try {
    if (localStorage.getItem(TOKEN_STORAGE_KEY)) return true;
    if (sessionStorage.getItem(TOKEN_STORAGE_KEY)) return false;
  } catch {
    return true;
  }
  return true;
}

function setAuthSession({ accessToken, user, rememberMe = true }) {
  if (typeof window === 'undefined') return;
  try {
    const targetStorage = rememberMe ? localStorage : sessionStorage;
    const otherStorage = rememberMe ? sessionStorage : localStorage;

    otherStorage.removeItem(TOKEN_STORAGE_KEY);
    otherStorage.removeItem(USER_STORAGE_KEY);
    localStorage.removeItem(DEMO_OFFLINE_USER_KEY);
    sessionStorage.removeItem(DEMO_OFFLINE_USER_KEY);

    if (accessToken) {
      targetStorage.setItem(TOKEN_STORAGE_KEY, accessToken);
    }
    if (user) {
      targetStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    }
  } catch {
    return;
  }
}

export function clearAuthSession() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
    localStorage.removeItem(DEMO_OFFLINE_USER_KEY);
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    sessionStorage.removeItem(USER_STORAGE_KEY);
    sessionStorage.removeItem(DEMO_OFFLINE_USER_KEY);
  } catch {
    return;
  }
}

export function getAuthHeaders() {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

const OTP_REQUEST_TIMEOUT_MS = 15000;

async function parseErrorMessage(response, fallbackMsg) {
  let body = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  const detailMsg =
    typeof body?.detail === 'string'
      ? body.detail
      : Array.isArray(body?.detail)
      ? body.detail.find((item) => item?.msg)?.msg
      : body?.detail?.rejection_reason;
  const msg =
    body?.rejection_reason ||
    detailMsg ||
    body?.message ||
    fallbackMsg;
  const err = new Error(msg);
  err.status = response.status;
  return err;
}

async function postOtpRequest(endpointPath, payload, fallbackMsg) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), OTP_REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_BASE}${endpointPath}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!response.ok) {
      throw await parseErrorMessage(response, fallbackMsg);
    }
    let data = null;
    try {
      data = await response.json();
    } catch {
      throw new Error('Unexpected response from verification server. Please try again.');
    }
    if (!data || data.ok === false) {
      throw new Error(data?.detail || data?.message || fallbackMsg);
    }
    return data;
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error('Verification server timed out. Please try again.');
    }
    if (err instanceof TypeError) {
      throw new Error(
        'Unable to reach the verification server. Please check your connection or ensure the backend is running.'
      );
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export function sendSignupOtp(mobile) {
  return postOtpRequest('/api/auth/send-otp', { mobile }, 'Failed to send OTP.');
}

export function verifySignupOtp(mobile, otp) {
  return postOtpRequest('/api/auth/verify-otp', { mobile, otp }, 'OTP verification failed.');
}

export async function registerVerifiedCitizen({
  fullName,
  dob,
  mobile,
  otpVerificationToken,
  aadhaarFile,
}) {
  const form = new FormData();
  form.append('fullName', fullName);
  form.append('dob', dob);
  form.append('mobile', mobile);
  form.append('otpVerificationToken', otpVerificationToken || '');
  form.append('aadhaarImage', aadhaarFile);

  const response = await fetch(`${API_BASE}/api/auth/register`, {
    method: 'POST',
    body: form,
  });
  if (!response.ok) {
    throw await parseErrorMessage(response, 'Aadhaar verification & registration failed.');
  }
  const data = await response.json();
  if (data?.accessToken && data?.user) {
    setAuthSession({ accessToken: data.accessToken, user: data.user });
  }
  return data;
}

export async function loginUnified({ loginId, password, rememberMe = true }) {
  const response = await fetch(`${API_BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      loginId,
      password,
      remember_me: Boolean(rememberMe),
    }),
  });
  if (!response.ok) {
    throw await parseErrorMessage(response, 'Invalid Login ID or DOB.');
  }
  const data = await response.json();
  if (data?.accessToken && data?.user) {
    try {
      localStorage.removeItem(DEMO_OFFLINE_USER_KEY);
      sessionStorage.removeItem(DEMO_OFFLINE_USER_KEY);
    } catch {
      void 0;
    }
    setAuthSession({
      accessToken: data.accessToken,
      user: data.user,
      rememberMe: Boolean(rememberMe),
    });
  }
  return data;
}

export async function loginDemoOfficer() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DEMO_LOGIN_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_BASE}/api/auth/demo-officer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) {
      throw await parseErrorMessage(
        response,
        'Unable to sign in as Demo SHO Officer.'
      );
    }
    const data = await response.json();
    const token = data?.accessToken || data?.token;
    if (!token || !data?.user) {
      throw new Error('Invalid demo officer response from server.');
    }

    const normalizedUser = {
      ...data.user,
      id: data.user.id || 'demo-sho-01',
      userCode: data.user.userCode || data.user.badge_id || 'DEMO-SHO-01',
      badge_id: data.user.badge_id || data.user.userCode || 'DEMO-SHO-01',
      fullName: data.user.fullName || data.user.name || 'Demo SHO Officer',
      name: data.user.name || data.user.fullName || 'Demo SHO Officer',
      role: data.user.role === 'officer' ? 'admin' : data.user.role || 'admin',
      isVerified: true,
      isDemo: true,
      demoOffline: false,
    };

    setAuthSession({
      accessToken: token,
      user: normalizedUser,
      rememberMe: false,
    });
    return {
      ...data,
      accessToken: token,
      token,
      user: normalizedUser,
      demoOffline: false,
    };
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error('Backend server timed out while signing in as Demo SHO. Please try again.');
    }
    if (err instanceof TypeError) {
      throw new Error('Backend server is unreachable. Please ensure the server is running and try again.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function loginDemoRole(role = 'citizen') {
  if (role === 'admin' || role === 'officer') {
    return loginDemoOfficer();
  }

  const normalizedRole = 'citizen';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DEMO_LOGIN_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_BASE}/api/auth/demo-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: normalizedRole }),
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const data = await response.json();
    const token = data?.accessToken || data?.token;
    if (!token || !data?.user) {
      throw new Error('Invalid demo response');
    }
    setAuthSession({
      accessToken: token,
      user: { ...data.user, isDemo: true, demoOffline: false },
      rememberMe: false,
    });
    return { ...data, accessToken: token, demoOffline: false };
  } catch {
    const demoUser = buildOfflineDemoUser(normalizedRole);
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.removeItem(TOKEN_STORAGE_KEY);
        sessionStorage.removeItem(USER_STORAGE_KEY);
        localStorage.setItem(DEMO_OFFLINE_USER_KEY, JSON.stringify(demoUser));
      } catch {
        void 0;
      }
    }
    return { accessToken: '', user: demoUser, demoOffline: true };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchCurrentUser() {
  const stored = getStoredUser();
  if (stored?.demoOffline) {
    return stored;
  }

  const token = getAuthToken();
  if (!token) return null;

  const rememberMe = isTokenInLocalStorage();
  const response = await fetch(`${API_BASE}/api/auth/me`, {
    method: 'GET',
    headers: getAuthHeaders(),
  });
  if (response.status === 401) {
    clearAuthSession();
    return null;
  }
  if (!response.ok) {
    throw await parseErrorMessage(response, 'Failed to verify active session.');
  }
  const user = await response.json();
  setAuthSession({ accessToken: token, user, rememberMe });
  return user;
}

function readDemoNotifications() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(DEMO_NOTIFS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function appendDemoOfflineNotification(entry) {
  if (typeof window === 'undefined' || !entry) return;
  const list = [entry, ...readDemoNotifications()].slice(0, 50);
  try {
    localStorage.setItem(DEMO_NOTIFS_STORAGE_KEY, JSON.stringify(list));
  } catch {
    return;
  }
}

function isAdminNotificationEntry(entry) {
  return entry?.user_id === 'admin' || entry?.user_id === 'demo-sho-01';
}

export async function fetchNotifications() {
  const current = getStoredUser();
  if (current?.demoOffline) {
    const isAdmin = current.role === 'admin';
    const items = readDemoNotifications().filter((n) =>
      isAdmin ? isAdminNotificationEntry(n) : !isAdminNotificationEntry(n)
    );
    const unreadCount = items.filter((n) => !n.is_read).length;
    return { ok: true, notifications: items, unreadCount };
  }

  const token = getAuthToken();
  if (!token) return { ok: true, notifications: [], unreadCount: 0 };

  const response = await fetch(`${API_BASE}/api/notifications`, {
    method: 'GET',
    headers: getAuthHeaders(),
    cache: 'no-store',
  });
  if (!response.ok) {
    return { ok: false, notifications: [], unreadCount: 0 };
  }
  const data = await response.json();
  return { ok: true, ...data };
}

export async function markNotificationAsRead(notificationId) {
  if (!notificationId) {
    throw new Error('Notification ID is required.');
  }
  if (isOfflineDemoSession()) {
    const next = readDemoNotifications().map((n) =>
      n.id === notificationId ? { ...n, is_read: true } : n
    );
    try {
      localStorage.setItem(DEMO_NOTIFS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      void 0;
    }
    return { ok: true, id: notificationId, is_read: true };
  }

  const response = await fetch(
    `${API_BASE}/api/notifications/${encodeURIComponent(notificationId)}/read`,
    {
      method: 'PATCH',
      headers: getAuthHeaders(),
      cache: 'no-store',
    }
  );
  if (!response.ok) {
    throw await parseErrorMessage(response, 'Unable to mark notification as read.');
  }
  return response.json();
}

export async function markAllNotificationsAsRead() {
  const current = getStoredUser();
  if (isOfflineDemoSession()) {
    const isAdmin = current?.role === 'admin';
    const next = readDemoNotifications().map((n) => {
      const belongsToCurrentRole = isAdmin
        ? isAdminNotificationEntry(n)
        : !isAdminNotificationEntry(n);
      return belongsToCurrentRole ? { ...n, is_read: true } : n;
    });
    try {
      localStorage.setItem(DEMO_NOTIFS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      void 0;
    }
    return { ok: true, unreadCount: 0 };
  }

  const response = await fetch(`${API_BASE}/api/notifications/read-all`, {
    method: 'PATCH',
    headers: getAuthHeaders(),
    cache: 'no-store',
  });
  if (!response.ok) {
    throw await parseErrorMessage(response, 'Unable to mark all notifications as read.');
  }
  return response.json();
}

export function updateStoredUserSession(patch = {}) {
  if (typeof window === 'undefined' || !patch || typeof patch !== 'object') {
    return null;
  }
  const current = getStoredUser();
  if (!current) return null;
  const merged = { ...current, ...patch };
  try {
    if (current.demoOffline && !getAuthToken()) {
      localStorage.setItem(DEMO_OFFLINE_USER_KEY, JSON.stringify(merged));
      return merged;
    }
    const targetStorage = isTokenInLocalStorage() ? localStorage : sessionStorage;
    targetStorage.setItem(USER_STORAGE_KEY, JSON.stringify(merged));
  } catch {
    return merged;
  }
  return merged;
}
