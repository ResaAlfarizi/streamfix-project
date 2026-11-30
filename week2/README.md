# Week 2: Auto-Scaling (Dynamic Scaling Under Load)

## 🎯 Tujuan
Mendemonstrasikan dynamic scaling berdasarkan CPU usage dan response time, menunjukkan bagaimana sistem dapat menangani peningkatan traffic secara otomatis.

## 📋 Skenario
1. Deploy aplikasi dengan 1 replica Frontend
2. Load test bertahap: 1 VU → 1000 VU
3. Monitor CPU usage dengan `docker stats`
4. Trigger auto-scaling ketika CPU > 70%
5. Verifikasi response time turun drastis setelah scale up

## 🛠️ Prerequisites
- Docker Swarm cluster (3 nodes)
- Python 3 atau Bash untuk auto-scaler script
- k6 untuk load testing
- Aplikasi sudah ter-deploy dari Week 1

## 🚀 Langkah Demonstrasi

### Step 1: Scale Down to 1 Replica

```bash
# Start dengan 1 replica untuk melihat impact of load
docker service scale streamfix_frontend=1

# Verify
docker service ps streamfix_frontend
```

### Step 2: Deploy Monitoring & Auto-Scaler

The auto-scaler script akan:
- Monitor CPU usage dari Frontend service
- Scale UP jika CPU > 70% (2 consecutive checks)
- Scale DOWN jika CPU < 30% (5 consecutive checks)
- Cooldown: 60 seconds antara scaling actions
- Min replicas: 1, Max replicas: 10

```bash
# Copy auto-scaler script ke Manager node
scp autoscaler.py user@192.168.56.102:/home/user/

# Run auto-scaler di background
ssh user@192.168.56.102
nohup python3 autoscaler.py > autoscaler.log 2>&1 &
```

### Step 3: Prepare Monitoring Terminal

Open multiple terminals untuk monitoring:

**Terminal 1: Docker Stats (CPU/Memory monitoring)**
```bash
watch -n 2 "docker stats --no-stream --format 'table {{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}' | grep frontend"
```

**Terminal 2: Service Status**
```bash
watch -n 2 "docker service ls | grep frontend"
```

**Terminal 3: Auto-Scaler Logs**
```bash
tail -f autoscaler.log
```

**Terminal 4: Load Test Execution**
```bash
# Will run load test here
```

### Step 4: Run Gradual Load Test

```bash
# Gradual ramp up: 1 → 1000 VU over 5 minutes
k6 run load-test-week2.js
```

Load test profile:
- 0-1min: 1 → 100 VU (warm up)
- 1-2min: 100 → 500 VU (medium load)
- 2-5min: 500 → 1000 VU (heavy load, trigger scaling)
- 5-6min: 1000 VU (sustained, verify scaling effect)
- 6-7min: 1000 → 100 VU (ramp down)

### Step 5: Observe Auto-Scaling Behavior

**Expected Timeline:**
```
Time 0:00 - Start: 1 replica, low load
Time 1:30 - CPU reaches 70%+, auto-scaler triggers
Time 1:30 - Scale UP to 2 replicas
Time 2:00 - CPU still high, scale to 4 replicas
Time 2:30 - CPU still high, scale to 7 replicas
Time 3:00 - CPU normalized (~50%), scaling stabilizes
Time 6:00 - Load decreases, CPU < 30%
Time 7:00 - Scale DOWN to 4 replicas (after cooldown)
Time 8:00 - Scale DOWN to 2 replicas
```

### Step 6: Analyze Response Time Impact

Check k6 output untuk response time:

**Before Scaling (1 replica, 1000 VU):**
```
Avg response time: 2500ms
P95 response time: 5000ms
P99 response time: 8000ms
```

**After Scaling (7-10 replicas, 1000 VU):**
```
Avg response time: 85ms
P95 response time: 180ms
P99 response time: 350ms
```

### Step 7: Manual Scale Test (Comparison)

Untuk membandingkan, lakukan manual scaling:

```bash
# Stop auto-scaler
pkill -f autoscaler.py

# Reset to 1 replica
docker service scale streamfix_frontend=1

# Run load test dengan 1000 VU
k6 run --vus 1000 --duration 2m load-test-week2-manual.js

# Catat response time (akan sangat tinggi)

# Manually scale to 10
docker service scale streamfix_frontend=10

# Wait 20 seconds untuk propagation
sleep 20

# Run same load test lagi
k6 run --vus 1000 --duration 2m load-test-week2-manual.js

# Catat response time (akan turun drastis)
```

