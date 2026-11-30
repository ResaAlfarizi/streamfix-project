# ⚡ Quick Commands Cheatsheet

> Copy-paste commands untuk mempercepat setup dan demo

---

## 📦 SETUP AWAL (Sekali di Awal)

### Windows - Install Tools

```powershell
# PowerShell as Admin

# Install Chocolatey
Set-ExecutionPolicy Bypass -Scope Process -Force; [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor 3072; iex ((New-Object System.Net.WebClient).DownloadString('https://community.chocolatey.org/install.ps1'))

# Install k6
choco install k6 -y

# Install Git
choco install git -y

# Verify
k6 version
git --version
```

---

## 🖥️ SETUP VM (3 Node)

### Node 1 - Manager (192.168.56.102)

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Docker
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER

# Logout & login lagi
exit

# (Login lagi)

# Verify Docker
docker --version

# Init Swarm
docker swarm init --advertise-addr 192.168.56.102
# SIMPAN TOKEN yang muncul!
```

### Node 2 & 3 - Workers (192.168.56.105, 192.168.56.106)

```bash
# Update & Install Docker (sama seperti Node 1)
sudo apt update && sudo apt upgrade -y
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER
exit
# (Login lagi)

# Join Swarm (ganti TOKEN dengan token dari Node 1)
docker swarm join --token SWMTKN-1-xxxxxxxxxx 192.168.56.102:2377
```

### Verify Cluster (di Node 1)

```bash
docker node ls
# Harus tampil 3 nodes: 1 leader, 2 worker
```

---

## 📥 CLONE PROJECT

### Option 1: Git Clone (Recommended)

```bash
# Di Node 1
sudo apt install git -y
git clone https://github.com/[username]/streamfix-project.git
cd streamfix-project
```

### Option 2: Manual Transfer via WinSCP

```
1. Buka WinSCP di Windows
2. Connect: 192.168.56.102, user: streamfix, pass: streamfix123
3. Drag folder streamfix-project dari Windows ke VM
```

---

## 🚀 BUILD & DEPLOY

### Di Node 1

```bash
cd ~/streamfix-project

# Build images (10-15 menit)
docker build -t streamfix-frontend:latest ./frontend
docker build -t streamfix-backend:latest ./backend

# Setup dummy video files
bash scripts/setup-test-data.sh

# Deploy stack
docker stack deploy -c docker-compose.yml streamfix

# Monitor deployment
watch docker service ls
# Tunggu sampai semua X/X (Ctrl+C untuk keluar)

# Check logs jika ada masalah
docker service logs streamfix_backend
docker service logs streamfix_frontend
```

---

## ✅ VERIFY DEPLOYMENT

```bash
# Di Node 1
curl http://localhost:8080/health
curl http://localhost:8080/api/catalog

# Test dari Windows
# Browser: http://192.168.56.102:8080
```

---

## 📊 WEEKLY DEMOS

### Week 1: Disaster Recovery

**Terminal 1 (Windows):**
```bash
cd streamfix-project
k6 run week1/load-test-week1.js
```

**Terminal 2 (Node 1) - saat load test berjalan:**
```bash
bash scripts/week1-simulate-failure.sh
# Input: node2

# Observe
docker service ps streamfix_backend
docker node ls
```

---

### Week 2: Auto-Scaling

```bash
# Reset replika ke 1
docker service scale streamfix_frontend=1

# Terminal 1 (Node 1)
python3 week2/autoscaler.py

# Terminal 2 (Node 1)
watch docker service ls

# Terminal 3 (Windows)
k6 run week2/load-test-week2.js
```

---

### Week 3: Resource Limits

```bash
# Deploy single-host dengan limits
docker stack rm streamfix
docker compose -f week3/docker-compose-week3.yml up -d

# Monitor
watch docker stats

# Load test (Windows)
k6 run week3/load-test-week3.js

# Cleanup & redeploy Swarm
docker compose -f week3/docker-compose-week3.yml down -v
docker stack deploy -c docker-compose.yml streamfix
```

---

### Week 4: Partial Failure

**Terminal 1 (Windows):**
```bash
k6 run week4/load-test-week4.js
```

**Terminal 2 (Node 1) - menit ke-2:**
```bash
bash scripts/week4-kill-backend.sh

