# StreamFix Deployment Guide

## 🖥️ System Requirements

### Host Machine (Laptop)
- **CPU**: Intel Core i5-12450H (8 cores, 12 threads) ✅
- **RAM**: 8 GB DDR4 ✅ (akan digunakan 5GB untuk VMs, 3GB untuk host)
- **Storage**: 512 GB SSD ✅
- **OS**: Windows 11 (dengan VirtualBox)
- **Network**: Wi-Fi atau Ethernet untuk VM networking

> ⚠️ **Penting:** Dengan RAM 8 GB, tutup aplikasi berat lainnya (Chrome, VSCode, game) saat menjalankan demo untuk performa optimal.

### Virtual Machine Requirements
Karena keterbatasan RAM (8GB total), kita gunakan alokasi konservatif:

| Node | Role | vCPU | RAM | Storage | IP |
|------|------|------|-----|---------|-------------|
| Node 1 | Manager | 2 | 2 GB | 20 GB | 192.168.56.102 |
| Node 2 | Worker | 2 | 1.5 GB | 20 GB | 192.168.56.105 |
| Node 3 | Worker | 2 | 1.5 GB | 20 GB | 192.168.56.106 |
| **Total** | | **6** | **5 GB** | **60 GB** | |

**Note**: Sisa 3GB RAM untuk host OS, VirtualBox, browser, tools, dll.

## 📦 Prerequisites Installation

### 1. Install VirtualBox

```bash
# Windows
# Download dari https://www.virtualbox.org/wiki/Downloads
# Install dengan default settings
```

### 2. Download Ubuntu Server ISO

```bash
# Download Ubuntu Server 22.04 LTS
# https://ubuntu.com/download/server
# File: ubuntu-22.04.3-live-server-amd64.iso
```

### 3. Install k6 (Load Testing Tool)

```bash
# Windows (PowerShell as Admin)
choco install k6

# Atau download binary dari:
# https://github.com/grafana/k6/releases
```

## 🚀 Setup Virtual Machines

### Step 1: Create Node 1 (Manager)

**VirtualBox Settings:**
1. New VM → Name: "StreamFix-Node1"
2. Type: Linux, Version: Ubuntu (64-bit)
3. Memory: 2048 MB (2 GB)
4. Hard disk: Create virtual disk, 20 GB, VDI, Dynamically allocated
5. Settings → System → Processor: 2 CPUs
6. Settings → Network:
   - Adapter 1: NAT (for internet)
   - Adapter 2: Host-Only Adapter (vboxnet0)

**Install Ubuntu:**
1. Start VM → Select ISO → Install Ubuntu Server
2. Configuration:
   - Hostname: `node1`
   - Username: `streamfix`
   - Password: `streamfix123`
