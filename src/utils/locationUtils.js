const DEFAULT_API_BASE =
  typeof window !== 'undefined' &&
  window.location.hostname !== 'localhost' &&
  window.location.hostname !== '127.0.0.1'
    ? ''
    : 'http://localhost:8000';

const API_BASE =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) ||
  DEFAULT_API_BASE;

const FIX_CACHE_KEY = 'nyaya_geo_best_fix_v1';
const FIX_CACHE_TTL_MS = 3 * 60 * 1000;
const FIX_CACHE_MAX_ACCURACY_M = 5000;
const WATCH_MAX_WAIT_MS = 6000;
const EARLY_STOP_ACCURACY_M = 1500;

let memoryBestFix = null;
let inflightGeoPromise = null;
const reverseCache = new Map();
const inflightReverseMap = new Map();
const pincodeCache = new Map();
const inflightPincodeMap = new Map();
const PINCODE_FETCH_TIMEOUT_MS = 15000;

function normalizeWhitespace(val) {
  return String(val || '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function dedupeAddressParts(parts = []) {
  const out = [];
  const seen = new Set();
  for (const rawPart of parts) {
    const val = normalizeWhitespace(rawPart);
    if (!val) continue;
    const low = val.toLowerCase();
    if (low === 'india' || seen.has(low)) continue;
    seen.add(low);
    out.push(val);
  }
  return out;
}

function normalizePostalCode(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  return /^\d{6}$/.test(digits) ? digits : '';
}

function cleanAdminName(val, suffixPattern = null) {
  let s = normalizeWhitespace(val);
  if (!s) return '';
  if (suffixPattern) {
    s = normalizeWhitespace(s.replace(suffixPattern, ''));
  }
  return s;
}

export function normalizeStructuredAddress(raw = {}) {
  const houseNumber = normalizeWhitespace(raw.houseNumber || raw.house_number || raw.house_name);
  const road = normalizeWhitespace(raw.road || raw.pedestrian || raw.footway || raw.street);
  const locality = normalizeWhitespace(
    raw.locality ||
      raw.neighbourhood ||
      raw.suburb ||
      raw.residential ||
      raw.quarter ||
      raw.hamlet ||
      raw.isolated_dwelling
  );
  const villageOrTown = normalizeWhitespace(
    raw.villageOrTown ||
      raw.village ||
      raw.town ||
      raw.city ||
      raw.municipality ||
      raw.suburb
  );
  const district = cleanAdminName(
    raw.district || raw.state_district || raw.county || raw.city_district
  );
  let taluka = cleanAdminName(
    raw.taluka || raw.subDistrict || raw.subdistrict || raw.county || raw.city_district
  );
  if (
    taluka &&
    (taluka.toLowerCase().replace(/\s+district$/, '') ===
      district.toLowerCase().replace(/\s+district$/, '') ||
      taluka.toLowerCase() === villageOrTown.toLowerCase())
  ) {
    taluka = '';
  }
  const state = normalizeWhitespace(raw.state || raw.principalSubdivision);
  const pincode = normalizePostalCode(raw.pincode || raw.postcode);

  return {
    houseNumber,
    road,
    locality,
    villageOrTown,
    taluka,
    district,
    state,
    pincode,
  };
}

export function formatResidentialAddress(addr = {}) {
  return dedupeAddressParts([
    addr.houseNumber,
    addr.road || addr.locality,
    addr.villageOrTown,
    addr.pincode,
  ]).join(', ');
}

export function formatIncidentLocation(addr = {}) {
  return dedupeAddressParts([
    addr.road || addr.locality,
    addr.villageOrTown,
    addr.taluka,
    addr.district,
    addr.state,
    addr.pincode,
  ]).join(', ');
}

export function formatMediumAccuracyFallback(addr = {}) {
  return dedupeAddressParts([addr.villageOrTown, addr.district, addr.state]).join(', ');
}

export function formatDistrictState(addr = {}) {
  return dedupeAddressParts([addr.district, addr.state]).join(', ');
}

function readCachedFix() {
  const now = Date.now();
  if (
    memoryBestFix &&
    now - memoryBestFix.timestamp <= FIX_CACHE_TTL_MS &&
    memoryBestFix.accuracy <= FIX_CACHE_MAX_ACCURACY_M
  ) {
    return { ...memoryBestFix, fromCache: true };
  }
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(FIX_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed.lat === 'number' &&
      typeof parsed.lng === 'number' &&
      typeof parsed.accuracy === 'number' &&
      parsed.accuracy <= FIX_CACHE_MAX_ACCURACY_M &&
      now - Number(parsed.timestamp || 0) <= FIX_CACHE_TTL_MS
    ) {
      memoryBestFix = parsed;
      return { ...parsed, fromCache: true };
    }
  } catch {
    return null;
  }
  return null;
}

function storeValidFix(fix) {
  if (!fix || fix.accuracy > FIX_CACHE_MAX_ACCURACY_M) return;
  memoryBestFix = fix;
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(FIX_CACHE_KEY, JSON.stringify(fix));
  } catch {
    return;
  }
}

