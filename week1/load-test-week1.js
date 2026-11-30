/**
 * Week 1: Load Test - Disaster Recovery (Node Failure)
 * Tests system resilience when Node 2 fails
 * Load: 500 Virtual Users
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';

// Custom metrics
const errorRate = new Rate('errors');

// Load test configuration
export const options = {
  stages: [
    { duration: '30s', target: 100 },   // Ramp up to 100 users
    { duration: '2m', target: 500 },    // Ramp up to 500 users
    { duration: '5m', target: 500 },    // Stay at 500 users (simulate node failure here)
    { duration: '2m', target: 500 },    // Continue at 500 users (recovery phase)
    { duration: '30s', target: 0 },     // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<1000'], // 95% of requests should be below 1s
    http_req_failed: ['rate<0.1'],     // Less than 10% errors
    errors: ['rate<0.1'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8080';

export default function () {
  // Scenario 1: Browse catalog (70% of traffic)
  if (Math.random() < 0.7) {
    const catalogRes = http.get(`${BASE_URL}/api/catalog`);
    check(catalogRes, {
      'catalog status 200': (r) => r.status === 200,
      'catalog has videos': (r) => JSON.parse(r.body).count > 0,
    }) || errorRate.add(1);
  }
  
  // Scenario 2: Search videos (20% of traffic)
  else if (Math.random() < 0.9) {
    const searchQuery = ['action', 'comedy', 'drama', 'thriller'][Math.floor(Math.random() * 4)];
    const searchRes = http.get(`${BASE_URL}/api/catalog/search/${searchQuery}`);
    check(searchRes, {
      'search status 200': (r) => r.status === 200,
    }) || errorRate.add(1);
  }
  
  // Scenario 3: Get specific video (10% of traffic)
  else {
    const videoId = Math.floor(Math.random() * 100) + 1;
    const videoRes = http.get(`${BASE_URL}/api/catalog/${videoId}`);
    check(videoRes, {
      'video status 200 or 404': (r) => r.status === 200 || r.status === 404,
    }) || errorRate.add(1);
  }

  sleep(1); // Wait 1 second between requests
}

export function handleSummary(data) {
  return {
    'week1-summary.json': JSON.stringify(data, null, 2),
    stdout: textSummary(data, { indent: ' ', enableColors: true }),
  };
}

function textSummary(data, options) {
  const indent = options.indent || '';
  const enableColors = options.enableColors !== false;
  
  let summary = '\n';
  summary += `${indent}===============================================\n`;
  summary += `${indent}   Week 1: Disaster Recovery Load Test\n`;
  summary += `${indent}===============================================\n\n`;
  
  summary += `${indent}Total Requests: ${data.metrics.http_reqs.values.count}\n`;
  summary += `${indent}Failed Requests: ${data.metrics.http_req_failed.values.rate * 100}%\n`;
  summary += `${indent}Average Duration: ${data.metrics.http_req_duration.values.avg.toFixed(2)}ms\n`;
  summary += `${indent}P95 Duration: ${data.metrics.http_req_duration.values['p(95)'].toFixed(2)}ms\n`;
  summary += `${indent}P99 Duration: ${data.metrics.http_req_duration.values['p(99)'].toFixed(2)}ms\n`;
  
  return summary;
}
