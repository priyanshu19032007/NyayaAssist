const API_BASE =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) ||
  'http://localhost:8000';

const TOKEN_STORAGE_KEY = 'nyaya_auth_token_v1';
const USER_STORAGE_KEY = 'nyaya_auth_user_v1';

export function getAuthToken() {
  if (typeof window === 'undefined') return '';
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function getStoredUser() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setAuthSession({ accessToken, user }) {
  if (typeof window === 'undefined') return;
  try {
    if (accessToken) {
      localStorage.setItem(TOKEN_STORAGE_KEY, accessToken);
    }
    if (user) {
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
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

export async function loginUnified({ loginId, password }) {
  const response = await fetch(`${API_BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ loginId, password }),
  });
  if (!response.ok) {
    throw await parseErrorMessage(response, 'Invalid Login ID or DOB.');
  }
  const data = await response.json();
  if (data?.accessToken && data?.user) {
    setAuthSession({ accessToken: data.accessToken, user: data.user });
  }
  return data;
}

export async function fetchCurrentUser() {
  const token = getAuthToken();
  if (!token) return null;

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
  setAuthSession({ accessToken: token, user });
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
