const API_BASE =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) ||
  'http://localhost:8000';

const TOKEN_STORAGE_KEY = 'nyaya_auth_token_v1';
const USER_STORAGE_KEY = 'nyaya_auth_user_v1';

function readFromStorage(key) {
  if (typeof window === 'undefined') return '';
  try {
    return localStorage.getItem(key) || sessionStorage.getItem(key) || '';
  } catch {
    return '';
  }
}

export function getAuthToken() {
  return readFromStorage(TOKEN_STORAGE_KEY);
}

export function getStoredUser() {
  const raw = readFromStorage(USER_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function isTokenInLocalStorage() {
  if (typeof window === 'undefined') return true;
  try {
    if (localStorage.getItem(TOKEN_STORAGE_KEY)) return true;
    if (sessionStorage.getItem(TOKEN_STORAGE_KEY)) return false;
  } catch {
    // Default to localStorage semantics
  }
  return true;
}

export function setAuthSession({ accessToken, user, rememberMe = true }) {
  if (typeof window === 'undefined') return;
  try {
    const targetStorage = rememberMe ? localStorage : sessionStorage;
    const otherStorage = rememberMe ? sessionStorage : localStorage;

    otherStorage.removeItem(TOKEN_STORAGE_KEY);
    otherStorage.removeItem(USER_STORAGE_KEY);

    if (accessToken) {
      targetStorage.setItem(TOKEN_STORAGE_KEY, accessToken);
    }
    if (user) {
      targetStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    }
  } catch {
    // Ignore storage errors cleanly
  }
}

export function clearAuthSession() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    sessionStorage.removeItem(USER_STORAGE_KEY);
  } catch {
    // Ignore storage errors cleanly
  }
}

export function getAuthHeaders() {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function parseErrorMessage(response, fallbackMsg) {
  let body = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  const msg =
    body?.rejection_reason ||
    (typeof body?.detail === 'string' ? body.detail : body?.detail?.rejection_reason) ||
    body?.message ||
    fallbackMsg;
  const err = new Error(msg);
  err.status = response.status;
  return err;
}

export async function sendSignupOtp(mobile) {
  const response = await fetch(`${API_BASE}/api/auth/send-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mobile }),
  });
  if (!response.ok) {
    throw await parseErrorMessage(response, 'Failed to send OTP.');
  }
  return response.json();
}

export async function verifySignupOtp(mobile, otp) {
  const response = await fetch(`${API_BASE}/api/auth/verify-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mobile, otp }),
  });
  if (!response.ok) {
    throw await parseErrorMessage(response, 'OTP verification failed.');
  }
  return response.json();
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
    setAuthSession({
      accessToken: data.accessToken,
      user: data.user,
      rememberMe: Boolean(rememberMe),
    });
  }
  return data;
}

export async function fetchCurrentUser() {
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

export async function reverseGeocodeCoords(lat, lon) {
  const response = await fetch(
    `${API_BASE}/api/location/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`,
    { method: 'GET' }
  );
  if (!response.ok) {
    throw await parseErrorMessage(response, 'Unable to resolve address from GPS coordinates.');
  }
  return response.json();
}

export async function fetchNotifications() {
  const token = getAuthToken();
  if (!token) return { notifications: [], unreadCount: 0 };

  const response = await fetch(`${API_BASE}/api/notifications`, {
    method: 'GET',
    headers: getAuthHeaders(),
  });
  if (!response.ok) {
    return { notifications: [], unreadCount: 0 };
  }
  return response.json();
}

export async function markNotificationAsRead(notificationId) {
  const response = await fetch(
    `${API_BASE}/api/notifications/${encodeURIComponent(notificationId)}/read`,
    {
      method: 'PATCH',
      headers: getAuthHeaders(),
    }
  );
  if (!response.ok) {
    throw await parseErrorMessage(response, 'Unable to mark notification as read.');
  }
  return response.json();
}

export async function markAllNotificationsAsRead() {
  const response = await fetch(`${API_BASE}/api/notifications/read-all`, {
    method: 'PATCH',
    headers: getAuthHeaders(),
  });
  if (!response.ok) {
    throw await parseErrorMessage(response, 'Unable to mark all notifications as read.');
  }
  return response.json();
}
