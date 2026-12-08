import {
  CACHE_DATABASE_NAME,
  CACHE_POLICIES,
  CACHE_SCHEMA_VERSION,
  type CacheResource,
  type CacheScope,
} from "./policy";

type CacheEntry = {
  key: string;
  scope: string;
  resource: CacheResource;
  value: unknown;
  schemaVersion: number;
  fetchedAt: number;
  expiresAt: number | null;
  revision: string | null;
  payloadBytes: number;
};

type GenerationRecord = {
  key: string;
  scope: string;
  resource: CacheResource;
  generation: number;
};

type CacheStoreName = "persistent" | "temporary";
const METADATA_STORE = "metadata";

const STORE_NAMES: CacheStoreName[] = ["persistent", "temporary"];
const pendingRequests = new Map<string, Promise<unknown>>();
let databaseRequest: Promise<IDBDatabase> | null = null;
let cacheChannel: BroadcastChannel | null = null;
let persistentStorageRequest: Promise<void> | null = null;

const requestPersistentStorage = () => {
  if (
    persistentStorageRequest
    || typeof navigator === "undefined"
    || typeof navigator.storage?.persist !== "function"
  ) {
    return;
  }
  persistentStorageRequest = navigator.storage.persist()
    .then((granted) => {
      if (!granted) {
        console.info("The browser did not grant persistent storage for the local cache.");
      }
    })
    .catch((error: unknown) => {
      persistentStorageRequest = null;
      console.warn("Unable to request persistent browser storage for the local cache.", error);
    });
};

const cacheScopeKey = (scope: CacheScope) => {
  if (scope.role === "public") return "public";
  if (!Number.isSafeInteger(scope.accountId) || scope.accountId < 1) {
    throw new Error("A valid account ID is required for private cache data.");
  }
  return `${scope.role}:${scope.accountId}`;
};

const stableSerialize = (value: unknown): string => {
  if (Array.isArray(value)) {
    return `[${value.map(stableSerialize).join(",")}]`;
  }
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right));
    return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${stableSerialize(item)}`).join(",")}}`;
  }
  const serialized = JSON.stringify(value);
  return serialized === undefined ? "null" : serialized;
};

const makeCacheKey = (
  scope: CacheScope,
  resource: CacheResource,
  params: unknown,
) => `${CACHE_SCHEMA_VERSION}:${cacheScopeKey(scope)}:${resource}:${stableSerialize(params)}`;

const makeCacheChannel = () => {
  if (cacheChannel || typeof BroadcastChannel === "undefined") return;
  cacheChannel = new BroadcastChannel("rooista-local-cache");
  cacheChannel.addEventListener("message", (event: MessageEvent<{ resource?: string; scope?: string }>) => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("rooista:local-cache-updated", { detail: event.data }));
    }
  });
};

const notifyCacheChange = (resource: CacheResource, scope: string) => {
  makeCacheChannel();
  cacheChannel?.postMessage({ resource, scope });
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("rooista:local-cache-updated", {
      detail: { resource, scope },
    }));
  }
};

