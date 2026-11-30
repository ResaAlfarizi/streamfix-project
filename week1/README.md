# Week 1: Disaster Recovery (Node Failure Simulation)

## 🎯 Tujuan
Mendemonstrasikan kemampuan Docker Swarm dalam menangani kegagalan node secara otomatis dan mempertahankan service availability.

## 📋 Skenario
1. Deploy aplikasi StreamFix ke 3-node Docker Swarm cluster
2. Jalankan load test dengan 500 Virtual Users
3. Simulasikan kegagalan Node 2 (matikan VM/cabut jaringan)
4. Verifikasi bahwa Swarm otomatis memindahkan container ke node lain
5. Pastikan service tetap berjalan tanpa downtime signifikan

## 🛠️ Prerequisites
- 3 VM Ubuntu Server (atau VirtualBox VMs)
  - Node 1 (Manager): 192.168.56.102 - 2 vCPU, 2GB RAM
  - Node 2 (Worker): 192.168.56.105 - 2 vCPU, 1GB RAM
  - Node 3 (Worker): 192.168.56.106 - 2 vCPU, 1GB RAM
- Docker & Docker Compose installed pada semua node
- k6 atau JMeter untuk load testing

## 🚀 Langkah Demonstrasi

### Step 1: Initialize Docker Swarm (Node 1 - Manager)

```bash
# Di Node 1 (Manager)
docker swarm init --advertise-addr 192.168.56.102

# Output akan memberikan token untuk join worker
# Contoh:
# docker swarm join --token SWMTKN-1-xxxxx 192.168.56.102:2377
```

### Step 2: Join Workers (Node 2 & 3)

```bash
# Di Node 2 dan Node 3
docker swarm join --token <TOKEN_DARI_STEP1> 192.168.56.102:2377
```

### Step 3: Verify Cluster

```bash
# Di Node 1 (Manager)
docker node ls

# Output expected:
# ID             HOSTNAME   STATUS    AVAILABILITY   MANAGER STATUS
# xxxxx *        node1      Ready     Active         Leader
# xxxxx          node2      Ready     Active
# xxxxx          node3      Ready     Active
```

### Step 4: Build Images

```bash
# Di Node 1, dari root project directory
cd /path/to/streamfix-project

# Build frontend image
docker build -t streamfix-frontend:latest ./frontend

# Build backend image
docker build -t streamfix-backend:latest ./backend

# Tag images untuk registry (optional, untuk multi-node)
# Atau gunakan docker save/load untuk transfer ke worker nodes
```

### Step 5: Deploy Stack

```bash
# Di Node 1 (Manager)
docker stack deploy -c docker-compose.yml streamfix

# Verify deployment
docker stack services streamfix
docker stack ps streamfix
```

### Step 6: Verify Service Distribution

```bash
# Check which node runs which container
docker service ps streamfix_frontend
docker service ps streamfix_backend

# Example output:
# NAME                 NODE    DESIRED STATE   CURRENT STATE
# streamfix_frontend.1 node1   Running         Running
# streamfix_frontend.2 node2   Running         Running
# streamfix_frontend.3 node3   Running         Running
```

### Step 7: Setup Load Test (k6)

Create load test script: `load-test-week1.js`

```javascript
import http from 'k6/http';
import { check, sleep } from 'k6';

export let options = {
  vus: 500,  // 500 Virtual Users
  duration: '5m',  // 5 minutes
};

export default function () {
  // Test catalog endpoint
  let catalogResponse = http.get('http://192.168.56.102:8080/api/catalog');
  
  check(catalogResponse, {
    'status is 200': (r) => r.status === 200,
    'response time < 500ms': (r) => r.timings.duration < 500,
  });
  
  sleep(1);
}
```

### Step 8: Run Load Test

```bash
# Install k6 jika belum
# Windows: choco install k6
# Linux: sudo apt-get install k6
# Mac: brew install k6

# Run load test
k6 run load-test-week1.js

# Atau dengan output ke file
k6 run --out json=results-week1.json load-test-week1.js
```

### Step 9: Simulate Node Failure (Saat Load Test Berjalan)

**Metode A: Stop Docker di Node 2**
```bash
# Di Node 2
sudo systemctl stop docker
```

**Metode B: Disconnect Network**
```bash
# Di Node 2 (atau matikan adapter network di VirtualBox)
sudo ifconfig eth0 down
```

**Metode C: Shutdown VM**
```bash
# Di VirtualBox, force shutdown Node 2 VM
```

### Step 10: Monitor Failover (Di Node 1)

```bash
# Terminal 1: Watch service status
watch docker service ps streamfix_backend

# Terminal 2: Watch node status
watch docker node ls

# Terminal 3: Check container redistribution
watch docker service ls

# Output expected:
# - Node 2 akan muncul sebagai "Down"
# - Container yang ada di Node 2 akan di-reschedule ke Node 1 atau Node 3
# - Service tetap running dengan replicas yang sama
```

### Step 11: Verify Application Continuity

```bash
# Check if application masih bisa diakses
curl http://192.168.56.102:8080/api/catalog

# Expected: Response 200 OK
# Load test k6 mungkin mengalami beberapa request error saat failover,
# tapi akan recover dalam beberapa detik
```

### Step 12: Analyze Results

```bash
# Check k6 output
# Lihat:
# - Total requests
# - Failed requests (should be < 1%)
# - Response time (p95, p99)
# - Throughput

# Example good result:
# ✓ 99.5% requests successful
# ✓ Avg response time: 85ms
# ✓ P95 response time: 250ms
# ✓ Brief spike during failover (~5-10s), then recovered
```

## 📊 Indikator Keberhasilan

✅ **PASSED jika:**
- Swarm mendeteksi Node 2 failure dalam < 30 detik
- Container otomatis di-reschedule ke node lain
- Service availability > 99% (< 1% failed requests)
- Aplikasi tetap accessible via port 8080
- Downtime < 10 detik

❌ **FAILED jika:**
- Service tidak ter-reschedule
- Downtime > 1 menit
- Failed requests > 5%

## 🎥 Video Demo Checklist

Rekam video yang menunjukkan:
1. ✅ Swarm cluster status (3 nodes ready)
2. ✅ Service deployment (docker stack ps)
3. ✅ Load test dimulai (k6 running dengan 500 VU)
4. ✅ Node 2 failure simulation (matikan VM/network)
5. ✅ Swarm detection & rescheduling (watch docker service ps)
6. ✅ Application tetap responsive (curl berhasil)
7. ✅ Load test results (success rate, response time)
8. ✅ Final cluster status (Node 2 down, containers moved)

## 🧹 Cleanup

```bash
# Remove stack
docker stack rm streamfix

# Leave swarm (if needed)
# Di Node 2 & 3:
docker swarm leave

# Di Node 1:
docker swarm leave --force
```

## 📝 Troubleshooting

**Problem**: Container tidak ter-reschedule
**Solution**: Check node availability constraints di docker-compose.yml

**Problem**: Load test gagal connect
**Solution**: Verify overlay network dan firewall rules

**Problem**: Database connection error after failover
**Solution**: Check PostgreSQL replication status dan connection pooling

## 🔗 References
- [Docker Swarm Documentation](https://docs.docker.com/engine/swarm/)
- [k6 Load Testing](https://k6.io/docs/)
- [High Availability Best Practices](https://docs.docker.com/engine/swarm/admin_guide/)