# Browser masih bisa akses katalog (graceful degradation)
# Playback dapat 503 JSON (bukan 500 HTML error)
```

---

### Week 5: Redis Caching

```bash
# A/B testing otomatis (Windows)
k6 run week5/load-test-week5.js

# Results akan tampil:
# - no_cache: lambat, DB CPU tinggi
# - with_cache: cepat, DB CPU rendah
```

---

### Week 6: CDN Simulation

```bash
# Deploy CDN stack
docker compose -f week6/docker-compose-cdn.yml up -d

# Test manual
curl -I http://192.168.56.102:8082/test-video.mp4  # Origin
curl -I http://192.168.56.102:8083/test-video.mp4  # Edge (1st: MISS)
curl -I http://192.168.56.102:8083/test-video.mp4  # Edge (2nd: HIT)

# Load test (Windows)
k6 run week6/load-test-week6.js

# Monitor network I/O
watch "docker stats --no-stream streamfix-origin streamfix-edge --format 'table {{.Name}}\t{{.NetIO}}'"
```

---

## 🔍 MONITORING COMMANDS

```bash
# Service status
docker service ls

# Service logs
docker service logs -f streamfix_backend
docker service logs -f streamfix_frontend

# Container stats
docker stats

# Node status
docker node ls

# Network
docker network ls

# Volumes
docker volume ls

# Full monitoring dashboard
bash monitoring/metrics.sh
```

---

## 🛠️ TROUBLESHOOTING

### Service tidak start

```bash
# Check logs
docker service logs streamfix_backend

# Check tasks
docker service ps streamfix_backend --no-trunc

# Check constraints
docker service inspect streamfix_backend | grep -A5 Constraints
```

### Database connection error

```bash
# Check PostgreSQL logs
docker service logs streamfix_shard1_primary
docker service logs streamfix_shard2_primary

# Manual connect test
docker exec -it $(docker ps -q -f name=streamfix_backend) sh
ping shard1_primary
ping shard2_primary
```

### Redis connection error

```bash
# Check Redis
docker service logs streamfix_redis

# Test from backend
docker exec -it $(docker ps -q -f name=streamfix_backend) sh
ping redis
nc -zv redis 6379
```

---

## 🔄 RESTART / CLEANUP

### Restart single service

```bash
docker service update --force streamfix_backend
```

### Restart entire stack

```bash
docker stack rm streamfix
# Tunggu ~30 detik
docker stack deploy -c docker-compose.yml streamfix
```

### Full cleanup (HATI-HATI: data akan hilang!)

```bash
# Remove stack
docker stack rm streamfix

# Remove volumes
docker volume prune -f

# Remove networks
docker network prune -f

# Redeploy from scratch
docker stack deploy -c docker-compose.yml streamfix
```

### Leave Swarm (untuk reset cluster)

```bash
# Di worker nodes
docker swarm leave

# Di manager node (force)
docker swarm leave --force

# Init ulang di Node 1
docker swarm init --advertise-addr 192.168.56.102
```

---

## 📸 RECORDING SETUP

### OBS Studio Layout

```
1. Add Source → Display Capture → Full Screen
2. Add Source → Window Capture → Terminal
3. Add Source → Window Capture → Browser
4. Layout:
   - Top: Browser (http://192.168.56.102:8080)
   - Bottom Left: docker stats
   - Bottom Right: k6 / commands
5. Start Recording (Ctrl+Shift+R)
```

---

## 🎓 Git Commands (untuk Update)

```bash
# Check status
git status

# Add changes
git add .

# Commit
git commit -m "Update: description"

# Push
git push

# Pull latest
git pull
```

---

## 📋 Pre-Demo Checklist

```bash
# 1. Cluster health
docker node ls                    # 3 Ready
docker service ls                 # All X/X

# 2. Network connectivity
ping 192.168.56.102              # Node 1
ping 192.168.56.105              # Node 2
ping 192.168.56.106              # Node 3

# 3. Application health
curl http://192.168.56.102:8080/health
curl http://192.168.56.102:8080/api/catalog

# 4. Browser access
# http://192.168.56.102:8080 → UI OK

# 5. k6 ready
k6 version

# 6. Snapshot VM (rollback insurance)
# VirtualBox → Right-click VM → Snapshots → Take
```

---

**Copy-paste commands ini untuk mempercepat setup!** ⚡

**Semua command sudah tested dan siap pakai!** ✅