const openDatabase = (): Promise<IDBDatabase> => {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB is unavailable in this browser."));
  }
  if (databaseRequest) return databaseRequest;

  const openingRequest = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(CACHE_DATABASE_NAME, CACHE_SCHEMA_VERSION);
    request.onupgradeneeded = (event) => {
      const database = request.result;
      const transaction = request.transaction;
      const oldVersion = (event as IDBVersionChangeEvent).oldVersion;
      if (transaction && oldVersion > 0 && oldVersion < CACHE_SCHEMA_VERSION) {
        for (const storeName of STORE_NAMES) {
          if (database.objectStoreNames.contains(storeName)) {
            transaction.objectStore(storeName).clear();
          }
        }
        if (database.objectStoreNames.contains(METADATA_STORE)) {
          transaction.objectStore(METADATA_STORE).clear();
        }
      }
      for (const storeName of STORE_NAMES) {
        const store = database.objectStoreNames.contains(storeName)
          ? transaction?.objectStore(storeName)
          : database.createObjectStore(storeName, { keyPath: "key" });
        if (store && !store.indexNames.contains("scope")) {
          store.createIndex("scope", "scope");
        }
        if (store && !store.indexNames.contains("resource")) {
          store.createIndex("resource", "resource");
        }
        if (store && !store.indexNames.contains("expiresAt")) {
          store.createIndex("expiresAt", "expiresAt");
        }
        if (store && !store.indexNames.contains("scopeResource")) {
          store.createIndex("scopeResource", ["scope", "resource"]);
        }
      }
      const metadata = database.objectStoreNames.contains(METADATA_STORE)
        ? transaction?.objectStore(METADATA_STORE)
        : database.createObjectStore(METADATA_STORE, { keyPath: "key" });
      if (metadata && !metadata.indexNames.contains("scopeResource")) {
        metadata.createIndex("scopeResource", ["scope", "resource"]);
      }
      if (metadata && !metadata.indexNames.contains("scope")) {
        metadata.createIndex("scope", "scope");
      }
      if (metadata && !metadata.indexNames.contains("resource")) {
        metadata.createIndex("resource", "resource");
      }
    };
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      requestPersistentStorage();
      resolve(request.result);
    };
    request.onerror = () => reject(request.error ?? new Error("Failed to open the local cache."));
    request.onblocked = () => reject(new Error("The local cache upgrade is blocked by another tab."));
  }).catch((error: unknown): never => {
    databaseRequest = null;
    throw error;
  });
  databaseRequest = openingRequest;
  return openingRequest;
};

const waitForTransaction = (transaction: IDBTransaction) => new Promise<void>((resolve, reject) => {
  transaction.oncomplete = () => resolve();
  transaction.onabort = () => reject(transaction.error ?? new Error("The local cache transaction was aborted."));
  transaction.onerror = () => reject(transaction.error ?? new Error("The local cache transaction failed."));
});

const requestResult = <T,>(request: IDBRequest<T>) => new Promise<T>((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error ?? new Error("The local cache request failed."));
});

const isValidEntry = (value: unknown): value is CacheEntry => {
  if (!value || typeof value !== "object") return false;
  const entry = value as Partial<CacheEntry>;
  return typeof entry.key === "string"
    && typeof entry.scope === "string"
    && typeof entry.resource === "string"
    && entry.resource in CACHE_POLICIES
    && entry.schemaVersion === CACHE_SCHEMA_VERSION
    && typeof entry.fetchedAt === "number"
    && Number.isFinite(entry.fetchedAt)
    && (entry.expiresAt === null || (typeof entry.expiresAt === "number" && Number.isFinite(entry.expiresAt)))
    && (entry.revision === null || typeof entry.revision === "string")
    && typeof entry.payloadBytes === "number"
    && Number.isFinite(entry.payloadBytes)
    && entry.payloadBytes >= 0
    && "value" in entry;
};

const isValidGenerationRecord = (value: unknown): value is GenerationRecord =>
  Boolean(value)
  && typeof value === "object"
  && typeof (value as GenerationRecord).key === "string"
  && typeof (value as GenerationRecord).scope === "string"
  && typeof (value as GenerationRecord).resource === "string"
  && (value as GenerationRecord).resource in CACHE_POLICIES
  && Number.isSafeInteger((value as GenerationRecord).generation)
  && (value as GenerationRecord).generation >= 0;

