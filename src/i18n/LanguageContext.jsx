import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import en from './en.js';
import { DEFAULT_LANGUAGE_CODE, LANGUAGES, getLanguageByCode } from './languages.js';

const LANG_STORAGE_KEY = 'nyaya_lang';
const I18N_CACHE_PREFIX = 'nyaya_i18n_v9_';
const DYN_CACHE_PREFIX = 'nyaya_dyn_i18n_';
const API_BASE =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) ||
  'http://localhost:8000';

const BACKEND_TIMEOUT_MS = 400;
const GTX_CHUNK_CHAR_LIMIT = 1800;
const CHUNK_SEPARATOR = '\n[[[NYAYA_SEP]]]\n';
const CHUNK_SPLIT_REGEX = /\n?\s*\[\[\[\s*NYAYA_SEP\s*\]\]\]\s*\n?/i;

// Session-level memory caches & offline backend flag
const dictMemoryCache = new Map([['en', en]]);
const dynamicMemoryCache = new Map();
const inFlightDictLoads = new Map();
const inFlightDynRequests = new Map();
let backendTranslateDown = false;

const LanguageContext = createContext(null);

function interpolate(template, vars) {
  if (typeof template !== 'string') return String(template ?? '');
  if (!vars) return template;
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key) => {
    return Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match;
  });
}

function protectPlaceholders(text) {
  const tokens = [];
  const masked = String(text).replace(/\{([a-zA-Z0-9_]+)\}/g, (full) => {
    const idx = tokens.length;
    tokens.push(full);
    return `[[${idx}]]`;
  });
  return { masked, tokens };
}

function restorePlaceholders(text, tokens) {
  if (!tokens || tokens.length === 0) return text;
  return String(text).replace(/\[\[\s*(\d+)\s*\]\]/g, (full, idxStr) => {
    const idx = Number(idxStr);
    return Number.isInteger(idx) && tokens[idx] ? tokens[idx] : full;
  });
}

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 5000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

async function translateSingleViaGtx(text, targetLang) {
  if (!text || !String(text).trim()) return text;
  const { masked, tokens } = protectPlaceholders(text);
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(
    targetLang
  )}&dt=t&q=${encodeURIComponent(masked)}`;
  const data = await fetchJsonWithTimeout(url, { method: 'GET' }, 5000);
  if (!Array.isArray(data) || !Array.isArray(data[0])) {
    throw new Error('Unexpected GTX response');
  }
  const translated = data[0].map((part) => (Array.isArray(part) ? part[0] || '' : '')).join('');
  return restorePlaceholders(translated || masked, tokens);
}

function buildCharLimitedChunks(entries, maxChars = GTX_CHUNK_CHAR_LIMIT) {
  const chunks = [];
  let currentChunk = [];
  let currentLength = 0;

  for (const entry of entries) {
    const textLen = String(entry[1] ?? '').length + CHUNK_SEPARATOR.length;
    if (currentChunk.length > 0 && currentLength + textLen > maxChars) {
      chunks.push(currentChunk);
      currentChunk = [];
      currentLength = 0;
    }
    currentChunk.push(entry);
    currentLength += textLen;
  }

  if (currentChunk.length > 0) {
    chunks.push(currentChunk);
  }

  return chunks;
}

async function translateChunkViaGtx(entries, targetLang) {
  if (entries.length === 0) return {};
  const protectedItems = entries.map(([key, value]) => ({
    key,
    original: value,
    ...protectPlaceholders(value),
  }));

  const joinedQuery = protectedItems.map((item) => item.masked).join(CHUNK_SEPARATOR);
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${encodeURIComponent(
    targetLang
  )}&dt=t&q=${encodeURIComponent(joinedQuery)}`;

  try {
    const data = await fetchJsonWithTimeout(url, { method: 'GET' }, 6500);
    if (!Array.isArray(data) || !Array.isArray(data[0])) {
      throw new Error('Invalid GTX chunk payload');
    }
    const merged = data[0].map((part) => (Array.isArray(part) ? part[0] || '' : '')).join('');
    const parts = merged.split(CHUNK_SPLIT_REGEX);

    if (parts.length === protectedItems.length) {
      const result = {};
      protectedItems.forEach((item, index) => {
        const cleaned = parts[index]?.trim();
        result[item.key] = cleaned
          ? restorePlaceholders(cleaned, item.tokens)
          : item.original;
      });
      return result;
    }
  } catch {
    // Fall through to per-item fallback only within this chunk
  }

  const settled = await Promise.allSettled(
    protectedItems.map(async (item) => {
      const translated = await translateSingleViaGtx(item.original, targetLang);
      return [item.key, translated];
    })
  );

  const result = {};
  let anySucceeded = false;
  settled.forEach((outcome, index) => {
    const item = protectedItems[index];
    if (outcome.status === 'fulfilled' && outcome.value?.[1]) {
      result[item.key] = outcome.value[1];
      anySucceeded = true;
    } else {
      result[item.key] = item.original;
    }
  });

  if (!anySucceeded) {
    throw new Error('Offline or unsupported translation');
  }

  return result;
}

