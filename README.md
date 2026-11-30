# StreamFix — Platform Streaming Video On-Premise

> Studi kasus: layanan streaming film dengan basis pengguna global.  
> Masalah utama: latensi pemutaran video di berbagai negara dan kebutuhan uptime 99,99%  
> meskipun server utama mengalami gangguan.  
> **100% On-Premise · Docker Swarm · Tanpa cloud publik**

---

## 🖥️ Spesifikasi Hardware Host (Laptop)

| Komponen | Spesifikasi |
|----------|-------------|
| CPU | Intel Core i5-12450H (8 cores, 12 threads) |
| RAM | 8 GB DDR4 |
| Storage | 512 GB SSD |
| OS | Windows 11 |

**Alokasi VM:** 4-5 GB total → Node 1 (2 GB) + Node 2 (1.5 GB) + Node 3 (1.5 GB).  
Sisa ~3-4 GB untuk Windows host, VirtualBox, Docker, dan tools.

> ⚠️ **Catatan:** Dengan RAM 8 GB, pastikan menutup aplikasi berat lainnya saat menjalankan demo.  
> Untuk performa optimal, disarankan tidak membuka browser dengan banyak tab atau aplikasi lain.

---

## 🏗️ Arsitektur Sistem (Docker Swarm Cluster)

```
Browser / k6 / JMeter
  │  Login · Katalog · Playlist · Favorit · Playback
  │  1 – 1000 Virtual Users
  │
  ▼  :8080
┌─────────────────────────────────────────────────────────────────┐
│          DOCKER SWARM CLUSTER · LAN LOKAL · streamfix-net       │
│                                                                 │
│  Swarm Ingress · Node 1 Manager                                 │
│  host :8080 → Nginx :80 · routing mesh · load balancing        │
│                                                                 │
│  Frontend · Nginx — 3 replika (0.5 CPU · 256 MiB each)         │
│  ┌────────────────┐ ┌────────────────┐ ┌────────────────┐      │
│  │  FE replika 1  │ │  FE replika 2  │ │  FE replika 3  │      │
│  │   (Node 1)     │ │   (Node 2)     │ │   (Node 3)     │      │
│  │ /api→backend   │ │ /api→backend   │ │ /api→backend   │      │
│  └────────────────┘ └────────────────┘ └────────────────┘      │
│                   backend:3001 (overlay)                        │
│                                                                 │
│  Backend · Express/Node.js — 2 replika                          │
│  ┌────────────────────────┐ ┌────────────────────────┐         │
│  │  Backend replika 1     │ │  Backend replika 2     │         │
│  │  (Node 2) :3001        │ │  (Node 3) :3001        │         │
│  │  → Redis & ShardRouter │ │  → Redis & ShardRouter │         │
│  └────────────────────────┘ └────────────────────────┘         │
│                                                                 │
│  Redis (Node 1) · :6379 · TTL 60s · HIT/MISS logging           │
│                                                                 │
│  Data Tier — PostgreSQL 15 · Sharding + Replication            │
│  ┌─────────────────────────┐ ┌─────────────────────────┐       │
│  │ Shard 1 Primary (Node1) │ │ Shard 2 Primary (Node2) │       │
│  │ video_id mod 2 = 0      │ │ video_id mod 2 = 1      │       │
│  │ :5432 · persistent vol  │ │ :5432 · persistent vol  │       │
│  └───────────┬─────────────┘ └──────────────┬──────────┘       │
│    streaming │ replication      streaming   │ replication       │
│  ┌───────────▼─────────────┐ ┌──────────────▼──────────┐       │
│  │ Shard 1 Standby (Node3) │ │ Shard 2 Standby (Node1) │       │
│  └─────────────────────────┘ └─────────────────────────┘       │
│                                                                 │
│  Backup Service (Node 3) · pg_basebackup terjadwal              │
└─────────────────────────────────────────────────────────────────┘

MEDIA DELIVERY (Node 1)
  Origin · Nginx :8082 → /home/user/week6/files
  Edge   · Nginx :8083 → proxy_cache (Docker volume edge-cache)
                                    X-Cache-Status: HIT / MISS
```

### Penempatan Replika per Node

| Komponen | Node 1 (Manager) | Node 2 (Worker) | Node 3 (Worker) |
|----------|-----------------|-----------------|-----------------|
| Control Plane | ✅ | — | — |
| Frontend | ✅ | ✅ | ✅ |
| Backend | — | ✅ | ✅ |
| Redis | ✅ | — | — |
| PostgreSQL Shard 1 Primary | ✅ | — | — |
| PostgreSQL Shard 1 Standby | — | — | ✅ |
| PostgreSQL Shard 2 Primary | — | ✅ | — |
| PostgreSQL Shard 2 Standby | ✅ | — | — |
| Backup Service | — | — | ✅ |
| Media Origin + Edge | ✅ | — | — |

