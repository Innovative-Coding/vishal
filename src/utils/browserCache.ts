export const FOUR_HOURS_MS = 4 * 60 * 60 * 1000;
export const DASHBOARD_CACHE_TTL_MS = 15 * 1000;

const DEFAULT_CACHE_TTL_MS = FOUR_HOURS_MS;
const MAX_CACHE_ENTRIES = 100;

type CacheEntry = {
  value: unknown;
  createdAt: number;
  expiresAt: number;
};

const cachedValues = new Map<string, CacheEntry>();
const inFlightRequests = new Map<string, Promise<unknown>>();
const keyVersions = new Map<string, number>();
let cacheGeneration = 0;

const readCachedValue = <T>(key: string, ttlMs: number) => {
  const entry = cachedValues.get(key);
  if (!entry) return { hit: false as const };

  if (
    Date.now() >= entry.expiresAt
    || Date.now() - entry.createdAt >= ttlMs
  ) {
    cachedValues.delete(key);
    return { hit: false as const };
  }

  return { hit: true as const, value: entry.value as T };
};

const storeCachedValue = <T>(key: string, value: T, ttlMs: number) => {
  cachedValues.delete(key);
  cachedValues.set(key, {
    value,
    createdAt: Date.now(),
    expiresAt: Date.now() + Math.max(0, ttlMs),
  });

  while (cachedValues.size > MAX_CACHE_ENTRIES) {
    const oldestKey = cachedValues.keys().next().value;
    if (oldestKey === undefined) break;
    cachedValues.delete(oldestKey);
  }
};

export const getCachedValue = <T>(
  key: string,
  ttlMs = DEFAULT_CACHE_TTL_MS,
): T | null => {
  const cached = readCachedValue<T>(key, ttlMs);
  return cached.hit ? cached.value : null;
};

export const setCachedValue = <T>(
  key: string,
  value: T,
  ttlMs = DEFAULT_CACHE_TTL_MS,
) => {
  keyVersions.set(key, (keyVersions.get(key) ?? 0) + 1);
  inFlightRequests.delete(key);
  storeCachedValue(key, value, ttlMs);
};

export const clearCachedValue = (key: string) => {
  keyVersions.set(key, (keyVersions.get(key) ?? 0) + 1);
  cachedValues.delete(key);
  inFlightRequests.delete(key);
};

export const invalidateCache = clearCachedValue;

export const invalidateCacheByPrefix = (prefix: string) => {
  const keys = new Set([
    ...cachedValues.keys(),
    ...inFlightRequests.keys(),
    ...keyVersions.keys(),
  ]);
  for (const key of keys) {
    if (key.startsWith(prefix)) clearCachedValue(key);
  }
};

export const clearAllCachedValues = () => {
  cacheGeneration += 1;
  cachedValues.clear();
  inFlightRequests.clear();
  keyVersions.clear();
};

export const fetchWithCache = <T>(
  key: string,
  fetcher: () => Promise<T>,
  ttlMs = DEFAULT_CACHE_TTL_MS,
): Promise<T> => {
  const cached = readCachedValue<T>(key, ttlMs);
  if (cached.hit) return Promise.resolve(cached.value);

  const inFlightRequest = inFlightRequests.get(key);
  if (inFlightRequest) return inFlightRequest as Promise<T>;

  const generationAtStart = cacheGeneration;
  const versionAtStart = keyVersions.get(key) ?? 0;
  const request = Promise.resolve()
    .then(fetcher)
    .then((value) => {
      if (
        generationAtStart === cacheGeneration
        && versionAtStart === (keyVersions.get(key) ?? 0)
        && inFlightRequests.get(key) === request
      ) {
        storeCachedValue(key, value, ttlMs);
      }
      return value;
    })
    .finally(() => {
      if (inFlightRequests.get(key) === request) {
        inFlightRequests.delete(key);
      }
    });
  inFlightRequests.set(key, request);
  return request;
};

export const getStoredPanelSection = <T extends string>(
  role: string,
  fallback: T,
): T => {
  if (typeof window === "undefined") return fallback;

  const value = window.localStorage.getItem(`rooista:panel-section:${role}`);
  return (value as T) || fallback;
};

export const setStoredPanelSection = <T extends string>(
  role: string,
  section: T,
) => {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(`rooista:panel-section:${role}`, section);
};

export const getLastVisitedPath = () => {
  if (typeof window === "undefined") return "/";
  return window.localStorage.getItem("rooista:last-visited-path") || "/";
};

export const setLastVisitedPath = (path: string) => {
  if (typeof window === "undefined") return;
  window.localStorage.setItem("rooista:last-visited-path", path);
};
