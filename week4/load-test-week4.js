/**
 * Week 4: Load Test - Partial Failure & Graceful Degradation
 * Scenario:
 *   1. 1000 VU menghantam sistem (catalog + playback)
 *   2. Di tengah load test, Backend dimatikan (via script terpisah)
 *   3. Verifikasi: catalog tetap respond, playback graceful error
 *
 * Jalankan: k6 run week4/load-test-week4.js
 * Di terminal lain saat load test berjalan: bash scripts/week4-kill-backend.sh
 */

import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Counter, Trend } from 'k6/metrics';

// Custom metrics per endpoint
const catalogErrors   = new Rate('catalog_errors');
const playbackErrors  = new Rate('playback_errors');
const catalogOk       = new Counter('catalog_success');
const gracefulErrors  = new Counter('graceful_degradation_count');
const hardErrors      = new Counter('hard_errors_500');
const responseTimeTrend = new Trend('response_time_ms');

export const options = {
  stages: [
    { duration: '30s', target: 300 },    // Ramp up
    { duration: '1m',  target: 1000 },   // Full load
    { duration: '3m',  target: 1000 },   // Sustained - INI saat backend dimatikan
    { duration: '1m',  target: 1000 },   // Terus di 1000 VU (observe degradation)
    { duration: '30s', target: 0 },      // Ramp down
  ],
  thresholds: {
    // Catalog HARUS tetap work meskipun backend mati
    'catalog_errors':     ['rate<0.2'],   // Max 20% catalog error
    // Playback BOLEH error (backend mati), tapi harus 503 bukan 500
    'http_req_duration':  ['p(95)<5000'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://192.168.56.102:8080';

export default function () {
  const vuId = __VU;

  // 60% traffic = catalog (harus tetap work meski backend mati)
  group('Catalog Browse', function () {
    const res = http.get(`${BASE_URL}/api/catalog`, {
      timeout: '10s',
      tags: { type: 'catalog' },
    });

    responseTimeTrend.add(res.timings.duration);

    const catalogOk_check = check(res, {
      'catalog: status 200':        (r) => r.status === 200,
      'catalog: has video data':    (r) => {
        if (r.status !== 200) return false;
        try {
          const body = JSON.parse(r.body);
          return body.videos !== undefined || body.success === true;
        } catch { return false; }
      },
    });

    // Juga diterima: 503 dengan pesan graceful (bukan halaman error Nginx mentah)
    const gracefulCheck = check(res, {
      'catalog: graceful on error': (r) => {
        if (r.status === 200) return true; // OK
        if (r.status === 503) {
          // Harus ada JSON response, bukan halaman HTML error
          return r.headers['Content-Type']?.includes('application/json') ||
                 r.body.includes('canBrowse') ||
                 r.body.includes('unavailable');
        }
        return false;
      },
    });

    if (!catalogOk_check) {
      if (res.status === 503 && gracefulCheck) {
        // Graceful degradation - ini acceptable di Week 4
        gracefulErrors.add(1);
      } else if (res.status >= 500) {
        // Hard error - tidak boleh terjadi
        hardErrors.add(1);
        catalogErrors.add(1);
      } else {
        catalogErrors.add(1);
      }
    } else {
      catalogOk.add(1);
    }
  });

  sleep(0.3);

  // 25% traffic = cek video spesifik
  if (vuId % 4 !== 0) {
    group('Video Detail', function () {
      const videoId = (Math.floor(Math.random() * 16) + 1);
      const res = http.get(`${BASE_URL}/api/catalog/${videoId}`, {
        timeout: '10s',
        tags: { type: 'video-detail' },
      });

      check(res, {
        'video detail: 200 or 404 or 503': (r) =>
          r.status === 200 || r.status === 404 || r.status === 503,
        'video detail: not 500':           (r) => r.status !== 500,
      });
    });
    sleep(0.2);
  }

  // 15% traffic = playback (akan gagal saat backend mati - harus graceful)
  if (vuId % 7 === 0) {
    group('Playback Attempt', function () {
      const res = http.post(
        `${BASE_URL}/api/playback/start`,
        JSON.stringify({ videoId: Math.floor(Math.random() * 16) + 1, userId: vuId }),
        {
          headers: { 'Content-Type': 'application/json' },
          timeout: '10s',
          tags: { type: 'playback' },
        }
      );

      const isGraceful = check(res, {
        // Playback boleh gagal, tapi harus ada pesan informatif
        'playback: graceful response': (r) => {
          if (r.status === 200) return true; // Backend masih hidup
          if (r.status === 503 || r.status === 502) {
            // Week 4: Backend mati, tapi response harus informatif
            return r.body.includes('unavailable') ||
                   r.body.includes('canBrowse') ||
                   r.body.includes('try again') ||
                   r.headers['Content-Type']?.includes('json');
          }
          return false;
        },
        'playback: no raw 500':        (r) => r.status !== 500,
      });

      if (!isGraceful) {
        playbackErrors.add(1);
      } else {
        playbackErrors.add(0);
      }
    });
  }

  sleep(0.5);
}

export function handleSummary(data) {
  const totalReq      = data.metrics.http_reqs?.values?.count || 0;
  const catalogSucc   = data.metrics.catalog_success?.values?.count || 0;
  const graceful      = data.metrics.graceful_degradation_count?.values?.count || 0;
  const hard500       = data.metrics.hard_errors_500?.values?.count || 0;
  const catErrRate    = (data.metrics.catalog_errors?.values?.rate || 0) * 100;
  const avgDuration   = data.metrics.response_time_ms?.values?.avg || 0;

  console.log('\n=================================================');
  console.log('   Week 4: Partial Failure (Graceful Degradation)');
  console.log('=================================================\n');
  console.log(`Total Requests           : ${totalReq}`);
  console.log(`Catalog Success          : ${catalogSucc}`);
  console.log(`Graceful Degradations    : ${graceful}  (503 + JSON message)`);
  console.log(`Hard 500 Errors          : ${hard500}  ← harus 0!`);
  console.log(`Catalog Error Rate       : ${catErrRate.toFixed(2)}%`);
  console.log(`Avg Response Time        : ${avgDuration.toFixed(2)} ms`);
  console.log('\nSukses jika:');
  console.log('  ✅ Hard 500 Errors = 0');
  console.log('  ✅ Graceful 503 dengan JSON message');
  console.log('  ✅ Catalog masih bisa diakses (cached)');
  console.log('=================================================\n');

  return {
    'week4-summary.json': JSON.stringify(data, null, 2),
  };
}