---

## 📅 Demo Mingguan (1 – 1000 VU)

| Week | Skenario | Load | Indikator Sukses |
|------|----------|------|-----------------|
| **W1** | Disaster Recovery — Node 2 mati | 500 VU | Swarm reschedule < 30s, uptime > 99% |
| **W2** | Auto-Scaling — CPU-based | 1 → 1000 VU | Response time turun >90% setelah scale |
| **W3** | Resource Isolation — Docker limits | 1000 VU brutal | CPU container ≤ 50%, host tidak hang |
| **W4** | Partial Failure — Backend mati | 1000 VU | Katalog tetap tampil, playback graceful 503 |
| **W5** | Redis Caching — A/B test | 1000 VU | Cache avg <100ms, DB CPU <10% |
| **W6** | CDN Edge Cache — Origin vs Edge | 1000 VU | Origin network ~0, cache hit rate >95% |

---

## 🚀 Quick Start

### 1. Setup VM (VirtualBox)
```
Node 1 (Manager): IP 192.168.56.102 · 2 vCPU · 2 GB RAM
Node 2 (Worker) : IP 192.168.56.105 · 2 vCPU · 1.5 GB RAM
Node 3 (Worker) : IP 192.168.56.106 · 2 vCPU · 1.5 GB RAM
```
Panduan lengkap → [SETUP_VM.md](SETUP_VM.md)

### 2. Install Docker di semua node
```bash
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER
newgrp docker
```

### 3. Inisialisasi Swarm (Node 1)
```bash
docker swarm init --advertise-addr 192.168.56.102
# Simpan token yang muncul
```

### 4. Join Workers (Node 2 & 3)
```bash
docker swarm join --token <TOKEN> 192.168.56.102:2377
```

### 5. Copy project ke Node 1 & Build
```bash
# Di Node 1
cd ~/streamfix-project
docker build -t streamfix-frontend:latest ./frontend
docker build -t streamfix-backend:latest  ./backend
```

### 6. Deploy Stack
```bash
bash scripts/deploy.sh
# atau manual:
docker stack deploy -c docker-compose.yml streamfix
```

### 7. Buat test data
```bash
bash scripts/setup-test-data.sh
```

### 8. Verifikasi
```bash
docker service ls                           # semua replika harus X/X
curl http://192.168.56.102:8080/health      # → {"status":"healthy"}
curl http://192.168.56.102:8080/api/catalog # → JSON video list
```

---

## 📦 Port Map

| Port | Layanan |
|------|---------|
| 8080 | Frontend (Swarm Ingress) |
| 3001 | Backend API (internal overlay) |
| 5432 | PostgreSQL Shard 1 & 2 (internal) |
| 6379 | Redis (internal) |
| 8082 | Media Origin Server |
| 8083 | Media Edge (CDN cache) |
| 2377/TCP | Swarm management |
| 7946/TCP+UDP | Container network discovery |
| 4789/UDP | Overlay network VXLAN |

---

## 🧰 Perintah Penting

```bash
# Status cluster
docker node ls
docker service ls
docker stack ps streamfix

# Monitoring real-time
docker stats
bash monitoring/metrics.sh

# Scaling manual
docker service scale streamfix_frontend=5

# Logs
docker service logs -f streamfix_backend

# Hapus stack
docker stack rm streamfix
```

---

## 📚 Dokumentasi Lengkap

| Dokumen | Isi |
|---------|-----|
| [SETUP_VM.md](SETUP_VM.md) | Panduan setup VirtualBox + network |
| [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) | Panduan deploy step-by-step |
| [QUICK_START.md](QUICK_START.md) | Cheatsheet demo per week |
| [week1/README.md](week1/README.md) | Demo W1: Disaster Recovery |
| [week2/README.md](week2/README.md) | Demo W2: Auto-Scaling |
| [week3/README.md](week3/README.md) | Demo W3: Resource Limits |
| [week4/README.md](week4/README.md) | Demo W4: Partial Failure |
| [week5/README.md](week5/README.md) | Demo W5: Redis Caching |
| [week6/README.md](week6/README.md) | Demo W6: CDN Simulation |

---

## 🎓 Stack Teknologi

| Komponen | Teknologi | Versi |
|----------|-----------|-------|
| Frontend | Nginx | 1.25-alpine |
| Backend | Node.js + Express | 18-alpine |
| Database | PostgreSQL | 15-alpine |
| Cache | Redis | 7-alpine |
| Orkestrasi | Docker Swarm | 24.x |
| Load Test | k6 | latest |
| Auto-Scaler | Python | 3.x |
| CDN Sim | Nginx proxy_cache | 1.25-alpine |

---

*StreamFix — Proyek Edukatif Cloud Computing · On-Premise Streaming Platform*