## 📊 Indikator Keberhasilan

✅ **PASSED jika:**
- Auto-scaler mendeteksi CPU > 70% dan trigger scale up
- Response time turun **> 90%** setelah scaling (dari ~2500ms ke <200ms)
- Scale up terjadi dalam < 2 menit setelah CPU threshold
- Scale down terjadi setelah load berkurang (dengan cooldown)
- System stabil di replica count yang sesuai dengan load

❌ **FAILED jika:**
- Auto-scaler tidak trigger scaling
- Response time tetap tinggi setelah scaling
- Scaling terlalu agresif (thrashing: scale up/down terus menerus)

## 📈 Grafik yang Harus Ditunjukkan

1. **CPU Usage Over Time**
   - X-axis: Time
   - Y-axis: CPU %
   - Show spike, then normalize after scaling

2. **Response Time Over Time**
   - X-axis: Time
   - Y-axis: Response time (ms)
   - Show dramatic drop after scaling

3. **Replica Count Over Time**
   - X-axis: Time
   - Y-axis: Number of replicas
   - Show step function (1 → 2 → 4 → 7 → 10)

4. **Requests Per Second**
   - X-axis: Time
   - Y-axis: RPS
   - Show system can handle more RPS after scaling

## 🎥 Video Demo Checklist

Rekam video yang menunjukkan:
1. ✅ Initial state (1 replica, docker service ls)
2. ✅ Auto-scaler script running (tail log)
3. ✅ 4 terminal windows (stats, service, autoscaler log, k6)
4. ✅ Load test dimulai (k6 gradual ramp up)
5. ✅ CPU usage increasing (docker stats menunjukkan > 70%)
6. ✅ Auto-scaler log menunjukkan "Scaling UP..."
7. ✅ docker service ls menunjukkan replicas bertambah
8. ✅ Response time di k6 turun drastis
9. ✅ Final summary: response time comparison

## 🧪 Testing Checklist

```bash
# Test 1: Verify auto-scaler can scale up
✅ CPU > 70% → replicas increase
✅ Response time decreases
✅ Cooldown respected

# Test 2: Verify auto-scaler can scale down
✅ CPU < 30% (sustained) → replicas decrease
✅ Min replicas = 1 respected
✅ Cooldown respected

# Test 3: Max replicas
✅ Scale up stops at 10 replicas
✅ System remains stable at max

# Test 4: Recovery
✅ After load test stops, system scales down
✅ No thrashing (rapid up/down)
```

## 📝 Auto-Scaler Configuration

Default settings in `autoscaler.py`:
```python
CPU_THRESHOLD_HIGH = 70  # Scale up if > 70%
CPU_THRESHOLD_LOW = 30   # Scale down if < 30%
CHECK_INTERVAL = 10      # Check every 10 seconds
SCALE_UP_THRESHOLD = 2   # 2 consecutive high readings
SCALE_DOWN_THRESHOLD = 5 # 5 consecutive low readings
COOLDOWN = 60            # 60 seconds between scaling actions
MIN_REPLICAS = 1
MAX_REPLICAS = 10
SERVICE_NAME = "streamfix_frontend"
```

## 🔧 Troubleshooting

**Problem**: Auto-scaler tidak detect high CPU
**Solution**: Check SCALE_UP_THRESHOLD, mungkin perlu turunkan ke 1

**Problem**: Scaling terlalu lambat
**Solution**: Reduce CHECK_INTERVAL dari 10s ke 5s

**Problem**: Thrashing (scale up/down terus)
**Solution**: Increase COOLDOWN dari 60s ke 120s

**Problem**: CPU tetap tinggi meski sudah scale
**Solution**: Check resource limits di docker-compose.yml, mungkin terlalu ketat

## 📚 References
- [Docker Service Scaling](https://docs.docker.com/engine/reference/commandline/service_scale/)
- [K6 Load Testing Scenarios](https://k6.io/docs/using-k6/scenarios/)
- [Auto-Scaling Best Practices](https://docs.docker.com/engine/swarm/swarm-tutorial/scale-service/)
