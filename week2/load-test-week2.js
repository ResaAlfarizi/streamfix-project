import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

let errorRate = new Rate('errors');
let responseTime = new Trend('response_time');

export let options = {
  stages: [
    { duration: '1m', target: 100 },    // Warm up
    { duration: '1m', target: 500 },    // Medium load
    { duration: '3m', target: 1000 },   // Heavy load - trigger scaling
    { duration: '1m', target: 1000 },   // Sustained - verify scaling effect
    { duration: '1m', target: 100 },    // Cool down
  ],
  thresholds: {
    'errors': ['rate<0.05'],
    'http_req_duration': ['p(95)<1000'],  // More lenient for scaling demo
  },
};

const BASE_URL = 'http://192.168.56.102:8080';

export default function () {
  let res = http.get(`${BASE_URL}/api/catalog`);
  
  let success = check(res, {
    'status 200': (r) => r.status === 200,
    'has content': (r) => r.body.length > 0,
  });

  responseTime.add(res.timings.duration);
  errorRate.add(!success);

  sleep(1);
}