const readEntry = async (
  key: string,
  storeName: CacheStoreName,
  maxPayloadBytes: number,
): Promise<CacheEntry | null> => {
  const database = await openDatabase();
  const transaction = database.transaction(storeName, "readwrite");
  const transactionDone = waitForTransaction(transaction);
  try {
    const store = transaction.objectStore(storeName);
    const value = await requestResult(store.get(key));
    if (value === undefined) {
      await transactionDone;
      return null;
    }
    if (!isValidEntry(value)) {
      store.delete(key);
      await transactionDone;
      return null;
    }
    const invalidExpiration = storeName === "temporary"
      ? value.expiresAt === null || value.expiresAt <= value.fetchedAt
      : value.expiresAt !== null;
    if (
      invalidExpiration
      || value.payloadBytes > maxPayloadBytes
      || (value.expiresAt !== null && Date.now() >= value.expiresAt)
    ) {
      store.delete(key);
      await transactionDone;
      return null;
    }
    await transactionDone;
    return value;
  } catch (error) {
    await transactionDone.catch(() => undefined);
    throw error;
  }
};

const getGeneration = async (scope: string, resource: CacheResource) => {
  const key = `${scope}:${resource}`;
  const database = await openDatabase();
  const transaction = database.transaction(METADATA_STORE, "readwrite");
  const transactionDone = waitForTransaction(transaction);
  const store = transaction.objectStore(METADATA_STORE);
  const request = store.get(key);
  let generation = 0;
  request.onsuccess = () => {
    const record = request.result;
    if (isValidGenerationRecord(record)) {
      generation = record.generation;
    } else {
      store.put({ key, scope, resource, generation } satisfies GenerationRecord);
    }
  };
  await transactionDone;
  return generation;
};

const payloadSize = (value: unknown) => {
  const serialized = JSON.stringify(value);
  if (serialized === undefined) throw new Error("Cache data could not be serialized.");
  return new Blob([serialized]).size;
};

const writeEntry = async (
  entry: CacheEntry,
  storeName: CacheStoreName,
  maxEntries: number,
  maxPayloadBytes: number,
  expectedGeneration: number,
) => {
  if (entry.payloadBytes > maxPayloadBytes) {
    console.warn(`Skipping oversized ${entry.resource} cache entry (${entry.payloadBytes} bytes).`);
    return;
  }
  const database = await openDatabase();
  const transaction = database.transaction([storeName, METADATA_STORE], "readwrite");
  const transactionDone = waitForTransaction(transaction);
  const store = transaction.objectStore(storeName);
  const metadataRequest = transaction.objectStore(METADATA_STORE).get(`${entry.scope}:${entry.resource}`);
  metadataRequest.onsuccess = () => {
    const metadata = metadataRequest.result;
    if (!isValidGenerationRecord(metadata) || metadata.generation !== expectedGeneration) return;

    const existingRequest = store.get(entry.key);
    existingRequest.onsuccess = () => {
      const existing = existingRequest.result;
      if (isValidEntry(existing) && existing.fetchedAt > entry.fetchedAt) return;

      store.put(entry);
      const entriesRequest = store.index("scopeResource").getAll(
        IDBKeyRange.only([entry.scope, entry.resource]),
      );
      entriesRequest.onsuccess = () => {
        const entries = (entriesRequest.result as unknown[]).filter(isValidEntry)
          .sort((left, right) => left.fetchedAt - right.fetchedAt);
        while (entries.length > maxEntries) {
          const oldest = entries.shift();
          if (oldest) store.delete(oldest.key);
        }
      };
    };
  };
  await transactionDone;
};

const withCrossTabLock = async <T,>(key: string, operation: () => Promise<T>): Promise<T> => {
  if (typeof navigator !== "undefined" && "locks" in navigator) {
    return navigator.locks.request(`rooista-cache:${key}`, operation);
  }
  return operation();
};

const cleanupExpiredTemporaryEntries = async () => {
  const database = await openDatabase();
  const transaction = database.transaction("temporary", "readwrite");
  const transactionDone = waitForTransaction(transaction);
  const store = transaction.objectStore("temporary");
  const request = store.index("expiresAt").getAll(IDBKeyRange.upperBound(Date.now()));
  request.onsuccess = () => {
    for (const value of request.result as unknown[]) {
      if (isValidEntry(value)) store.delete(value.key);
    }
  };
  await transactionDone;
};

