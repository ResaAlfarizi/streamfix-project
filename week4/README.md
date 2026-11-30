# Week 4: Partial Failure & Graceful Degradation (Microservices)

## 🎯 Tujuan
Mendemonstrasikan graceful degradation: ketika Backend service mati, Frontend tetap dapat menampilkan katalog dan memberikan peringatan yang baik kepada user.

## 📋 Skenario
1. Aplikasi terdiri dari Frontend (Nginx) dan Backend (Express) yang terpisah
2. Load test 1000 VU ke Frontend
3. Kill Backend service saat load test berjalan
4. Frontend tetap melayani static content dan katalog (cached)
5. Fitur playback disabled dengan pesan error yang informatif

## 🚀 Langkah Demonstrasi

### Step 1: Verify Architecture

```bash
# Check services running
docker service ls

# Verify Frontend → Backend communication
curl http://192.168.56.102:8080/api/catalog
# Should return JSON dengan list videos
```

### Step 2: Start Load Test

```bash
k6 run --vus 1000 --duration 5m load-test-week4.js
```

### Step 3: Kill Backend (Simulasi Partial Failure)

**Method 1: Stop service**
```bash
docker service scale streamfix_backend=0
```

**Method 2: Kill specific containers**
```bash
# Get backend container IDs
docker ps | grep backend

# Kill them
docker kill <container_id>
```

### Step 4: Verify Graceful Degradation

**Test 1: Catalog masih bisa diakses (dari cache Redis)**
```bash
curl http://192.168.56.102:8080/api/catalog
# Expected: 200 OK dengan cached data
```

**Test 2: Frontend static tetap serve**
```bash
curl http://192.168.56.102:8080/
# Expected: 200 OK, HTML frontend
```

**Test 3: Playback endpoint mengembalikan error yang baik**
```bash
curl http://192.168.56.102:8080/api/playback/start -d '{"videoId":1}'
# Expected: 503 Service Unavailable dengan pesan informatif
```

**Test 4: Frontend menampilkan peringatan**
- Buka browser ke http://192.168.56.102:8080
- Katalog tetap tampil (cached)
- Banner warning muncul: "Playback service temporarily unavailable"
- Button play di-disable atau munculkan alert

### Step 5: Recovery Test

```bash
# Restart backend
docker service scale streamfix_backend=2

# Wait for healthy
docker service ps streamfix_backend

# Verify full functionality restored
curl http://192.168.56.102:8080/api/playback/start -d '{"videoId":1}'
# Expected: 200 OK
```

## 📊 Indikator Keberhasilan

✅ **PASSED jika:**
- Frontend tetap accessible saat backend mati (no 500 error page)
- Katalog tetap tampil (dari Redis cache atau static fallback)
- Error message jelas dan user-friendly ("Service unavailable, try again later")
- Tidak ada "Internal Server Error" atau stack traces ke user
- Load test success rate > 80% (catalog endpoint masih work)

❌ **FAILED jika:**
- Frontend down / white screen saat backend mati
- Error 500 Internal Server Error ditampilkan ke user
- Tidak ada pesan peringatan yang informatif
- User tidak tahu bahwa hanya playback yang affected

## 🎥 Video Demo Checklist

1. ✅ Show architecture diagram (Frontend ↔ Backend)
2. ✅ Application working normal (play video works)
3. ✅ Load test running 1000 VU
4. ✅ Kill backend service (docker service scale =0)
5. ✅ Frontend tetap accessible via browser
6. ✅ Katalog tetap tampil dengan warning banner
7. ✅ Try play video → alert "Service unavailable"
8. ✅ Restart backend → functionality restored

## 📝 Implementation Details

**Frontend nginx.conf:**
```nginx
location /api/ {
    proxy_pass http://backend;
    proxy_intercept_errors on;
    error_page 502 503 504 = @backend_down;
}

location @backend_down {
    return 503 '{"error":"Backend temporarily unavailable","canBrowse":true}';
}
```

**Frontend JavaScript:**
```javascript
async function loadCatalog() {
    try {
        const res = await fetch('/api/catalog');
        if (!res.ok) throw new Error();
        displayVideos(res.data);
    } catch {
        showWarning('Backend unavailable, showing cached data');
        displayFallbackCatalog();  // Static data from localStorage
    }
}
```

## 🔗 References
- [Graceful Degradation Pattern](https://martinfowler.com/bliki/GracefulDegradation.html)
- [Circuit Breaker Pattern](https://martinfowler.com/bliki/CircuitBreaker.html)
- [Nginx Error Handling](https://nginx.org/en/docs/http/ngx_http_core_module.html#error_page)