3. Install OpenSSH server: ✅ Yes
4. Skip Docker installation (we'll install manually)

**Post-Install Configuration:**
```bash
# Login ke VM

# Update system
sudo apt update && sudo apt upgrade -y

# Install Docker
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER

# Configure static IP untuk Host-Only adapter
sudo nano /etc/netplan/00-installer-config.yaml
```

Add this configuration:
```yaml
network:
  version: 2
  ethernets:
    enp0s3:  # NAT adapter
      dhcp4: true
    enp0s8:  # Host-Only adapter
      addresses:
        - 192.168.56.102/24
      dhcp4: false
```

```bash
# Apply network config
sudo netplan apply

# Verify IP
ip addr show enp0s8
# Should show: 192.168.56.102

# Reboot
sudo reboot
```

### Step 2: Clone Node 1 → Node 2 & Node 3

**VirtualBox:**
1. Right-click Node1 → Clone
2. Name: StreamFix-Node2
3. Clone type: Full clone
4. Generate new MAC addresses: ✅
5. Repeat untuk Node3

**Configure Node 2:**
```bash
# Login to Node 2 VM

# Change hostname
sudo hostnamectl set-hostname node2

# Change IP address
sudo nano /etc/netplan/00-installer-config.yaml
# Change IP to: 192.168.56.105

sudo netplan apply
sudo reboot
```

**Configure Node 3:**
```bash
# Login to Node 3 VM

# Change hostname
sudo hostnamectl set-hostname node3

# Change IP to: 192.168.56.106
sudo nano /etc/netplan/00-installer-config.yaml
sudo netplan apply
sudo reboot
```

### Step 3: Verify Network Connectivity

```bash
# From your Windows host
ping 192.168.56.102
ping 192.168.56.105
ping 192.168.56.106

# All should respond
```

```bash
# From Node 1, test connectivity to workers
ping 192.168.56.105
ping 192.168.56.106

# From Node 2/3, test connectivity to manager
ping 192.168.56.102
```

## 🐋 Initialize Docker Swarm

### Step 1: Initialize Swarm on Node 1 (Manager)

```bash
# SSH to Node 1
ssh streamfix@192.168.56.102

# Initialize Swarm
docker swarm init --advertise-addr 192.168.56.102

# Output will show join token, save it!
# Example:
# docker swarm join --token SWMTKN-1-xxxxxxxxxxxxx 192.168.56.102:2377
```

### Step 2: Join Workers

```bash
# SSH to Node 2
ssh streamfix@192.168.56.105

# Join swarm (use token from step 1)
docker swarm join --token <TOKEN_FROM_NODE1> 192.168.56.102:2377

# Expected output:
# This node joined a swarm as a worker.
```

```bash
# SSH to Node 3
ssh streamfix@192.168.56.106

# Join swarm
docker swarm join --token <TOKEN_FROM_NODE1> 192.168.56.102:2377
```

### Step 3: Verify Cluster

```bash
# On Node 1 (Manager)
docker node ls

# Expected output:
# ID            HOSTNAME   STATUS    AVAILABILITY   MANAGER STATUS
# xxxxx *       node1      Ready     Active         Leader
# xxxxx         node2      Ready     Active
# xxxxx         node3      Ready     Active
```

## 📦 Deploy StreamFix Application

### Step 1: Transfer Project Files to Node 1

**From Windows host:**
```bash
# Using SCP (from project root)
scp -r streamfix-project streamfix@192.168.56.102:~/

# Atau menggunakan WinSCP, FileZilla, dll
```

### Step 2: Build Docker Images on Node 1

```bash
# SSH to Node 1
ssh streamfix@192.168.56.102
cd ~/streamfix-project

# Build Frontend image
cd frontend
docker build -t streamfix-frontend:latest .

# Build Backend image
cd ../backend
docker build -t streamfix-backend:latest .

cd ..

# Verify images
docker images | grep streamfix
# Should show:
# streamfix-frontend   latest   xxx   xxx
# streamfix-backend    latest   xxx   xxx
```

### Step 3: Distribute Images to Workers

Swarm akan otomatis pull image dari Node 1 **JIKA** Node 1 menjalankan local registry. Jika tidak, Anda perlu distribute manual via save/load.

**Option A: Local Registry (Recommended — Paling Mudah)**
```bash
# Di Node 1, buat local registry
docker service create --name registry --publish published=5000,target=5000 registry:2

# Tunggu registry ready
docker service ps registry

# Tag images dengan registry address
docker tag streamfix-frontend:latest 192.168.56.102:5000/streamfix-frontend:latest
docker tag streamfix-backend:latest 192.168.56.102:5000/streamfix-backend:latest

# Push ke registry
docker push 192.168.56.102:5000/streamfix-frontend:latest
docker push 192.168.56.102:5000/streamfix-backend:latest

# PENTING: Update docker-compose.yml - ganti image name
# Dari: image: streamfix-frontend:latest
# Jadi: image: 192.168.56.102:5000/streamfix-frontend:latest
# (Lakukan untuk frontend dan backend)
```

**Option B: Swarm Auto-Pull (Paling Praktis untuk Demo)**

Swarm sebenarnya bisa otomatis pull image dari Node 1 **JIKA** image sudah ada di Node 1. Trick: build image langsung di Node 1, deploy via stack, Swarm akan distribute otomatis.

```bash
# Di Node 1, pastikan Docker daemon listen di TCP (bukan hanya Unix socket)
# SKIP langkah distribute — langsung deploy!
docker stack deploy -c docker-compose.yml streamfix

# Swarm akan otomatis pull image dari Node 1 ke worker nodes
# Jika gagal (image not found di worker), gunakan Option C
```

**Option C: Manual Save/Load (Fallback)**

Jika Swarm gagal auto-pull, distribute manual via save/load:

```bash
# Di Node 1
docker save streamfix-frontend:latest streamfix-backend:latest | gzip > streamfix-images.tar.gz

# Transfer ke Node 2
scp streamfix-images.tar.gz streamfix@192.168.56.105:~/

# Transfer ke Node 3
scp streamfix-images.tar.gz streamfix@192.168.56.106:~/

# Di Node 2, load images
ssh streamfix@192.168.56.105
gunzip -c streamfix-images.tar.gz | docker load

# Di Node 3, load images
ssh streamfix@192.168.56.106
gunzip -c streamfix-images.tar.gz | docker load

# Verify di semua node
docker images | grep streamfix
```

**Rekomendasi:** Gunakan Option A (registry) untuk setup permanen, atau Option B (auto-pull) untuk demo cepat. Option C hanya jika Option A & B gagal.

### Step 4: Create Overlay Network

```bash
# On Node 1 (Manager)
docker network create --driver overlay --attachable streamfix-net

# Verify
docker network ls | grep streamfix
```

### Step 5: Deploy Stack

```bash
# On Node 1 (Manager)
cd ~/streamfix-project

# Deploy stack
docker stack deploy -c docker-compose.yml streamfix

# Verify deployment
docker stack services streamfix

# Expected output:
# NAME                   REPLICAS   IMAGE
# streamfix_frontend     3/3        streamfix-frontend:latest
# streamfix_backend      2/2        streamfix-backend:latest
# streamfix_redis        1/1        redis:7-alpine
# streamfix_postgres...  ...        ...

# Check where containers are running
docker stack ps streamfix

# Should show containers distributed across node1, node2, node3
```

### Step 6: Verify Application

```bash
# Check if services are healthy
docker service ls

# All replicas should show X/X (e.g., 3/3)

# Test from Node 1
curl http://localhost:8080/health
# Expected: OK

curl http://localhost:8080/api/catalog
# Expected: JSON with video list
```

**Test from Windows host:**
```bash
# Open browser
http://192.168.56.102:8080

# Should show StreamFix homepage
```

## 🧪 Testing & Validation

### Health Checks

```bash
# On Node 1

# Check all services
docker service ls

# Check service logs
docker service logs streamfix_frontend
docker service logs streamfix_backend

# Check database connectivity
docker exec -it $(docker ps -q -f name=postgres-shard1) psql -U streamfix -d streamfix_shard1 -c "SELECT COUNT(*) FROM videos;"
# Expected: (8) for shard 1

# Check Redis
docker exec -it $(docker ps -q -f name=redis) redis-cli PING
# Expected: PONG
```

### Performance Baseline

```bash
# From Windows host (or Node 1)
k6 run --vus 10 --duration 30s streamfix-project/week1/load-test-week1.js

# Expected:
# ✓ Success rate > 99%
# ✓ Avg response time < 200ms
# ✓ P95 response time < 500ms
```

## 📊 Monitoring

### Docker Stats

```bash
# On Node 1
watch -n 2 docker stats

# Monitor CPU, Memory, Network I/O
```

### Service Status

```bash
# Service overview
watch -n 2 "docker service ls"

# Detailed service info
docker service ps streamfix_frontend --no-trunc
```

### Logs

```bash
# Real-time logs
docker service logs -f streamfix_backend

# Follow specific container
docker logs -f <container_id>
```

## 🔧 Troubleshooting

### Problem: Container tidak start

```bash
# Check service logs
docker service logs streamfix_backend

# Check container status
docker service ps streamfix_backend --no-trunc

# Common issues:
# - Image not found on worker nodes
# - Resource constraints
# - Port conflicts
```

**Solution:**
```bash
# Verify image exists on all nodes
docker images | grep streamfix

# Check resource usage
docker stats

# Remove and redeploy
docker service rm streamfix_backend
docker stack deploy -c docker-compose.yml streamfix
```

### Problem: Cannot connect to service

```bash
# Check network
docker network inspect streamfix-net

# Check firewall
sudo ufw status
sudo ufw allow 8080/tcp
sudo ufw allow 2377/tcp
sudo ufw allow 7946/tcp
sudo ufw allow 7946/udp
sudo ufw allow 4789/udp

# Test connectivity
curl http://localhost:8080/health
```

### Problem: Database connection error

```bash
# Check PostgreSQL logs
docker service logs streamfix_postgres-shard1-primary

# Verify database is initialized
docker exec -it $(docker ps -q -f name=postgres-shard1) psql -U streamfix -l

# Test connection from backend
docker exec -it $(docker ps -q -f name=backend) sh
apk add postgresql-client
psql -h postgres-shard1-primary -U streamfix -d streamfix_shard1
```

## 🎉 Verification Checklist

✅ **Infrastructure:**
- [ ] 3 VMs running (Node 1, 2, 3)
- [ ] All nodes show "Ready" in `docker node ls`
- [ ] Network connectivity between nodes OK

✅ **Application:**
- [ ] All services show X/X replicas (e.g., 3/3)
- [ ] Frontend accessible via http://192.168.56.102:8080
- [ ] API endpoint returns data: /api/catalog
- [ ] Database shards contain data
- [ ] Redis responds to PING

✅ **Performance:**
- [ ] Load test baseline < 200ms avg response time
- [ ] Success rate > 99%
- [ ] No container crashes under moderate load

## 🔄 Weekly Demo Preparation

Before each weekly demo:

```bash
# Reset to clean state
docker stack rm streamfix
docker volume prune -f
docker network prune -f

# Redeploy
docker stack deploy -c docker-compose.yml streamfix

# Wait for healthy
watch docker service ls
# Wait until all services show X/X replicas
```

## 📚 Next Steps

Setelah deployment berhasil, lanjutkan ke:
1. **Week 1**: [Disaster Recovery Demo](week1/README.md)
2. **Week 2**: [Auto-Scaling Demo](week2/README.md)
3. **Week 3**: [Resource Limits Demo](week3/README.md)
4. **Week 4**: [Partial Failure Demo](week4/README.md)
5. **Week 5**: [Redis Caching Demo](week5/README.md)
6. **Week 6**: [CDN Simulation Demo](week6/README.md)

## 🆘 Support

Jika mengalami masalah, check:
1. Docker logs: `docker service logs <service_name>`
2. Container status: `docker service ps <service_name>`
3. Network connectivity: `ping` between nodes
4. Resource usage: `docker stats`
5. README untuk masing-masing week