export function getBestDeviceLocation() {
  const cached = readCachedFix();
  if (cached) {
    return Promise.resolve(cached);
  }
  if (inflightGeoPromise) {
    return inflightGeoPromise;
  }
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return Promise.reject(new Error('Geolocation is unavailable on this device.'));
  }

  inflightGeoPromise = new Promise((resolve, reject) => {
    let watchId = null;
    let settled = false;
    let bestFix = null;
    let timerId = null;

    const cleanup = () => {
      if (timerId !== null) {
        clearTimeout(timerId);
        timerId = null;
      }
      if (watchId !== null) {
        try {
          navigator.geolocation.clearWatch(watchId);
        } catch {
          void 0;
        }
        watchId = null;
      }
    };

    const finishSuccess = (fix) => {
      if (settled) return;
      settled = true;
      cleanup();
      storeValidFix(fix);
      resolve({ ...fix, fromCache: false });
    };

    const finishError = (err) => {
      if (settled) return;
      if (bestFix) {
        finishSuccess(bestFix);
        return;
      }
      settled = true;
      cleanup();
      reject(err || new Error('Unable to detect device location.'));
    };

    timerId = setTimeout(() => {
      if (bestFix) {
        finishSuccess(bestFix);
      } else {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const acc = Number(pos?.coords?.accuracy ?? 999999);
            finishSuccess({
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
              accuracy: acc,
              timestamp: Date.now(),
            });
          },
          (err) =>
            finishError(
              err?.code === 1
                ? new Error(
                    'Location permission was denied. You can enter the address manually or use By PIN.'
                  )
                : new Error(
                    'Unable to detect GPS location. You can enter the address manually or use By PIN.'
                  )
            ),
          { enableHighAccuracy: false, timeout: 2500, maximumAge: 120000 }
        );
      }
    }, WATCH_MAX_WAIT_MS);

    watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const lat = pos?.coords?.latitude;
        const lng = pos?.coords?.longitude;
        if (typeof lat !== 'number' || typeof lng !== 'number') return;
        const acc =
          typeof pos?.coords?.accuracy === 'number' ? pos.coords.accuracy : 999999;

        if (!bestFix || acc < bestFix.accuracy) {
          bestFix = { lat, lng, accuracy: acc, timestamp: Date.now() };
        }
        if (acc <= EARLY_STOP_ACCURACY_M) {
          finishSuccess(bestFix);
        }
      },
      (err) => {
        if (err?.code === 1) {
          finishError(
            new Error(
              'Location permission was denied. You can enter the address manually or use By PIN.'
            )
          );
        }
      },
      { enableHighAccuracy: true, timeout: WATCH_MAX_WAIT_MS, maximumAge: 15000 }
    );
  }).finally(() => {
    inflightGeoPromise = null;
  });

  return inflightGeoPromise;
}

async function fetchJsonWithTimeout(url, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { method: 'GET', signal: controller.signal });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

function parseBigDataCloudNormalized(data) {
  if (!data || typeof data !== 'object') return null;
  const state = normalizeWhitespace(data.principalSubdivision);
  const rawLocality = normalizeWhitespace(data.locality);
  const rawCity = normalizeWhitespace(data.city);
  const pincode = normalizePostalCode(data.postcode);
  const adminList = Array.isArray(data.localityInfo?.administrative)
    ? data.localityInfo.administrative
    : [];

  let district = '';
  let taluka = '';
  for (const item of adminList) {
    const name = normalizeWhitespace(item?.name);
    const desc = normalizeWhitespace(item?.description).toLowerCase();
    if (!name || name === state || name.toLowerCase() === 'india') continue;
    if (!taluka && /(sub[- ]?district|tehsil|taluk|taluka|mandal|block)/i.test(desc)) {
      taluka = name;
    } else if (!district && /(district|zila)/i.test(desc)) {
      district = name;
    }
  }

  const locality = rawLocality && rawLocality !== state ? rawLocality : '';
  const villageOrTown = rawCity && rawCity !== state ? rawCity : locality;
  return normalizeStructuredAddress({
    locality,
    villageOrTown,
    taluka,
    district,
    state,
    pincode,
  });
}

function mergeNormalizedAddresses(primary = {}, secondary = {}) {
  return normalizeStructuredAddress({
    houseNumber: primary.houseNumber || secondary.houseNumber,
    road: primary.road || secondary.road,
    locality: primary.locality || secondary.locality,
    villageOrTown: primary.villageOrTown || secondary.villageOrTown,
    taluka: primary.taluka || secondary.taluka,
    district: primary.district || secondary.district,
    state: primary.state || secondary.state,
    pincode: primary.pincode || secondary.pincode,
  });
}

