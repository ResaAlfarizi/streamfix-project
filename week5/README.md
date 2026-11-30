# Week 5: Redis Caching & Database Sharding

## 🎯 Tujuan
Mendemonstrasikan performa improvement dengan Redis cache dan database sharding. Perbandingan A/B testing: direct database query vs cached query.

## 📋 Skenario
- **Test A (No Cache)**: 1000 VU query langsung ke PostgreSQL
- **Test B (Redis Cache)**: 1000 VU query ke Redis (TTL 60s)
- **Sharding**: Video data distributed across 2 PostgreSQL shards (hash-based)

## 🏗️ Architecture

```
Request → Backend → Shard Router (hash video_id mod 2)
                    ├─→ Shard 1 (video_id even: 2, 4, 6, 8...)
                    └─→ Shard 2 (video_id odd: 1, 3, 5, 7...)

With Redis:
Request → Backend → Redis Cache (HIT)
                    └─→ Database (MISS)
```

## 🚀 Langkah Demonstrasi

### Step 1: Verify Database Sharding

```bash
# Check Shard 1 (even IDs)
docker exec -it streamfix_postgres-shard1-primary psql -U streamfix -d streamfix_shard1
SELECT id, title FROM videos;
# Should show: 2, 4, 6, 8, 10, 12, 14, 16

# Check Shard 2 (odd IDs)
docker exec -it streamfix_postgres-shard2-primary psql -U streamfix -d streamfix_shard2
SELECT id, title FROM videos;
# Should show: 1, 3, 5, 7, 9, 11, 13, 15
```

### Step 2: Flush Redis Cache

```bash
docker exec -it streamfix_redis redis-cli FLUSHALL
```

### Step 3: Test A - Direct Database Query (No Cache)

```bash
# Disable Redis temporarily
docker service scale streamfix_redis=0

# Run load test
k6 run --vus 1000 --duration 2m load-test-week5-nocache.js

# Record metrics:
# - Response time (expect: 500-2000ms)
# - Database CPU (expect: 90-100%)
```

**Monitor Database CPU:**
```bash
docker stats --filter name=postgres
# Should show high CPU (80-100%)
```

### Step 4: Enable Redis Cache

```bash
# Start Redis
docker service scale streamfix_redis=1

# Wait for healthy
docker service ps streamfix_redis
```

### Step 5: Test B - With Redis Cache

```bash
# Run same load test
k6 run --vus 1000 --duration 2m load-test-week5-cached.js

# Record metrics:
# - Response time (expect: 10-50ms) ✅ 10-20x faster
# - Database CPU (expect: 0-5%) ✅ Minimal load
# - Cache hit rate (expect: > 95%)
```

**Monitor Cache Hits:**
```bash
docker exec -it streamfix_redis redis-cli INFO stats | grep keyspace_hits
docker exec -it streamfix_redis redis-cli INFO stats | grep keyspace_misses
```

### Step 6: Analyze Backend Logs

```bash
docker service logs streamfix_backend | grep "Cache"
# Should show:
# Cache MISS: catalog:all
# Cache SET: catalog:all (TTL: 60s)
# Cache HIT: catalog:all (multiple times)
```

### Step 7: Test Sharding Load Distribution

```bash
# Monitor both shards simultaneously
watch -n 1 "docker stats --no-stream --filter name=postgres | grep shard"

# Run load test that queries specific video IDs
k6 run load-test-week5-sharding.js

# Verify:
# - Shard 1 handles even video_id queries
# - Shard 2 handles odd video_id queries
# - Load distributed evenly
```

## 📊 Expected Results

### Test A (No Cache):
```
✗ Avg Response Time: 1250ms
✗ P95 Response Time: 2500ms
✗ P99 Response Time: 4000ms
✗ Database CPU: 95%
✗ Throughput: 800 req/s
```

### Test B (With Cache):
```
✓ Avg Response Time: 25ms ⬇️ 98% improvement
✓ P95 Response Time: 50ms ⬇️ 98% improvement
✓ P99 Response Time: 100ms ⬇️ 97.5% improvement
✓ Database CPU: 2% ⬇️ 95% reduction
✓ Cache Hit Rate: 98%
✓ Throughput: 15,000 req/s ⬆️ 18x improvement
```

## 📊 Indikator Keberhasilan

✅ **PASSED jika:**
- Response time dengan cache < 100ms (vs > 500ms tanpa cache)
- Database CPU dengan cache < 10% (vs > 80% tanpa cache)
- Cache hit rate > 90% setelah warm-up
- Sharding load distributed evenly (50/50 ±10%)
- System can handle 10x more requests dengan cache

❌ **FAILED jika:**
- Response time dengan cache masih > 200ms
- Cache hit rate < 70%
- Database masih high CPU meskipun cache enabled

## 🎥 Video Demo Checklist

1. ✅ Show database sharding (query Shard 1 & Shard 2)
2. ✅ Test A: Load test tanpa cache, show docker stats (high CPU)
3. ✅ k6 results: high response time
4. ✅ Enable Redis cache
5. ✅ Test B: Same load test dengan cache
6. ✅ docker stats: database CPU drop drastis
7. ✅ k6 results: response time drop drastis
8. ✅ Redis INFO: show cache hit rate
9. ✅ Comparison chart: A vs B

## 📈 Grafik yang Harus Ditunjukkan

1. Response Time Comparison (bar chart)
2. Database CPU Usage (line chart)
3. Cache Hit Rate Over Time (area chart)
4. Throughput Comparison (bar chart)
5. Shard Load Distribution (pie chart)

## 🔧 Redis Configuration

```bash
# Check Redis memory usage
docker exec streamfix_redis redis-cli INFO memory

# Check all keys
docker exec streamfix_redis redis-cli KEYS '*'

# Check TTL
docker exec streamfix_redis redis-cli TTL catalog:all

# Monitor real-time
docker exec streamfix_redis redis-cli MONITOR
```

## 📝 Database Sharding Logic

```javascript
// backend/config/database.js
function getShardForVideo(videoId) {
  return parseInt(videoId) % 2;  // 0 or 1
}

// video_id = 1 → Shard 2 (1 % 2 = 1)
// video_id = 2 → Shard 1 (2 % 2 = 0)
// video_id = 3 → Shard 2 (3 % 2 = 1)
// ...
```

## 🔗 References
- [Redis Caching Strategies](https://redis.io/docs/manual/patterns/caching/)
- [Database Sharding](https://en.wikipedia.org/wiki/Shard_(database_architecture))
- [Cache-Aside Pattern](https://docs.microsoft.com/en-us/azure/architecture/patterns/cache-aside)
