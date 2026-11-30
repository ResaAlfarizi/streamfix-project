# StreamFix — Project Summary

## 🎬 Overview

**StreamFix** adalah platform streaming video on-premise yang dibangun menggunakan Docker Swarm.  
Studi kasus: layanan streaming film dengan pengguna global yang butuh **latensi rendah** dan **uptime 99,99%** meskipun server utama mengalami gangguan.

> 100% lokal · tidak ada cloud publik · 3 VM VirtualBox · Docker Swarm

---

## 🖥️ Spesifikasi Host

| Komponen | Spesifikasi |
|----------|-------------|
| CPU | Intel Core i5-12450H (8 cores, 12 threads) |
| RAM | 8 GB DDR4 |
| Storage | 512 GB SSD |
| OS | Windows 11 |

**Alokasi VM:**
- Node 1 (Manager): 2 vCPU · 2 GB RAM · IP 192.168.56.102
- Node 2 (Worker): 2 vCPU · 1.5 GB RAM · IP 192.168.56.105
- Node 3 (Worker): 2 vCPU · 1.5 GB RAM · IP 192.168.56.106
- **Total VM: 5 GB RAM** — sisa ~3 GB untuk Windows + tools

> ⚠️ **Penting:** Dengan RAM 8 GB, tutup aplikasi lain saat demo untuk performa optimal.

---

## ✅ Status Implementasi

### Backend API (Node.js / Express)
- ✅ `server.js` — entry point, middleware, graceful shutdown
- ✅ Routes: `auth`, `catalog`, `playback`, `playlist`, `favorites`
- ✅ Config: `database.js` (shard router), `redis.js` (cache helper)
- ✅ Middleware: `auth.js` (JWT), `errorHandler.js` (graceful degradation W4)
- ✅ Utils: `logger.js`, `shardRouter.js`
- ✅ Dockerfile (multi-stage build, dumb-init, non-root user)

### Frontend (Nginx + HTML/JS)
- ✅ `index.html` — SPA: katalog, genre filter, graceful degradation W4
- ✅ `nginx.conf` — reverse proxy, timeout, `@backend_unavailable` error page
- ✅ Dockerfile

### Database (PostgreSQL 15)
- ✅ `init-shard1.sql` — users + video ID genap (2,4,6…) + indexes + sample data
- ✅ `init-shard2.sql` — video ID ganjil (1,3,5…) + indexes + sample data
- ✅ 2 primary + 2 standby di docker-compose (streaming replication)

### Cache (Redis)
- ✅ Integrasi di `catalog.js` — cache-aside pattern
- ✅ TTL 60 detik, keys: `catalog:all`, `video:{id}`, `genre:{g}`, `search:{q}`
- ✅ HIT/MISS logging di backend

### Docker Swarm
- ✅ `docker-compose.yml` — full stack: 3 frontend, 2 backend, 2 shard + standby, Redis, Backup
- ✅ Resource limits (W3): 0.5 CPU · 256 MiB untuk frontend, backend, DB
- ✅ Placement constraints: backend only di worker, Redis di manager
- ✅ Health checks semua service
- ✅ Overlay network `streamfix-net`

### Demo per Week

| Week | Komponen | Status |
|------|----------|--------|
| W1 — Disaster Recovery | `load-test-week1.js` · `week1-simulate-failure.sh` | ✅ |
| W2 — Auto-Scaling | `autoscaler.py` · `load-test-week2.js` | ✅ |
| W3 — Resource Limits | `docker-compose-week3.yml` · `load-test-week3.js` | ✅ |
| W4 — Partial Failure | `load-test-week4.js` · `week4-kill-backend.sh` | ✅ |
| W5 — Redis Caching | `load-test-week5.js` (2 scenario A/B) | ✅ |
| W6 — CDN Simulation | `nginx-origin.conf` · `nginx-edge.conf` · `docker-compose-cdn.yml` · `load-test-week6.js` | ✅ |

### Scripts & Monitoring
- ✅ `deploy.sh` — build + stack deploy otomatis
- ✅ `setup-test-data.sh` — buat dummy video file (pakai `dd`)
- ✅ `backup.sh` — pg_basebackup kedua shard
- ✅ `metrics.sh` — dashboard monitoring

---

## 📊 Target Metrik per Week

