# Week 6: CDN Simulation (Nginx Origin + Edge Cache)

## 🎯 Tujuan
Mendemonstrasikan CDN behavior dengan Nginx proxy cache. Edge server akan cache file static (video) sehingga Origin server tidak terbebani.

## 📋 Skenario
- **Origin Server**: Nginx serving video files dari disk
- **Edge Server**: Nginx dengan proxy_cache, caching files dari Origin
- **Test A**: 1000 VU download langsung dari Origin
- **Test B**: 1000 VU download via Edge (cache)

## 🏗️ Architecture

```
Client (k6) ──┬─→ Origin :8082 ──→ /files/video.mp4 (5MB file)
              │
              └─→ Edge :8083 ─HIT─→ Cache (served from memory/disk)
                             │
                             └─MISS→ Origin → Cache fill → Client
```

## 🚀 Langkah Demonstrasi

### Step 1: Prepare Video Files

```bash
# Create sample video files (5MB each)
mkdir -p ~/week6/files
cd ~/week6/files

# Generate sample files
dd if=/dev/urandom of=video1.mp4 bs=1M count=5
dd if=/dev/urandom of=video2.mp4 bs=1M count=5
dd if=/dev/urandom of=video3.mp4 bs=1M count=5
```

### Step 2: Deploy Origin Server

Create `origin-nginx.conf`:
```nginx
server {
    listen 80;
    root /usr/share/nginx/html;
    
    location / {
        add_header X-Served-By "Origin";
        sendfile on;
        tcp_nopush on;
    }
}
```

```bash
docker run -d --name origin \
  -p 8082:80 \
  -v ~/week6/files:/usr/share/nginx/html:ro \
  -v ./origin-nginx.conf:/etc/nginx/conf.d/default.conf:ro \
  nginx:alpine
```

### Step 3: Deploy Edge Server (CDN)

Create `edge-nginx.conf`:
```nginx
proxy_cache_path /var/cache/nginx levels=1:2 keys_zone=cdn_cache:10m max_size=1g inactive=60m use_temp_path=off;

server {
    listen 80;
    
    location / {
        proxy_pass http://origin:80;
        proxy_cache cdn_cache;
        proxy_cache_valid 200 60m;
        proxy_cache_use_stale error timeout updating http_500 http_502 http_503 http_504;
        proxy_cache_lock on;
        
        add_header X-Cache-Status $upstream_cache_status;
        add_header X-Served-By "Edge";
    }
}
```

```bash
docker run -d --name edge \
  -p 8083:80 \
  --link origin \
  -v ./edge-nginx.conf:/etc/nginx/conf.d/default.conf:ro \
  -v edge-cache:/var/cache/nginx \
  nginx:alpine
```

### Step 4: Test A - Direct Origin (No CDN)

```bash
# Load test: 1000 VU download dari Origin
k6 run load-test-week6-origin.js

# Monitor Origin network I/O
docker stats origin --no-stream

# Expected:
# - Network I/O: 5 MB/s × 1000 = 5 GB/s (huge!)
# - CPU: High
# - Origin server bottleneck
```

### Step 5: Test B - Via Edge (CDN)

```bash
# First request: Prime the cache (MISS)
curl -I http://localhost:8083/video1.mp4
# X-Cache-Status: MISS

# Second request: Should be cached (HIT)
curl -I http://localhost:8083/video1.mp4
# X-Cache-Status: HIT

# Load test: 1000 VU download dari Edge
k6 run load-test-week6-edge.js

# Monitor both servers
docker stats origin edge --no-stream

# Expected:
# - Origin Network I/O: ~0 KB/s (almost zero!)
# - Edge Network I/O: 5 GB/s (handling all traffic)
# - Origin CPU: Idle
# - Edge CPU: Moderate
```

### Step 6: Verify Cache Behavior

```bash
# Check Edge cache directory
docker exec edge ls -lh /var/cache/nginx

# Check cache statistics
docker exec edge cat /var/log/nginx/access.log | grep HIT
docker exec edge cat /var/log/nginx/access.log | grep MISS

# Expected ratio: 99% HIT, 1% MISS (after warm-up)
```

### Step 7: Analyze Network I/O