async function translateBatchViaBackend(entries, targetLang) {
  if (backendTranslateDown) {
    throw new Error('Backend translation skipped');
  }

  const payload = {
    source_lang: 'en',
    target_lang: targetLang,
    texts: Object.fromEntries(entries),
  };

  try {
    const data = await fetchJsonWithTimeout(
      `${API_BASE}/api/translate`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
      BACKEND_TIMEOUT_MS
    );

    if (data && typeof data.translations === 'object' && !Array.isArray(data.translations)) {
      return data.translations;
    }
    if (Array.isArray(data?.translations) && data.translations.length === entries.length) {
      const mapped = {};
      entries.forEach(([key], i) => {
        mapped[key] = data.translations[i] || en[key];
      });
      return mapped;
    }
    if (data && typeof data === 'object' && entries[0] && data[entries[0][0]]) {
      return data;
    }
    throw new Error('Unsupported backend translate shape');
  } catch (err) {
    backendTranslateDown = true;
    throw err;
  }
}

function readCachedDict(code) {
  if (code === 'en') return en;
  if (dictMemoryCache.has(code)) {
    return dictMemoryCache.get(code);
  }
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(`${I18N_CACHE_PREFIX}${code}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      dictMemoryCache.set(code, parsed);
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function writeCachedDict(code, dict) {
  if (code === 'en') return;
  dictMemoryCache.set(code, dict);
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(`${I18N_CACHE_PREFIX}${code}`, JSON.stringify(dict));
  } catch {
    // Ignore quota errors cleanly
  }
}

function hydrateDynStorageToMemory(code) {
  if (typeof window === 'undefined' || code === 'en') return {};
  try {
    const raw = localStorage.getItem(`${DYN_CACHE_PREFIX}${code}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      Object.entries(parsed).forEach(([sourceText, translated]) => {
        dynamicMemoryCache.set(`${code}:${sourceText}`, translated);
      });
      return parsed;
    }
    return {};
  } catch {
    return {};
  }
}