| Week | Metrik Utama | Target |
|------|-------------|--------|
| W1 | Failover time | < 30 detik |
| W1 | Service availability | > 99% |
| W2 | Response time setelah scale | Turun > 90% |
| W2 | Replika naik dari 1 ke | Hingga 10 |
| W3 | CPU container | ≤ 50% (cap 0.5 CPU) |
| W3 | Memory container | ≤ 256 MiB |
| W4 | Hard 500 error ke user | = 0 |
| W4 | Graceful 503 dengan JSON | Ada |
| W5 | Avg response (cache) | < 100ms |
| W5 | DB CPU saat cache aktif | < 10% |
| W5 | Cache hit rate | > 90% |
| W6 | Origin net I/O via Edge | < 1% dari direct |
| W6 | Cache hit rate Edge | > 95% |

---

## 🚀 Langkah Selanjutnya (Untuk Kamu)

### 1. Setup VM (1–2 jam)
```bash
# Ikuti SETUP_VM.md
# Buat 3 VM Ubuntu Server 22.04 di VirtualBox
# IP: 192.168.56.102 / .105 / .106
# Install Docker di semua node
```

### 2. Build & Deploy (30 menit)
```bash
# Transfer project ke Node 1 via SCP
scp -r streamfix-project streamfix@192.168.56.102:~/

# Di Node 1:
cd ~/streamfix-project
docker build -t streamfix-frontend:latest ./frontend
docker build -t streamfix-backend:latest  ./backend
bash scripts/setup-test-data.sh
docker stack deploy -c docker-compose.yml streamfix
```

### 3. Test per Week (1 jam per week)
```bash
# Ikuti QUICK_START.md untuk cheatsheet tiap week
```

### 4. Rekam Video Demo
- Pakai OBS Studio atau screen recorder bawaan Windows (Win+G)
- Rekam terminal + browser secara bersamaan
- Durasi per demo: 5–10 menit

---

## ❓ Antisipasi Pertanyaan Dosen

**Q: Kenapa Docker Swarm, bukan Kubernetes?**
> Swarm lebih sederhana untuk proyek educational on-premise. Setup Kubernetes di 3 VM dengan RAM masing-masing 1 GB tidak praktis. Swarm native di Docker, tidak perlu install tool tambahan, dan konsep fundamentalnya sama.

**Q: Bagaimana sharding logic-nya?**
> Hash-based sharding: `video_id % 2`. Genap (0) → Shard 1, ganjil (1) → Shard 2. Distribusi merata, deterministik, mudah di-verify langsung dari database.

**Q: Kalau Manager node (Node 1) mati, bagaimana?**
> Cluster Swarm akan down — ini trade-off yang diakui. Best practice production: 3 manager nodes (quorum). Setup ini sengaja menggunakan 1 manager karena keterbatasan RAM laptop (2+1+1 GB). Untuk educational purpose, kegagalan yang didemonstrasikan adalah kegagalan Worker, bukan Manager.

**Q: Redis single point of failure?**
> Ya, dalam setup ini. Jika Redis down, backend fallback ke query database (lebih lambat tapi tetap berfungsi — lihat `cache.isConnected()` check di catalog.js). Production butuh Redis Sentinel atau Redis Cluster.

**Q: Bagaimana failover database otomatis?**
> Setup ini memiliki standby (streaming replication) tapi promotion manual dengan `pg_ctl promote`. Untuk auto-failover production dibutuhkan tool seperti Patroni atau repmgr — di luar scope proyek ini.

**Q: Apakah ini bisa dipakai di production?**
> Tidak — ini educational prototype. Untuk production perlu: TLS/SSL, secrets management, auto-failover DB, Redis HA, CI/CD pipeline, dan security hardening.

---

## 📅 Estimasi Waktu

| Kegiatan | Estimasi |
|----------|---------|
| Setup VirtualBox + 3 VM | 1–2 jam |
| Install Docker + Swarm | 30 menit |
| Build & deploy aplikasi | 30 menit |
| Test & record 6 weekly demo | 6–8 jam (1–1.5 jam/week) |
| Buat slides presentasi | 2–3 jam |
| Latihan presentasi | 1 jam |
| **Total** | **~12–17 jam** |

---

*StreamFix — Proyek Edukatif Cloud Computing*  
*On-Premise Streaming Platform · Docker Swarm · 100% Lokal*
