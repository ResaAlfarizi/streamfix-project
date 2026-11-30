/**
 * Week 6: Load Test - CDN Edge Cache Performance
 * Compare Origin vs Edge server performance
 * Load: 1000 Virtual Users downloading 5MB file
 */

import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Counter, Trend } from 'k6/metrics';

// Custom metrics
const originRequests = new Counter('origin_requests');
const edgeRequests = new Counter('edge_requests');
const originDuration = new Trend('origin_duration');
const edgeDuration = new Trend('edge_duration');
const cacheHits = new Counter('cache_hits');
const cacheMisses = new Counter('cache_misses');

// Load test configuration
export const options = {
  scenarios: {
    // Test A: Direct to Origin
    origin_test: {
      executor: 'ramping-vus',
      exec: 'testOrigin',
      startVUs: 0,
      stages: [
        { duration: '30s', target: 500 },
        { duration: '1m', target: 1000 },
        { duration: '30s', target: 0 },
      ],
      gracefulRampDown: '10s',
    },
    
    // Test B: Via Edge Cache
    edge_test: {
      executor: 'ramping-vus',
      exec: 'testEdge',
      startVUs: 0,
      stages: [
        { duration: '30s', target: 500 },
        { duration: '1m', target: 1000 },
        { duration: '30s', target: 0 },
      ],
      startTime: '2m30s', // Start after origin test completes
      gracefulRampDown: '10s',
    },
  },
  thresholds: {
    'http_req_duration{type:origin}': ['p(95)<5000'],
    'http_req_duration{type:edge}': ['p(95)<1000'],
    'cache_hits': ['count>100'],
  },
};

const ORIGIN_URL = __ENV.ORIGIN_URL || 'http://localhost:8082';
const EDGE_URL = __ENV.EDGE_URL || 'http://localhost:8083';
const TEST_FILE = __ENV.TEST_FILE || '/test-video.mp4'; // 5MB file

// Test Origin Server directly
export function testOrigin() {
  group('Origin Server Test', function () {
    const startTime = Date.now();
    const res = http.get(`${ORIGIN_URL}${TEST_FILE}`, {
      tags: { type: 'origin' },
    });
    const duration = Date.now() - startTime;

    originRequests.add(1);
    originDuration.add(duration);

    check(res, {
      'origin status 200': (r) => r.status === 200,
      'origin has content': (r) => r.body.length > 0,
    });
  });

  sleep(0.5);
}

// Test Edge Server (with cache)
export function testEdge() {
  group('Edge Server Test (CDN)', function () {
    const startTime = Date.now();
    const res = http.get(`${EDGE_URL}${TEST_FILE}`, {
      tags: { type: 'edge' },
    });
    const duration = Date.now() - startTime;

    edgeRequests.add(1);
    edgeDuration.add(duration);

    // Check cache status
    const cacheStatus = res.headers['X-Cache-Status'];
    if (cacheStatus === 'HIT') {
      cacheHits.add(1);
    } else if (cacheStatus === 'MISS') {
      cacheMisses.add(1);
    }

    check(res, {
      'edge status 200': (r) => r.status === 200,
      'edge has content': (r) => r.body.length > 0,
      'has cache header': (r) => r.headers['X-Cache-Status'] !== undefined,
    });
  });

  sleep(0.5);
}

export function handleSummary(data) {
  const originAvg = data.metrics.origin_duration?.values?.avg || 0;
  const edgeAvg = data.metrics.edge_duration?.values?.avg || 0;
  const totalCacheHits = data.metrics.cache_hits?.values?.count || 0;
  const totalCacheMisses = data.metrics.cache_misses?.values?.count || 0;
  const cacheHitRate = totalCacheHits / (totalCacheHits + totalCacheMisses) * 100;

  console.log('\n=================================================');
  console.log('   Week 6: CDN Performance Comparison');
  console.log('=================================================\n');
  console.log(`Origin Server:`);
  console.log(`  - Total Requests: ${data.metrics.origin_requests?.values?.count || 0}`);
  console.log(`  - Avg Duration: ${originAvg.toFixed(2)}ms`);
  console.log(`  - P95 Duration: ${data.metrics['http_req_duration{type:origin}']?.values?.['p(95)']?.toFixed(2) || 0}ms\n`);
  
  console.log(`Edge Server (CDN):`);
  console.log(`  - Total Requests: ${data.metrics.edge_requests?.values?.count || 0}`);
  console.log(`  - Avg Duration: ${edgeAvg.toFixed(2)}ms`);
  console.log(`  - P95 Duration: ${data.metrics['http_req_duration{type:edge}']?.values?.['p(95)']?.toFixed(2) || 0}ms`);
  console.log(`  - Cache Hits: ${totalCacheHits}`);
  console.log(`  - Cache Misses: ${totalCacheMisses}`);
  console.log(`  - Cache Hit Rate: ${cacheHitRate.toFixed(2)}%\n`);
  
  if (edgeAvg > 0 && originAvg > 0) {
    const improvement = ((originAvg - edgeAvg) / originAvg * 100);
    console.log(`Performance Improvement: ${improvement.toFixed(2)}% faster with CDN\n`);
  }

  return {
    'week6-summary.json': JSON.stringify(data, null, 2),
  };
}