function writeDynCache(code, map) {
  if (typeof window === 'undefined' || code === 'en') return;
  try {
    const keys = Object.keys(map);
    const trimmed =
      keys.length > 300
        ? Object.fromEntries(keys.slice(-300).map((k) => [k, map[k]]))
        : map;
    localStorage.setItem(`${DYN_CACHE_PREFIX}${code}`, JSON.stringify(trimmed));
  } catch {
    // Ignore quota errors cleanly
  }
}

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(() => {
    if (typeof window === 'undefined') return DEFAULT_LANGUAGE_CODE;
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved && LANGUAGES.some((item) => item.code === saved)) {
        return saved;
      }
    } catch {
      // Ignore storage errors
    }
    return DEFAULT_LANGUAGE_CODE;
  });

  const [dictionary, setDictionary] = useState(() => {
    if (lang === 'en') return en;
    const cached = readCachedDict(lang);
    return cached ? { ...en, ...cached } : en;
  });

  const [isTranslating, setIsTranslating] = useState(false);
  const [translationProgress, setTranslationProgress] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(false);

  const dynStorageRef = useRef({});
  const activeSwitchRef = useRef(0);

  const currentLanguage = useMemo(() => getLanguageByCode(lang), [lang]);

  // Sync HTML lang and dir attributes whenever language changes
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.lang = currentLanguage.code;
    document.documentElement.dir = currentLanguage.rtl ? 'rtl' : 'ltr';
    try {
      localStorage.setItem(LANG_STORAGE_KEY, currentLanguage.code);
    } catch {
      // Ignore storage errors
    }
  }, [currentLanguage]);

  const applyImmediateSmoothSwap = useCallback((nextCode, nextDict) => {
    setIsTransitioning(true);
    setLang(nextCode);
    setDictionary(nextDict);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setIsTransitioning(false);
      });
    });
  }, []);

  const loadLanguageDictionary = useCallback(
    async (targetCode, { silent = false } = {}) => {
      if (targetCode === 'en') {
        return { dict: en, usedFallback: false, cachedHit: true };
      }

      const enEntries = Object.entries(en);
      const cached = readCachedDict(targetCode);
      const missingEntries = cached
        ? enEntries.filter(([key]) => !cached[key])
        : enEntries;

      if (missingEntries.length === 0 && cached) {
        const merged = { ...en, ...cached };
        dictMemoryCache.set(targetCode, merged);
        return { dict: merged, usedFallback: false, cachedHit: true };
      }

      if (inFlightDictLoads.has(targetCode)) {
        return inFlightDictLoads.get(targetCode);
      }

      const taskPromise = (async () => {
        if (!silent) {
          setIsTranslating(true);
          setTranslationProgress(15);
        }

        try {
          // 1. Try FastAPI backend quickly (400ms cap, skipped once marked down)
          if (!backendTranslateDown) {
            try {
              const backendTranslated = await translateBatchViaBackend(
                missingEntries,
                targetCode
              );
              const merged = { ...en, ...(cached || {}), ...backendTranslated };
              writeCachedDict(targetCode, merged);
              if (!silent) setTranslationProgress(100);
              return { dict: merged, usedFallback: false, cachedHit: false };
            } catch {
              // Fast fallback straight to concurrent GTX batching
            }
          }

          // 2. Pack keys into ~1,800-char chunks and fire concurrently with Promise.all
          const chunks = buildCharLimitedChunks(missingEntries, GTX_CHUNK_CHAR_LIMIT);
          let completedChunks = 0;

          const chunkResults = await Promise.all(
            chunks.map((chunk) =>
              translateChunkViaGtx(chunk, targetCode)
                .then((res) => ({ ok: true, data: res }))
                .catch(() => ({ ok: false, data: null }))
                .finally(() => {
                  completedChunks += 1;
                  if (!silent) {
                    const progress = Math.round(
                      20 + (completedChunks / chunks.length) * 78
                    );
                    setTranslationProgress(progress);
                  }
                })
            )
          );

          const collected = { ...(cached || {}) };
          let succeededChunks = 0;

          chunkResults.forEach((entry) => {
            if (entry.ok && entry.data) {
              Object.assign(collected, entry.data);
              succeededChunks += 1;
            }
          });

          if (succeededChunks === 0 && !cached) {
            return { dict: en, usedFallback: true, cachedHit: false };
          }

          const merged = { ...en, ...collected };
          if (succeededChunks > 0) {
            writeCachedDict(targetCode, merged);
          }
          if (!silent) setTranslationProgress(100);
          return {
            dict: merged,
            usedFallback: succeededChunks === 0,
            cachedHit: false,
          };
        } finally {
          inFlightDictLoads.delete(targetCode);
          if (!silent) {
            setTimeout(() => {
              setIsTranslating(false);
              setTranslationProgress(0);
            }, 180);
          }
        }
      })();

      inFlightDictLoads.set(targetCode, taskPromise);
      return taskPromise;
    },
    []
  );

  // Hydrate saved non-English language if incomplete, and quietly prefetch Hindi ('hi') after idle/1.5s
  useEffect(() => {
    if (lang !== 'en') {
      const cached = readCachedDict(lang);
      const missing = cached
        ? Object.keys(en).some((key) => !cached[key])
        : true;
      if (missing) {
        loadLanguageDictionary(lang).then(({ dict }) => {
          setDictionary(dict);
        });
      }
    }

    if (typeof window === 'undefined') return undefined;

    const triggerHindiPrefetch = () => {
      const hiCached = readCachedDict('hi');
      const hiComplete = hiCached && Object.keys(en).every((k) => Boolean(hiCached[k]));
      if (!hiComplete) {
        loadLanguageDictionary('hi', { silent: true }).catch(() => {});
      }
    };

    if ('requestIdleCallback' in window) {
      const idleId = window.requestIdleCallback(triggerHindiPrefetch, {
        timeout: 2000,
      });
      return () => window.cancelIdleCallback(idleId);
    }

    const timerId = window.setTimeout(triggerHindiPrefetch, 1500);
    return () => window.clearTimeout(timerId);
  }, []); // Run once on initial mount

  const setLanguage = useCallback(
    async (nextCode) => {
      const validCode = LANGUAGES.some((item) => item.code === nextCode)
        ? nextCode
        : DEFAULT_LANGUAGE_CODE;

      if (validCode === lang && validCode === 'en') {
        return { code: 'en', usedFallback: false };
      }

      // 0ms fast path for English or already-cached dictionaries
      const cached = readCachedDict(validCode);
      const isComplete =
        validCode === 'en' ||
        (cached && Object.keys(en).every((key) => Boolean(cached[key])));

      if (isComplete) {
        activeSwitchRef.current += 1;
        const readyDict = validCode === 'en' ? en : { ...en, ...cached };
        dictMemoryCache.set(validCode, readyDict);
        applyImmediateSmoothSwap(validCode, readyDict);
        return { code: validCode, usedFallback: false };
      }

      const requestId = ++activeSwitchRef.current;
      const { dict, usedFallback } = await loadLanguageDictionary(validCode);

      if (requestId !== activeSwitchRef.current) {
        return { code: validCode, usedFallback, superseded: true };
      }

      applyImmediateSmoothSwap(validCode, dict);
      return { code: validCode, usedFallback };
    },
    [lang, loadLanguageDictionary, applyImmediateSmoothSwap]
  );

  const t = useCallback(
    (key, vars) => {
      const raw = dictionary?.[key] ?? en[key] ?? key;
      return interpolate(raw, vars);
    },
    [dictionary]
  );

  const translateDynamic = useCallback(
    async (text, explicitTarget) => {
      if (!text || typeof text !== 'string') return text;
      const trimmed = text.trim();
      if (!trimmed) return text;

      const target = explicitTarget || lang;
      if (target === 'en') return text;

      const cacheKey = `${target}:${text}`;
      if (dynamicMemoryCache.has(cacheKey)) {
        return dynamicMemoryCache.get(cacheKey);
      }

      if (!dynStorageRef.current[target]) {
        dynStorageRef.current[target] = hydrateDynStorageToMemory(target);
        if (dynamicMemoryCache.has(cacheKey)) {
          return dynamicMemoryCache.get(cacheKey);
        }
      }

      if (inFlightDynRequests.has(cacheKey)) {
        return inFlightDynRequests.get(cacheKey);
      }

      const promise = (async () => {
        try {
          if (!backendTranslateDown) {
            try {
              const backendRes = await translateBatchViaBackend([['text', text]], target);
              if (backendRes?.text) {
                dynamicMemoryCache.set(cacheKey, backendRes.text);
                dynStorageRef.current[target][text] = backendRes.text;
                writeDynCache(target, dynStorageRef.current[target]);
                return backendRes.text;
              }
            } catch {
              // Fast fallback to GTX
            }
          }

          const gtxTranslated = await translateSingleViaGtx(text, target);
          if (gtxTranslated) {
            dynamicMemoryCache.set(cacheKey, gtxTranslated);
            dynStorageRef.current[target][text] = gtxTranslated;
            writeDynCache(target, dynStorageRef.current[target]);
            return gtxTranslated;
          }
          return text;
        } catch {
          return text;
        } finally {
          inFlightDynRequests.delete(cacheKey);
        }
      })();

      inFlightDynRequests.set(cacheKey, promise);
      return promise;
    },
    [lang]
  );

  const value = useMemo(
    () => ({
      lang,
      currentLanguage,
      languages: LANGUAGES,
      setLanguage,
      t,
      translateDynamic,
      isTranslating,
      translationProgress,
      isTransitioning,
    }),
    [
      lang,
      currentLanguage,
      setLanguage,
      t,
      translateDynamic,
      isTranslating,
      translationProgress,
      isTransitioning,
    ]
  );

  return (
    <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used inside LanguageProvider');
  }
  return context;
}

/**
 * Convenience hook for components rendering dynamic strings (e.g. BNS descriptions,
 * AI follow-up questions, FIR narratives, tracking statuses) so they reactively translate
 * whenever the active language changes, with instant memory cache hits.
 */
export function useDynamicText(text) {
  const { lang, translateDynamic } = useLanguage();
  const cacheKey = text && lang !== 'en' ? `${lang}:${text}` : '';
  const syncCached = cacheKey ? dynamicMemoryCache.get(cacheKey) : null;

  const [output, setOutput] = useState(() => syncCached || text);

  useEffect(() => {
    let active = true;
    if (!text || lang === 'en') {
      setOutput(text);
      return undefined;
    }

    const hit = dynamicMemoryCache.get(`${lang}:${text}`);
    if (hit) {
      setOutput(hit);
      return undefined;
    }

    translateDynamic(text, lang).then((translated) => {
      if (active && translated) {
        setOutput(translated);
      }
    });

    return () => {
      active = false;
    };
  }, [text, lang, translateDynamic]);

  if (lang === 'en') return text;
  return syncCached || output;
}

export default LanguageContext;
