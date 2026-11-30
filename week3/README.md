# Week 3: Resource Isolation & Limits (Docker Constraints)

## 🎯 Tujuan
Membuktikan bahwa Docker dapat membatasi resource (CPU, Memory) per container sehingga tidak mempengaruhi host OS, meskipun di-load testing dengan 1000 VU.

## 📋 Skenario
1. Set resource limits: 0.5 CPU, 256 MiB per container
2. Run aplikasi dengan docker-compose (single host, bukan Swarm)
3. Load test 1000 VU brutal
4. Monitor dengan `docker stats`
5. Verifikasi container tidak exceed limits dan host OS tetap responsive

## 🚀 Langkah Demonstrasi

### Step 1: Prepare docker-compose with Limits

Resource limits sudah ada di `docker-compose.yml`:
```yaml
deploy:
  resources:
    limits:
      cpus: '0.5'
      memory: 256M
```

### Step 2: Deploy Locally (Single Host)

```bash
# Stop Swarm deployment jika ada
docker stack rm streamfix

# Deploy dengan docker-compose
docker-compose -f docker-compose-week3.yml up -d

# Verify limits
docker stats
```

### Step 3: Open Monitoring Windows

**Terminal 1: docker stats (continuous)**
```bash
docker stats
```

**Terminal 2: Host system monitoring**
```bash
# Windows
Get-Process | Sort-Object CPU -Descending | Select-Object -First 10

# Linux
top
htop
```

### Step 4: Run Brutal Load Test

```bash
# 1000 VU langsung, sustained 3 minutes
k6 run --vus 1000 --duration 3m load-test-week3.js
```

### Step 5: Observe Behavior

**Expected Results:**
- Container CPU usage stops at 50% (0.5 CPU limit)
- Container Memory usage stops at 256 MiB
- Host OS remains responsive (tidak hang/lag)
- Response time tinggi (karena throttled), tapi container isolated

**docker stats output:**
```
CONTAINER       CPU %    MEM USAGE / LIMIT    
frontend-1      49.8%    245MiB / 256MiB      ✅ Respects limits
backend-1       48.5%    230MiB / 256MiB      ✅ Respects limits
postgres-1      45.2%    250MiB / 256MiB      ✅ Respects limits
```

## 📊 Indikator Keberhasilan

✅ **PASSED jika:**
- CPU usage per container ≤ 50% (sesuai limit 0.5 CPU)
- Memory usage per container ≤ 256 MiB
- Host OS tetap responsive (bisa buka aplikasi lain, mouse tidak lag)
- Container tidak di-kill oleh OOM (Out of Memory)

❌ **FAILED jika:**
- Container exceed CPU/memory limits
- Host OS hang atau sangat lag
- Container crash karena OOM

## 🎥 Video Demo Checklist

1. ✅ Show docker-compose.yml dengan resource limits
2. ✅ docker stats sebelum load test (baseline)
3. ✅ Start load test 1000 VU
4. ✅ docker stats saat load (CPU mentok di 50%, Memory di 256MB)
5. ✅ Host OS masih responsive (buka browser, file explorer, dll)
6. ✅ Load test results (high response time OK, tapi no crashes)

## 📝 Testing Commands

```bash
# Test resource limits
docker inspect streamfix_frontend | grep -A 10 "NanoCpus\|Memory"

# Stress test CPU
stress --cpu 8 --timeout 60s  # Inside container

# Stress test Memory
stress --vm 1 --vm-bytes 512M --timeout 60s  # Should fail at 256M
```

## 🔗 References
- [Docker Resource Constraints](https://docs.docker.com/config/containers/resource_constraints/)
- [CGroups Documentation](https://www.kernel.org/doc/Documentation/cgroup-v2.txt)