```bash
# Origin server network stats
docker stats origin --no-stream --format "table {{.Name}}\t{{.NetIO}}"
# Origin: 150 MB / 2.5 GB (minimal)

# Edge server network stats
docker stats edge --no-stream --format "table {{.Name}}\t{{.NetIO}}"
# Edge: 50 GB / 100 GB (heavy traffic)

# Proof: Origin tidak terbebani karena Edge handle semua requests
```

## 📊 Expected Results

### Test A (Direct Origin):
```
✗ Origin Network I/O: 5 GB sent
✗ Origin CPU: 85%
✗ Avg Response Time: 450ms
✗ Throughput: 2,000 req/s
✗ Origin bottleneck
```

### Test B (Via Edge CDN):
```
✓ Origin Network I/O: 50 MB sent ⬇️ 99% reduction
✓ Origin CPU: 5% ⬇️ 94% reduction
✓ Edge Network I/O: 5 GB sent
✓ Avg Response Time: 85ms ⬇️ 81% improvement
✓ Throughput: 10,000 req/s ⬆️ 5x improvement
✓ Cache Hit Rate: 99.2%
```

## 📊 Indikator Keberhasilan

✅ **PASSED jika:**
- Origin network I/O via Edge < 5% dari direct access
- Cache hit rate > 95% setelah warm-up
- Response time via Edge < direct Origin
- Origin CPU usage near idle saat Edge handle traffic
- Edge dapat handle 5x lebih banyak concurrent requests

❌ **FAILED jika:**
- Origin network I/O tetap tinggi meskipun via Edge
- Cache hit rate < 80%
- Response time via Edge lebih lambat dari Origin

## 🎥 Video Demo Checklist

1. ✅ Show file structure (5MB video files)
2. ✅ Test A: Load test direct Origin
3. ✅ docker stats Origin: high network I/O
4. ✅ k6 results: baseline metrics
5. ✅ Test B: Load test via Edge
6. ✅ curl showing X-Cache-Status: HIT
7. ✅ docker stats: Origin network ~0, Edge network high
8. ✅ k6 results: improved metrics
9. ✅ Nginx access log: HIT/MISS ratio
10. ✅ Comparison chart: Origin vs Edge

## 📈 Grafik yang Harus Ditunjukkan

1. Network I/O Comparison (bar chart)
   - Origin Direct: 5 GB
   - Origin via Edge: 50 MB

2. Response Time Distribution (histogram)
   - Direct: 450ms avg
   - Via Edge: 85ms avg

3. Cache Hit Rate Over Time (line chart)
   - Start: 0% → Warm-up → 99%

4. Throughput Comparison (bar chart)
   - Direct: 2,000 req/s
   - Via Edge: 10,000 req/s

## 🔧 Nginx Cache Commands

```bash
# Check cache size
docker exec edge du -sh /var/cache/nginx

# Clear cache
docker exec edge rm -rf /var/cache/nginx/*

# Real-time cache monitoring
docker exec edge tail -f /var/log/nginx/access.log | grep -E "HIT|MISS"

# Cache statistics
docker exec edge nginx -T | grep proxy_cache
```

## 📝 Cache Configuration Explained

```nginx
proxy_cache_path /var/cache/nginx    # Cache directory
  levels=1:2                          # 2-level directory hierarchy
  keys_zone=cdn_cache:10m             # 10MB metadata in memory
  max_size=1g                         # Max 1GB cache
  inactive=60m                        # Evict if unused for 60min
  use_temp_path=off;                  # Write directly to cache

proxy_cache_valid 200 60m;            # Cache 200 responses for 60min
proxy_cache_use_stale error updating; # Serve stale on error
proxy_cache_lock on;                  # Prevent cache stampede
```

## 🌍 Real-World CDN Comparison

| Metric | Origin Only | With CDN (Edge) | CDN Benefit |
|--------|-------------|-----------------|-------------|
| Network Cost | High | Low (95% reduction) | 💰 Cost savings |
| Latency | Variable | Low (cached) | ⚡ Speed |
| Origin Load | 100% | 5% | 🛡️ Protection |
| Availability | Single point | Distributed | 🌐 Reliability |
| Scalability | Limited | High | 📈 Growth |

## 🔗 References
- [Nginx Proxy Cache](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_cache)
- [CDN Architecture](https://www.cloudflare.com/learning/cdn/what-is-a-cdn/)
- [Cache Control Headers](https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Cache-Control)
