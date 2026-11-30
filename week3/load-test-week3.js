/**
 * Week 3: Load Test - Resource Isolation & Docker Limits
 * Membuktikan Docker resource limits bekerja:
 * - CPU di-cap di 0.5 core per container
 * - Memory di-cap di 256 MiB per container
 * - Host OS tidak ikut terdampak
 *
 * Load: 1000 VU brutal (sustained, bukan ramp-up)
 * Jalankan: k6 run week3/load-test-week3.js
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Counter, Trend } from 'k6/metrics';

// Custom metrics
const errorRate    = new Rate('errors');
const successCount = new Counter('successful_requests');
const responseTime = new Trend('response_time_ms');

// Konfigurasi load test: 1000 VU langsung, sustained 3 menit
export const options = {
  stages: [
    { duration: '30s', target: 500 },   // Ramp up cepat ke 500 VU
    { duration: '30s', target: 1000 },  // Langsung ke 1000 VU
    { duration: '3m',  target: 1000 },  // Tahan di 1000 VU (observe resource limits)
    { duration: '30s', target: 0 },     // Ramp down
  ],
  thresholds: {
    // Week 3: threshold lebih longgar karena CPU sengaja di-throttle
    // Tujuan bukan kecepatan, tapi membuktikan isolation
    'http_req_duration': ['p(95)<10000'],  // Max 10 detik untuk p95
    'errors':            ['rate<0.3'],     // Max 30% error (throttling expected)
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://192.168.56.102:8080';

export default function () {
  const startTime = Date.now();

  // Semua request ke catalog - sederhana, konsisten
  const response = http.get(`${BASE_URL}/api/catalog`, {
    timeout: '15s',
    tags: { endpoint: 'catalog' },
  });

  const duration = Date.now() - startTime;
  responseTime.add(duration);

  const success = check(response, {
    // Status 200 (normal) atau 503 (backend throttled) keduanya acceptable
    // Tujuan kita adalah membuktikan container tidak exceed limits
    'status code valid':          (r) => r.status === 200 || r.status === 503,
    'response body not empty':    (r) => r.body.length > 0,
  });

  if (success && response.status === 200) {
    successCount.add(1);
  }
  errorRate.add(!success);

  // Jeda pendek - biarkan throttling terlihat di docker stats
  sleep(0.5);
}

export function handleSummary(data) {
  const avgTime = data.metrics.response_time_ms?.values?.avg || 0;
  const p95Time = data.metrics.http_req_duration?.values?.['p(95)'] || 0;
  const totalReq = data.metrics.http_reqs?.values?.count || 0;
  const failRate = (data.metrics.http_req_failed?.values?.rate || 0) * 100;

  console.log('\n=================================================');
  console.log('   Week 3: Resource Isolation Load Test');
  console.log('=================================================\n');
  console.log('Target: Membuktikan Docker resource limits bekerja');
  console.log('  → CPU container harus mentok di ~50% (0.5 CPU limit)');
  console.log('  → Memory container harus mentok di ~256 MiB');
  console.log('  → Host OS harus tetap responsive\n');
  console.log(`Total Requests  : ${totalReq}`);
  console.log(`Avg Duration    : ${avgTime.toFixed(2)} ms`);
  console.log(`P95 Duration    : ${p95Time.toFixed(2)} ms`);
  console.log(`Error Rate      : ${failRate.toFixed(2)}%`);
  console.log('\nNote: Error rate tinggi = CPU throttling = limits BEKERJA ✅');
  console.log('=================================================\n');

  return {
    'week3-summary.json': JSON.stringify(data, null, 2),
  };
}