type CacheOptions = {
  getRevision?: () => Promise<string>;
  getFetchedRevision?: () => string | null;
};

const readCurrentEntry = async (
  key: string,
  resource: CacheResource,
  policy: (typeof CACHE_POLICIES)[CacheResource],
  options: CacheOptions,
) => {
  const cached = await readEntry(key, policy.store, policy.maxPayloadBytes);
  if (!cached || policy.store === "temporary") return cached;
  if (!options.getRevision) {
    console.error(`Persistent ${resource} caching requires a server revision check.`);
    return null;
  }
  try {
    const revision = await options.getRevision();
    return cached.revision === revision ? cached : null;
  } catch (error) {
    console.error(`Unable to check the ${resource} server revision; refreshing from the API.`, error);
    return null;
  }
};

export const getCachedOrFetch = async <T,>(
  resource: CacheResource,
  scope: CacheScope,
  params: unknown,
  fetcher: () => Promise<T>,
  options: CacheOptions = {},
): Promise<T> => {
  const policy = CACHE_POLICIES[resource];
  const scopeKey = cacheScopeKey(scope);
  const key = makeCacheKey(scope, resource, params);

  if (policy.store === "temporary") {
    try {
      await cleanupExpiredTemporaryEntries();
    } catch (error) {
      console.error("Unable to clean expired temporary cache entries.", error);
    }
  }

  try {
    const cached = await readCurrentEntry(key, resource, policy, options);
    if (cached) return cached.value as T;
  } catch (error) {
    console.error(`Unable to read ${resource} from IndexedDB; using the API response.`, error);
  }

  const pendingRequest = pendingRequests.get(key);
  if (pendingRequest) return pendingRequest as Promise<T>;

  const operation = withCrossTabLock(key, async () => {
    try {
      const cached = await readCurrentEntry(key, resource, policy, options);
      if (cached) return cached.value as T;
    } catch (error) {
      console.error(`Unable to recheck ${resource} in IndexedDB; using the API response.`, error);
    }

    let generation: number | null = null;
    try {
      generation = await getGeneration(scopeKey, resource);
    } catch (error) {
      console.error(`Unable to read ${resource} cache generation; skipping its cache write.`, error);
    }
    const fetchedAt = Date.now();
    const value = await fetcher();
    let cacheRevision: string | null = null;
    if (policy.store === "persistent" && options.getFetchedRevision) {
      try {
        const revision = options.getFetchedRevision();
        if (typeof revision === "string" && revision) {
          cacheRevision = revision;
        } else {
          console.warn(`The ${resource} response did not include a server revision; skipping its cache write.`);
        }
      } catch (error) {
        console.error(`Unable to read the ${resource} response revision; skipping its cache write.`, error);
      }
    }
    const canWriteEntry = policy.store === "temporary" || cacheRevision !== null;
    if (generation !== null && canWriteEntry) {
      try {
        const entry: CacheEntry = {
          key,
          scope: scopeKey,
          resource,
          value,
          schemaVersion: CACHE_SCHEMA_VERSION,
          fetchedAt,
          expiresAt: policy.ttlMs === null ? null : Date.now() + policy.ttlMs,
          revision: cacheRevision,
          payloadBytes: payloadSize(value),
        };
        await writeEntry(entry, policy.store, policy.maxEntries, policy.maxPayloadBytes, generation);
        notifyCacheChange(resource, scopeKey);
      } catch (error) {
        console.error(`Unable to write ${resource} to IndexedDB; the API response will be used.`, error);
      }
    }
    return value;
  });
  pendingRequests.set(key, operation);
  try {
    return await operation;
  } finally {
    if (pendingRequests.get(key) === operation) pendingRequests.delete(key);
  }
};

