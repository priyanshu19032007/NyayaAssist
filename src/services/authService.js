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
const DEMO_LOGIN_TIMEOUT_MS = 5000;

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
  const demoOfflineRaw = readFromStorage(DEMO_OFFLINE_USER_KEY);
  if (demoOfflineRaw) {
    try {
      return JSON.parse(demoOfflineRaw);
    } catch {
      return null;
    }
  }
  const raw = readFromStorage(USER_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function isOfflineDemoSession() {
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

export async function loginDemoRole(role = 'citizen') {
  const normalizedRole = role === 'admin' ? 'admin' : 'citizen';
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
    if (!data?.accessToken || !data?.user) {
      throw new Error('Invalid demo response');
    }
    try {
      localStorage.removeItem(DEMO_OFFLINE_USER_KEY);
      sessionStorage.removeItem(DEMO_OFFLINE_USER_KEY);
    } catch {
      void 0;
    }
    setAuthSession({
      accessToken: data.accessToken,
      user: { ...data.user, isDemo: true, demoOffline: false },
      rememberMe: false,
    });
    return { ...data, demoOffline: false };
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

function dedupeAddressParts(parts = []) {
  const out = [];
  const seen = new Set();
  for (const rawPart of parts) {
    const val = String(rawPart || '').trim();
    if (!val) continue;
    const low = val.toLowerCase();
    if (low === 'india' || seen.has(low)) continue;
    seen.add(low);
    out.push(val);
  }
  return out;
}

async function fetchJsonTimeout(url, options = {}, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    if (!response.ok) {
      throw await parseErrorMessage(response, `HTTP ${response.status}`);
    }
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

function parseBigDataCloudPayload(data, lat, lon) {
  if (!data || typeof data !== 'object') return null;

  const state = String(data.principalSubdivision || '').trim();
  const rawLocality = String(data.locality || '').trim();
  const rawCity = String(data.city || '').trim();
  const postcode = String(data.postcode || '').trim();

  const adminList = Array.isArray(data.localityInfo?.administrative)
    ? data.localityInfo.administrative
    : [];

  let district = '';
  let subDistrict = '';
  for (const item of adminList) {
    const name = String(item?.name || '').trim();
    const desc = String(item?.description || '').trim().toLowerCase();
    if (!name || name === state || name.toLowerCase() === 'india') continue;
    if (!subDistrict && /(sub[- ]?district|tehsil|taluk|taluka|mandal|block)/i.test(desc)) {
      subDistrict = name;
    } else if (!district && /(district|zila)/i.test(desc)) {
      district = name;
    }
  }

  const locality = rawLocality && rawLocality !== state ? rawLocality : '';
  const city = rawCity && rawCity !== state ? rawCity : '';

  const formattedAddress = dedupeAddressParts([
    locality,
    city,
    subDistrict,
    district,
    state,
    postcode,
  ]).join(', ');

  if (!formattedAddress) return null;

  const isSparseRural = !locality || (!city && !district) || (!postcode && !subDistrict);

  return {
    ok: true,
    lat,
    lon,
    provider: 'bigdatacloud',
    isSparseRural,
    formattedAddress,
    components: {
      road: '',
      locality,
      village: locality && !city ? locality : '',
      town: '',
      subDistrict,
      city,
      district,
      state,
      postcode,
    },
  };
}

function parseNominatimPayload(payload, lat, lon) {
  const addr = payload?.address || {};
  const road = addr.road || addr.pedestrian || addr.footway || '';
  const hamlet = addr.hamlet || addr.isolated_dwelling || '';
  const locality = addr.neighbourhood || addr.suburb || addr.residential || addr.quarter || '';
  const village = addr.village || '';
  const town = addr.town || '';
  const city = addr.city || addr.municipality || '';
  const subDistrict = addr.subdistrict || addr.county || addr.city_district || '';
  const district = addr.state_district || addr.district || addr.county || '';
  const state = addr.state || '';
  const postcode = addr.postcode || '';

  const formattedAddress =
    dedupeAddressParts([
      addr.house_number,
      road,
      hamlet,
      locality,
      village || town || city,
      subDistrict && subDistrict !== district ? subDistrict : '',
      district,
      state,
      postcode,
    ]).join(', ') || String(payload?.display_name || '').trim();

  if (!formattedAddress) return null;

  return {
    ok: true,
    lat,
    lon,
    provider: 'nominatim',
    formattedAddress,
    components: {
      road,
      locality: locality || hamlet,
      village: village || hamlet,
      town,
      subDistrict,
      city: city || town || village || hamlet,
      district,
      state,
      postcode,
    },
  };
}

async function fetchNominatimFallback(lat, lon) {
  try {
    const backendData = await fetchJsonTimeout(
      `${API_BASE}/api/location/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`,
      { method: 'GET' },
      4500
    );
    if (backendData?.formattedAddress) return backendData;
  } catch {
    void 0;
  }

  const osmPayload = await fetchJsonTimeout(
    `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&addressdetails=1&zoom=18&accept-language=en`,
    { method: 'GET' },
    8000
  );
  return parseNominatimPayload(osmPayload, lat, lon);
}

export async function reverseGeocodeCoords(lat, lon) {
  let primaryResult = null;
  try {
    const bdcPayload = await fetchJsonTimeout(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&localityLanguage=en`,
      { method: 'GET' },
      8000
    );
    primaryResult = parseBigDataCloudPayload(bdcPayload, lat, lon);
  } catch {
    primaryResult = null;
  }

  if (primaryResult && !primaryResult.isSparseRural) {
    return primaryResult;
  }

  try {
    const osmResult = await fetchNominatimFallback(lat, lon);
    if (osmResult?.formattedAddress) {
      if (primaryResult) {
        const mergedComp = {
          ...primaryResult.components,
          ...Object.fromEntries(
            Object.entries(osmResult.components || {}).filter(([, v]) => Boolean(v))
          ),
        };
        return {
          ...osmResult,
          components: mergedComp,
        };
      }
      return osmResult;
    }
  } catch {
    void 0;
  }

  if (primaryResult?.formattedAddress) {
    return primaryResult;
  }

  throw new Error('Unable to resolve address from GPS coordinates.');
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

export async function fetchNotifications() {
  const current = getStoredUser();
  if (current?.demoOffline) {
    const items = readDemoNotifications();
    const unreadCount = items.filter((n) => !n.is_read).length;
    return { notifications: items, unreadCount };
  }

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
  if (isOfflineDemoSession()) {
    const next = readDemoNotifications().map((n) =>
      n.id === notificationId ? { ...n, is_read: true } : n
    );
    try {
      localStorage.setItem(DEMO_NOTIFS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      void 0;
    }
    return { ok: true, id: notificationId };
  }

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
  if (isOfflineDemoSession()) {
    const next = readDemoNotifications().map((n) => ({ ...n, is_read: true }));
    try {
      localStorage.setItem(DEMO_NOTIFS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      void 0;
    }
    return { ok: true };
  }

  const response = await fetch(`${API_BASE}/api/notifications/read-all`, {
    method: 'PATCH',
    headers: getAuthHeaders(),
  });
  if (!response.ok) {
    throw await parseErrorMessage(response, 'Unable to mark all notifications as read.');
  }
  return response.json();
}
