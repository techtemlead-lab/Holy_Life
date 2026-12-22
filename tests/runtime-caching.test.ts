import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  CACHE_TAGS,
  cachedQuery,
  clearRuntimeCache,
  getRuntimeCacheStats,
  invalidateCacheTags,
  resetRuntimeCacheForTests,
} from "../src/lib/cache/runtime-cache";

const read = (path: string) => readFileSync(path, "utf8");

test("cachedQuery caches values, deduplicates in-flight calls, and expires after TTL", async () => {
  resetRuntimeCacheForTests(10);
  let calls = 0;
  const loader = async () => {
    calls += 1;
    await new Promise((resolve) => setTimeout(resolve, 15));
    return `value-${calls}`;
  };

  // Concurrent requests share a single loader call
  const [a, b] = await Promise.all([
    cachedQuery("k1", { ttlMs: 120, tags: [CACHE_TAGS.cmsBranding], allowInTest: true }, loader),
    cachedQuery("k1", { ttlMs: 120, tags: [CACHE_TAGS.cmsBranding], allowInTest: true }, loader),
  ]);
  assert.equal(a, "value-1");
  assert.equal(b, "value-1");
  assert.equal(calls, 1);

  // Subsequent hit avoids loader
  const c = await cachedQuery("k1", { ttlMs: 120, tags: [CACHE_TAGS.cmsBranding], allowInTest: true }, loader);
  assert.equal(c, "value-1");
  assert.equal(calls, 1);

  // Wait for TTL expiry
  await new Promise((resolve) => setTimeout(resolve, 140));
  const d = await cachedQuery("k1", { ttlMs: 120, tags: [CACHE_TAGS.cmsBranding], allowInTest: true }, loader);
  assert.equal(d, "value-2");
  assert.equal(calls, 2);

  const stats = getRuntimeCacheStats();
  assert.equal(stats.entries, 1);
  assert.ok(stats.hits >= 2);
  assert.equal(stats.misses, 2);
});

test("invalidateCacheTags evicts only matching tags and enforces LRU cap", async () => {
  resetRuntimeCacheForTests(2);
  await cachedQuery("nav", { ttlMs: 5000, tags: [CACHE_TAGS.cmsNavigation], allowInTest: true }, async () => "n");
  await cachedQuery("shop", { ttlMs: 5000, tags: [CACHE_TAGS.commerceCatalog], allowInTest: true }, async () => "s");
  // Touch "nav" so "shop" is LRU
  await cachedQuery("nav", { ttlMs: 5000, tags: [CACHE_TAGS.cmsNavigation], allowInTest: true }, async () => "n2");
  await cachedQuery("course", { ttlMs: 5000, tags: [CACHE_TAGS.learningCourses], allowInTest: true }, async () => "c");

  assert.equal(getRuntimeCacheStats().entries, 2);
  const evicted = invalidateCacheTags(CACHE_TAGS.cmsNavigation);
  assert.equal(evicted, 1);
  assert.equal(getRuntimeCacheStats().entries, 1);

  const cleared = clearRuntimeCache();
  assert.equal(cleared, 1);
  assert.equal(getRuntimeCacheStats().entries, 0);
});

test("hot queries, HTTP compression, static cache headers, ETag 304, and purge API are wired", () => {
  for (const path of [
    "src/lib/cms/queries.ts",
    "src/lib/navigation/runtime.ts",
    "src/lib/settings/runtime.ts",
    "src/lib/appointments/queries.ts",
    "src/lib/commerce/queries.ts",
    "src/lib/learning/queries.ts",
  ]) {
    assert.match(read(path), /cachedQuery\(/);
  }

  assert.match(read("src/lib/navigation/runtime.ts"), /invalidateCacheTags\(CACHE_TAGS\.navigationVisibility\)/);
  assert.match(read("src/lib/settings/runtime.ts"), /invalidateCacheTags\(CACHE_TAGS\.runtimeSettings\)/);
  assert.match(read("src/lib/commerce/service.ts"), /invalidateCacheTags\(CACHE_TAGS\.commerceCatalog\)/);
  assert.match(read("src/app/api/admin/website/settings/route.ts"), /invalidateCacheTags\(CACHE_TAGS\.cmsBranding\)/);

  const nextConfig = read("next.config.ts");
  assert.match(nextConfig, /compress:\s*true/);
  assert.match(nextConfig, /minimumCacheTTL:\s*3600/);
  assert.match(nextConfig, /stale-while-revalidate=604800/);

  const mediaRoute = read("src/app/api/media/[key]/route.ts");
  assert.match(mediaRoute, /if-none-match/);
  assert.match(mediaRoute, /status:\s*304/);

  const doctorImageRoute = read("src/app/api/doctors/[doctorId]/image/route.ts");
  assert.match(doctorImageRoute, /if-none-match/);
  assert.match(doctorImageRoute, /status:\s*304/);
  assert.match(doctorImageRoute, /public, max-age=300, stale-while-revalidate=3600/);
  assert.match(doctorImageRoute, /private, no-store, max-age=0/);

  const cacheApi = read("src/app/api/super-admin/settings/cache/route.ts");
  assert.match(cacheApi, /assertSameOrigin\(request\)/);
  assert.match(cacheApi, /session\.user\.isSuperAdmin/);
  assert.match(cacheApi, /clearRuntimeCache\(\)/);
});