const invalidateStoreEntries = async (
  storeName: CacheStoreName,
  resource?: CacheResource,
  scope?: string,
) => {
  const database = await openDatabase();
  const transaction = database.transaction([storeName, METADATA_STORE], "readwrite");
  const transactionDone = waitForTransaction(transaction);
  const cacheStore = transaction.objectStore(storeName);
  const metadataStore = transaction.objectStore(METADATA_STORE);
  const indexName = scope && resource ? "scopeResource" : scope ? "scope" : resource ? "resource" : null;
  const query = scope && resource
    ? IDBKeyRange.only([scope, resource])
    : scope
      ? IDBKeyRange.only(scope)
      : resource
        ? IDBKeyRange.only(resource)
        : null;

  if (indexName && query) {
    const entriesRequest = cacheStore.index(indexName).getAll(query);
    entriesRequest.onsuccess = () => {
      for (const value of entriesRequest.result as unknown[]) {
        if (isValidEntry(value) && (!scope || value.scope === scope) && (!resource || value.resource === resource)) {
          cacheStore.delete(value.key);
        }
      }
    };
  }

  const metadataIndexName = scope && resource ? "scopeResource" : scope ? "scope" : resource ? "resource" : null;
  if (metadataIndexName && query) {
    const metadataRequest = metadataStore.index(metadataIndexName).getAll(query);
    metadataRequest.onsuccess = () => {
      for (const value of metadataRequest.result as GenerationRecord[]) {
        if ((!scope || value.scope === scope) && (!resource || value.resource === resource)) {
          metadataStore.put({ ...value, generation: value.generation + 1 });
        }
      }
    };
  }
  await transactionDone;
};

const clearPrivateEntries = async (storeName: CacheStoreName) => {
  const database = await openDatabase();
  const transaction = database.transaction([storeName, METADATA_STORE], "readwrite");
  const transactionDone = waitForTransaction(transaction);
  const cacheStore = transaction.objectStore(storeName);
  const metadataStore = transaction.objectStore(METADATA_STORE);
  const entriesRequest = cacheStore.index("scope").getAll();
  entriesRequest.onsuccess = () => {
    for (const value of entriesRequest.result as unknown[]) {
      if (isValidEntry(value) && value.scope !== "public") cacheStore.delete(value.key);
    }
  };
  const metadataRequest = metadataStore.getAll();
  metadataRequest.onsuccess = () => {
    for (const value of metadataRequest.result as GenerationRecord[]) {
      if (value.scope !== "public") {
        metadataStore.put({ ...value, generation: value.generation + 1 });
      }
    }
  };
  await transactionDone;
};

export const invalidateLocalCacheResource = async (
  resource: CacheResource,
  scope?: CacheScope,
) => {
  const scopeKey = scope ? cacheScopeKey(scope) : undefined;
  for (const storeName of STORE_NAMES) {
    try {
      await invalidateStoreEntries(storeName, resource, scopeKey);
    } catch (error) {
      console.error(`Unable to invalidate ${resource} in IndexedDB.`, error);
    }
  }
  notifyCacheChange(resource, scopeKey ?? "all");
};

export const invalidateLocalCacheResources = async (resources: CacheResource[]) => {
  await Promise.all(resources.map((resource) => invalidateLocalCacheResource(resource)));
};

export const clearPrivateLocalCache = async () => {
  for (const storeName of STORE_NAMES) {
    try {
      await clearPrivateEntries(storeName);
    } catch (error) {
      console.error(`Unable to clear private ${storeName} cache data.`, error);
    }
  }
  notifyCacheChange("user-dashboard-page", "private");
};

export const clearPrivateLocalCacheForScope = async (scope: Exclude<CacheScope, { role: "public" }>) => {
  const scopeKey = cacheScopeKey(scope);
  for (const storeName of STORE_NAMES) {
    try {
      await invalidateStoreEntries(storeName, undefined, scopeKey);
    } catch (error) {
      console.error(`Unable to clear IndexedDB cache data for ${scopeKey}.`, error);
    }
  }
  notifyCacheChange("user-dashboard-page", scopeKey);
};
