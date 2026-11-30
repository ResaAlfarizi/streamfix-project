/**
 * Week 5: Load Test - Redis Caching & Database Sharding
 * A/B Testing:
 *   Test A (scenario: no_cache) → bypass Redis, query langsung ke PostgreSQL
 *   Test B (scenario: with_cache) → query ke Redis dulu, MISS baru ke DB
 *
 * Jalankan: k6 run week5/load-test-week5.js
 * Pastikan: DB sudah ada data, Redis sudah running
 */

import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Rate, Counter, Trend } from 'k6/metrics';

// Metrics
const cacheHit       = new Counter('cache_hit_count');
const cacheMiss      = new Counter('cache_miss_count');
const dbDirectErrors = new Rate('db_direct_errors');
const cachedErrors   = new Rate('cached_errors');
const dbDuration     = new Trend('db_direct_duration_ms');
const cacheDuration  = new Trend('cached_duration_ms');

export const options = {
  scenarios: {
    // ===========================
    // TEST A: Tanpa cache (direct ke DB)
    // Jalankan lebih dulu, lalu bandingkan
    // ===========================
    no_cache: {
      executor: 'ramping-vus',
      exec: 'testNoCache',
      startVUs: 0,
      stages: [
        { duration: '30s', target: 300 },
        { duration: '1m',  target: 1000 },
        { duration: '1m',  target: 1000 }, // Sustained - observe DB CPU
        { duration: '30s', target: 0 },
      ],
      gracefulRampDown: '10s',
    },

    // ===========================
    // TEST B: Dengan Redis cache
    // Mulai setelah Test A selesai (startTime)
    // ===========================
    with_cache: {
      executor: 'ramping-vus',
      exec: 'testWithCache',
      startVUs: 0,
      stages: [
        { duration: '30s', target: 300 },
        { duration: '1m',  target: 1000 },
        { duration: '1m',  target: 1000 }, // Sustained - observe Redis HIT rate
        { duration: '30s', target: 0 },
      ],
      startTime: '3m30s', // Mulai setelah Test A selesai
      gracefulRampDown: '10s',
    },
  },

  thresholds: {
    // Test A: DB langsung → response time tinggi itu normal
    'http_req_duration{scenario:no_cache}':   ['p(95)<8000'],
    // Test B: Dari cache → harus jauh lebih cepat
    'http_req_duration{scenario:with_cache}': ['p(95)<500'],
    // Error minimal
    'db_direct_errors':  ['rate<0.2'],
    'cached_errors':     ['rate<0.05'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://192.168.56.102:8080';

// ===========================
// TEST A: Direct ke Database (no cache)
// ===========================
export function testNoCache() {
  group('Direct DB Query (No Cache)', function () {
    const start = Date.now();

    // Request ke catalog - force bypass cache jika ada query param
    // Backend harus di-set untuk skip cache (atau Redis dimatikan)
    const res = http.get(`${BASE_URL}/api/catalog`, {
      headers: { 'Cache-Control': 'no-cache' },
      timeout: '15s',
      tags: { type: 'no-cache' },
    });

    dbDuration.add(Date.now() - start);

    const ok = check(res, {
      'no-cache: status 200':          (r) => r.status === 200,
      'no-cache: source is database':  (r) => {
        try {
          const body = JSON.parse(r.body);
          // Idealnya response menampilkan source: 'database'
          return body.source === 'database' || body.success === true;
        } catch { return r.status === 200; }
      },
    });

    dbDirectErrors.add(!ok);
  });

  sleep(0.5);
}

// ===========================
// TEST B: Dengan Redis Cache
// ===========================
export function testWithCache() {
  group('Redis Cache Query', function () {
    const start = Date.now();

    const res = http.get(`${BASE_URL}/api/catalog`, {
      timeout: '5s',
      tags: { type: 'with-cache' },
    });

    cacheDuration.add(Date.now() - start);

    const ok = check(res, {
      'cached: status 200':     (r) => r.status === 200,
      'cached: has videos':     (r) => {
        try {
          const body = JSON.parse(r.body);
          return Array.isArray(body.videos) && body.videos.length > 0;
        } catch { return false; }
      },
      'cached: fast response':  (r) => r.timings.duration < 500,
    });

    // Track cache HIT vs MISS dari response body
    if (res.status === 200) {
      try {
        const body = JSON.parse(res.body);
        if (body.source === 'cache') {
          cacheHit.add(1);
        } else {
          cacheMiss.add(1);
        }
      } catch {
        cacheMiss.add(1);
      }
    }

    cachedErrors.add(!ok);
  });

  // Test sharding: request video per ID (ganjil/genap)
  group('Shard Routing Test', function () {
    // Video ID genap → Shard 1
    const evenId = (Math.floor(Math.random() * 8) + 1) * 2; // 2, 4, 6, 8, 10, 12, 14, 16
    // Video ID ganjil → Shard 2
    const oddId  = (Math.floor(Math.random() * 8)) * 2 + 1; // 1, 3, 5, 7, 9, 11, 13, 15

    const resEven = http.get(`${BASE_URL}/api/catalog/${evenId}`, {
      timeout: '5s',
      tags: { shard: 'shard1-even' },
    });

    const resOdd = http.get(`${BASE_URL}/api/catalog/${oddId}`, {
      timeout: '5s',
      tags: { shard: 'shard2-odd' },
    });

    check(resEven, {
      'shard1 (even): 200 or 404': (r) => r.status === 200 || r.status === 404,
    });

    check(resOdd, {
      'shard2 (odd): 200 or 404': (r) => r.status === 200 || r.status === 404,
    });
  });

  sleep(0.3);
}

export function handleSummary(data) {
  const noCacheAvg  = data.metrics.db_direct_duration_ms?.values?.avg || 0;
  const cacheAvg    = data.metrics.cached_duration_ms?.values?.avg || 0;
  const hitCount    = data.metrics.cache_hit_count?.values?.count || 0;
  const missCount   = data.metrics.cache_miss_count?.values?.count || 0;
  const totalCache  = hitCount + missCount;
  const hitRate     = totalCache > 0 ? (hitCount / totalCache * 100) : 0;

  const improvement = (noCacheAvg > 0 && cacheAvg > 0)
    ? ((noCacheAvg - cacheAvg) / noCacheAvg * 100).toFixed(1)
    : 'N/A';

  const noCacheP95 = data.metrics['http_req_duration{type:no-cache}']?.values?.['p(95)'] || 0;
  const cacheP95   = data.metrics['http_req_duration{type:with-cache}']?.values?.['p(95)'] || 0;

  console.log('\n=================================================');
  console.log('   Week 5: Redis Caching & Sharding - Comparison');
  console.log('=================================================\n');
  console.log('TEST A - Direct Database (No Cache):');
  console.log(`  Avg Duration  : ${noCacheAvg.toFixed(2)} ms`);
  console.log(`  P95 Duration  : ${noCacheP95.toFixed(2)} ms`);
  console.log(`  Error Rate    : ${((data.metrics.db_direct_errors?.values?.rate || 0) * 100).toFixed(2)}%\n`);
  console.log('TEST B - Redis Cache:');
  console.log(`  Avg Duration  : ${cacheAvg.toFixed(2)} ms`);
  console.log(`  P95 Duration  : ${cacheP95.toFixed(2)} ms`);
  console.log(`  Error Rate    : ${((data.metrics.cached_errors?.values?.rate || 0) * 100).toFixed(2)}%`);
  console.log(`  Cache Hits    : ${hitCount}`);
  console.log(`  Cache Misses  : ${missCount}`);
  console.log(`  Cache Hit Rate: ${hitRate.toFixed(2)}%\n`);
  console.log(`Performance Improvement : ${improvement}% lebih cepat dengan cache\n`);
  console.log('Sukses jika:');
  console.log('  ✅ Cache avg duration < 100ms');
  console.log('  ✅ Cache hit rate > 90%');
  console.log('  ✅ DB CPU drop drastis (cek docker stats)');
  console.log('=================================================\n');

  return {
    'week5-summary.json': JSON.stringify(data, null, 2),
  };
}