async function fetchNominatimNormalized(lat, lon) {
  let backendNorm = null;
  try {
    const backendData = await fetchJsonWithTimeout(
      `${API_BASE}/api/location/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`,
      4500
    );
    if (backendData?.components) {
      backendNorm = normalizeStructuredAddress(backendData.components);
      if (backendNorm.road && backendNorm.villageOrTown && backendNorm.pincode) {
        return backendNorm;
      }
    }
  } catch {
    void 0;
  }

  try {
    const osmPayload = await fetchJsonWithTimeout(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&addressdetails=1&zoom=18&accept-language=en`,
      8000
    );
    const osmNorm = normalizeStructuredAddress(osmPayload?.address || {});
    return backendNorm ? mergeNormalizedAddresses(osmNorm, backendNorm) : osmNorm;
  } catch {
    return backendNorm;
  }
}

export async function reverseGeocodeStructured(lat, lng) {
  const cacheKey = `${Number(lat).toFixed(3)},${Number(lng).toFixed(3)}`;
  if (reverseCache.has(cacheKey)) {
    return reverseCache.get(cacheKey);
  }
  if (inflightReverseMap.has(cacheKey)) {
    return inflightReverseMap.get(cacheKey);
  }

  const job = (async () => {
    let bdcNorm = null;
    try {
      const bdcPayload = await fetchJsonWithTimeout(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lng)}&localityLanguage=en`,
        7000
      );
      bdcNorm = parseBigDataCloudNormalized(bdcPayload);
    } catch {
      bdcNorm = null;
    }

    let osmNorm = null;
    const needsOsmEnrichment =
      !bdcNorm ||
      !bdcNorm.road ||
      !bdcNorm.pincode ||
      !bdcNorm.district ||
      !bdcNorm.villageOrTown;

    if (needsOsmEnrichment) {
      osmNorm = await fetchNominatimNormalized(lat, lng);
    }

    const merged = mergeNormalizedAddresses(osmNorm || {}, bdcNorm || {});
    if (!formatIncidentLocation(merged) && !formatResidentialAddress(merged)) {
      throw new Error('Unable to resolve address from GPS coordinates.');
    }

    reverseCache.set(cacheKey, merged);
    return merged;
  })().finally(() => {
    inflightReverseMap.delete(cacheKey);
  });

  inflightReverseMap.set(cacheKey, job);
  return job;
}

function cleanPostalBlock(val) {
  const s = normalizeWhitespace(val);
  if (!s || /^n\/?a$/i.test(s) || /^null$/i.test(s) || /^none$/i.test(s)) {
    return '';
  }
  return s;
}

function branchTypePriority(branchType = '') {
  const bt = String(branchType || '').toLowerCase();
  if (bt.includes('head')) return 0;
  if (bt.includes('sub')) return 1;
  if (bt.includes('branch')) return 2;
  return 3;
}

export function parseIndianPostOffices(payload, fallbackPincode = '') {
  const record = Array.isArray(payload) ? payload[0] : payload;
  const rawList = Array.isArray(record?.PostOffice)
    ? record.PostOffice
    : Array.isArray(record?.postOffices)
    ? record.postOffices
    : [];

  const parsed = [];
  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const name = normalizeWhitespace(item.Name ?? item.name);
    if (!name) continue;
    const block = cleanPostalBlock(item.Block ?? item.block);
    const district = normalizeWhitespace(item.District ?? item.district);
    const state = normalizeWhitespace(item.State ?? item.state);
    const branchType = normalizeWhitespace(item.BranchType ?? item.branchType);
    const pincode = normalizePostalCode(item.Pincode ?? item.pincode) || fallbackPincode;
    parsed.push({
      name,
      block,
      district,
      state,
      branchType,
      pincode,
    });
  }

  parsed.sort((a, b) => {
    const rankDiff = branchTypePriority(a.branchType) - branchTypePriority(b.branchType);
    if (rankDiff !== 0) return rankDiff;
    return a.name.localeCompare(b.name);
  });

  const deduped = [];
  const seen = new Set();
  for (const office of parsed) {
    const key = [
      office.name.toLowerCase(),
      office.block.toLowerCase(),
      office.district.toLowerCase(),
      office.state.toLowerCase(),
    ].join('|');
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(office);
  }
  return deduped;
}

export function formatPostalOfficeAddress(office = {}) {
  return dedupeAddressParts([
    office.name,
    office.block,
    office.district,
    office.state,
    office.pincode,
  ]).join(', ');
}

export async function lookupIndianPincode(rawPincode) {
  const pincode = normalizePostalCode(rawPincode);
  if (!pincode) {
    throw new Error('Enter a valid 6-digit Indian PIN code.');
  }
  if (pincodeCache.has(pincode)) {
    return pincodeCache.get(pincode);
  }
  if (inflightPincodeMap.has(pincode)) {
    return inflightPincodeMap.get(pincode);
  }

  const job = (async () => {
    const payload = await fetchJsonWithTimeout(
      `${API_BASE}/api/pincode/${encodeURIComponent(pincode)}`,
      PINCODE_FETCH_TIMEOUT_MS
    );
    const offices = parseIndianPostOffices(payload, pincode);
    if (offices.length > 0) {
      pincodeCache.set(pincode, offices);
    }
    return offices;
  })().finally(() => {
    inflightPincodeMap.delete(pincode);
  });

  inflightPincodeMap.set(pincode, job);
  return job;
}
