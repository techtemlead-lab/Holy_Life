export const CACHE_TAGS = {
  cmsBranding: "cms:branding",
  cmsNavigation: "cms:navigation",
  cmsPages: "cms:pages",
  navigationVisibility: "navigation:visibility",
  runtimeSettings: "settings:runtime",
  healthcareDoctors: "healthcare:doctors",
  commerceCatalog: "commerce:catalog",
  learningCourses: "learning:courses",
} as const;

export type CacheTag = (typeof CACHE_TAGS)[keyof typeof CACHE_TAGS];

type CacheEntry = {
  value: unknown;
  expiresAt: number;
  tags: ReadonlySet<string>;
};

type CacheState = {
  entries: Map<string, CacheEntry>;
  inFlight: Map<string, Promise<unknown>>;
  maxEntries: number;
  hits: number;
  misses: number;
  invalidations: number;
};

const DEFAULT_MAX_ENTRIES = 500;

declare global {
  var __holyLifeRuntimeCache: CacheState | undefined;
}

function getCacheState(): CacheState {
  if (!globalThis.__holyLifeRuntimeCache) {
    globalThis.__holyLifeRuntimeCache = {
      entries: new Map(),
      inFlight: new Map(),
      maxEntries: DEFAULT_MAX_ENTRIES,
      hits: 0,
      misses: 0,
      invalidations: 0,
    };
  }
  return globalThis.__holyLifeRuntimeCache;
}

export type CachedQueryOptions = {
  ttlMs: number;
  tags: readonly string[];
  allowInTest?: boolean;
};

export async function cachedQuery<T>(
  key: string,
  options: CachedQueryOptions,
  loader: () => Promise<T>,
): Promise<T> {
  if (process.env.NODE_ENV === "test" && !options.allowInTest) {
    return loader();
  }
  if (options.ttlMs <= 0) {
    return loader();
  }

  const state = getCacheState();
  const now = Date.now();
  const existing = state.entries.get(key);

  if (existing) {
    if (existing.expiresAt > now) {
      // Refresh LRU insertion order
      state.entries.delete(key);
      state.entries.set(key, existing);
      state.hits += 1;
      return existing.value as T;
    }
    state.entries.delete(key);
  }

  const pending = state.inFlight.get(key);
  if (pending) {
    state.hits += 1;
    return pending as Promise<T>;
  }

  state.misses += 1;
  const promise = loader()
    .then((value) => {
      // Evict oldest entries if at capacity
      while (state.entries.size >= state.maxEntries) {
        const oldestKey = state.entries.keys().next().value;
        if (oldestKey === undefined) break;
        state.entries.delete(oldestKey);
      }
      state.entries.set(key, {
        value,
        expiresAt: Date.now() + options.ttlMs,
        tags: new Set(options.tags),
      });
      return value;
    })
    .finally(() => {
      state.inFlight.delete(key);
    });

  state.inFlight.set(key, promise);
  return promise;
}

export function invalidateCacheTags(...tags: string[]): number {
  const state = getCacheState();
  if (tags.length === 0) return 0;
  const tagSet = new Set(tags);
  let removed = 0;

  for (const [key, entry] of state.entries.entries()) {
    let matches = false;
    for (const tag of entry.tags) {
      if (tagSet.has(tag)) {
        matches = true;
        break;
      }
    }
    if (matches) {
      state.entries.delete(key);
      removed += 1;
    }
  }

  state.invalidations += removed;
  return removed;
}

export function clearRuntimeCache(): number {
  const state = getCacheState();
  const cleared = state.entries.size;
  state.entries.clear();
  state.inFlight.clear();
  state.invalidations += cleared;
  return cleared;
}

export function resetRuntimeCacheForTests(maxEntries = DEFAULT_MAX_ENTRIES): void {
  globalThis.__holyLifeRuntimeCache = {
    entries: new Map(),
    inFlight: new Map(),
    maxEntries,
    hits: 0,
    misses: 0,
    invalidations: 0,
  };
}

export type RuntimeCacheStats = {
  entries: number;
  maxEntries: number;
  hits: number;
  misses: number;
  hitRatePercent: number;
  invalidations: number;
};

export function getRuntimeCacheStats(): RuntimeCacheStats {
  const state = getCacheState();
  const totalLookups = state.hits + state.misses;
  const hitRatePercent =
    totalLookups === 0 ? 0 : Math.round((state.hits / totalLookups) * 1000) / 10;
  return {
    entries: state.entries.size,
    maxEntries: state.maxEntries,
    hits: state.hits,
    misses: state.misses,
    hitRatePercent,
    invalidations: state.invalidations,
  };
}
