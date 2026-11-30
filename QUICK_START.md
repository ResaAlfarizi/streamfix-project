# StreamFix — Quick Start & Demo Cheatsheet

> Panduan cepat untuk tiap skenario demo mingguan.  
> Jalankan semua perintah dari **Node 1 (Manager) 192.168.56.102** kecuali dinyatakan lain.

---

## ⚡ Setup Awal (Lakukan Sekali)

```bash
# 1. Init Swarm (Node 1)
docker swarm init --advertise-addr 192.168.56.102

# 2. Join workers (Node 2 & Node 3 — jalankan di masing-masing node)
docker swarm join --token <TOKEN> 192.168.56.102:2377

# 3. Verifikasi cluster (Node 1)
docker node ls

# 4. Build images (Node 1, dari root project)
docker build -t streamfix-frontend:latest ./frontend
docker build -t streamfix-backend:latest  ./backend

# 5. Deploy stack (Node 1)
docker stack deploy -c docker-compose.yml streamfix

# 6. Buat test data video
bash scripts/setup-test-data.sh

# 7. Tunggu semua service healthy
watch docker service ls
# Semua harus tampil X/X (misal 3/3, 2/2, 1/1)
```

---

## 📅 Week 1: Disaster Recovery (Node Failure)

**Tujuan**: Swarm otomatis reschedule container saat Node 2 mati.

```bash
# Terminal 1 — Jalankan load test (500 VU, 7 menit)
k6 run week1/load-test-week1.js

# Terminal 2 — Monitor distribusi container
watch docker service ps streamfix_backend

# Terminal 3 — Simulasi node failure (SAAT load test berjalan)
bash scripts/week1-simulate-failure.sh
# Masukkan: node2

# Yang terjadi:
# - Node 2 masuk status "Down" / "Drain"
# - Container yang ada di Node 2 dijadwalkan ulang ke Node 1 atau Node 3
# - Load test terus berjalan, error rate < 1%
```

**Indikator sukses:**
- `docker node ls` → node2 status Drain/Down
- `docker service ps streamfix_backend` → container pindah ke node lain
- k6: success rate > 99%, downtime < 10 detik

**Restore node setelah demo:**
```bash
docker node update --availability active node2
```

---

## 📅 Week 2: Auto-Scaling

**Tujuan**: CPU tinggi memicu scale-up otomatis, response time turun drastis.

```bash
# Reset ke 1 replika Frontend
docker service scale streamfix_frontend=1

# Terminal 1 — Jalankan auto-scaler
python3 week2/autoscaler.py

# Terminal 2 — Monitor replika
watch docker service ls

# Terminal 3 — Monitor CPU
watch "docker stats --no-stream --format 'table {{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}'"

# Terminal 4 — Load test bertahap (1 → 1000 VU)
k6 run week2/load-test-week2.js

# Yang terjadi:
# - CPU Frontend naik melewati 70%
# - Autoscaler log tampil "⬆️  SCALING UP: 1 → 2"
# - Replika bertambah 1 per 2 check (tiap 20 detik)
# - Response time di k6 turun setelah replika bertambah
```

**Indikator sukses:**
- Replika Frontend naik dari 1 → beberapa (hingga 10)
- Response time turun > 90% setelah scaling
- Autoscaler log tampil scaling event

**Reset:**
```bash
docker service scale streamfix_frontend=3   # Kembali ke default
pkill -f autoscaler.py
```

---

## 📅 Week 3: Resource Isolation & Limits

**Tujuan**: CPU container mentok di 50%, host OS tetap responsive.

```bash
# Deploy single-host (bukan Swarm, agar resource limit terlihat jelas)
docker compose -f week3/docker-compose-week3.yml up -d

# Terminal 1 — Monitor resource tiap 2 detik
watch -n 2 docker stats

# Terminal 2 — Brutal load test 1000 VU
k6 run week3/load-test-week3.js

# Yang dibuktikan:
# - CPU kolom docker stats: frontend TIDAK pernah > ~50%
# - Memory: TIDAK pernah > 256 MiB per container
# - Windows host masih bisa buka aplikasi lain (bukan hang)
```

**Inspect resource limit:**
```bash
docker inspect streamfix-week3-frontend-1 | grep -A 3 NanoCpus
# NanoCpus: 500000000 = 0.5 CPU ✅
```

**Cleanup:**
```bash
docker compose -f week3/docker-compose-week3.yml down -v
# Lanjut pakai Swarm lagi:
docker stack deploy -c docker-compose.yml streamfix
```

---

## 📅 Week 4: Partial Failure (Graceful Degradation)

**Tujuan**: Backend mati → Frontend tetap hidup, katalog tampil, playback graceful error.

```bash
# Terminal 1 — Load test 1000 VU
k6 run week4/load-test-week4.js

# Terminal 2 — Saat load test berjalan (menit ke-2), matikan backend
bash scripts/week4-kill-backend.sh

# Terminal 3 — Verifikasi
curl http://192.168.56.102:8080/health
# → 200 OK (Frontend hidup)

curl http://192.168.56.102:8080/api/catalog
# → 200 OK dari cache Redis ATAU 503 dengan JSON {"canBrowse":true}

# Buka browser → katalog masih tampil dengan warning banner
```

**Indikator sukses:**
- Frontend tetap accessible (tidak white screen)
- Tidak ada error 500 raw ke user
- Pesan graceful: "Service temporarily unavailable"
- k6: `hard_errors_500 = 0`, `graceful_degradation_count > 0`

**Restore:**
```bash
docker service scale streamfix_backend=2
sleep 15
curl http://192.168.56.102:8080/api/catalog   # kembali normal
```

---

## 📅 Week 5: Redis Caching & Database Sharding

**Tujuan**: Pembuktian cache Redis mempercepat response time dan mengurangi beban DB.

```bash
# ===== TEST A: Tanpa Cache (matikan Redis dulu) =====
docker service scale streamfix_redis=0
sleep 5

# Monitor DB CPU di terminal lain
watch "docker stats --no-stream --format 'table {{.Name}}\t{{.CPUPerc}}'"

# Jalankan Test A (scenario: no_cache akan run)
k6 run week5/load-test-week5.js
# Catat: DB CPU tinggi (~80-100%), response time lambat

# ===== TEST B: Dengan Redis Cache =====
docker service scale streamfix_redis=1
sleep 10   # Tunggu Redis healthy

# Flush cache agar mulai dari MISS
docker exec $(docker ps -q -f name=streamfix_redis) redis-cli FLUSHALL

# Jalankan Test B (akan berjalan otomatis setelah Test A selesai, startTime: 3m30s)
# Atau jalankan ulang script yang sama — Test B mulai di menit 3:30

# Monitor cache hits
docker exec $(docker ps -q -f name=streamfix_redis) redis-cli INFO stats | grep keyspace
```

**Verifikasi sharding:**
```bash
# Shard 1 (video ID genap: 2, 4, 6, ...)
docker exec -it $(docker ps -q -f name=shard1-primary) \
  psql -U streamfix -d streamfix_shard1 -c "SELECT id, title FROM videos ORDER BY id;"

# Shard 2 (video ID ganjil: 1, 3, 5, ...)
docker exec -it $(docker ps -q -f name=shard2-primary) \
  psql -U streamfix -d streamfix_shard2 -c "SELECT id, title FROM videos ORDER BY id;"
```

**Indikator sukses:**
- Test A: response avg ~500-2000ms, DB CPU ~80-100%
- Test B: response avg <100ms, DB CPU <10%, cache hit >90%

---

## 📅 Week 6: CDN Simulation (Edge Cache)

**Tujuan**: Edge server mengurangi beban Origin sampai ~99% untuk file statis.

```bash
# 1. Pastikan test file sudah ada (5MB per file)
ls week6/files/
# Harus ada: test-video.mp4, sample-1.mp4, dll

# Jika belum ada (jalankan di Linux VM):
bash scripts/setup-test-data.sh

# 2. Deploy CDN stack
docker compose -f week6/docker-compose-cdn.yml up -d

# 3. Verifikasi Origin & Edge berjalan
curl -I http://192.168.56.102:8082/test-video.mp4   # Origin
curl -I http://192.168.56.102:8083/test-video.mp4   # Edge (1st: MISS)
curl -I http://192.168.56.102:8083/test-video.mp4   # Edge (2nd: HIT ✅)

# 4. Buka 2 terminal monitoring:
# Terminal 1 — Monitor Origin network I/O
watch "docker stats --no-stream --format 'table {{.Name}}\t{{.NetIO}}' streamfix-origin streamfix-edge"

# Terminal 2 — Lihat cache log real-time
docker exec streamfix-edge tail -f /var/log/nginx/access.log

# 5. Jalankan load test A/B (Origin dulu, lalu Edge setelah 2m30s)
k6 run week6/load-test-week6.js
```

**Manual test cache status:**
```bash
# Request ke Edge — header X-Cache-Status harus HIT setelah pertama
curl -sI http://192.168.56.102:8083/test-video.mp4 | grep X-Cache-Status
# → X-Cache-Status: HIT
```

**Indikator sukses:**
- Origin network I/O via Edge ≈ 0 KB (99% offload)
- Edge network I/O tinggi (melayani semua traffic)
- `X-Cache-Status: HIT` di access log
- k6: Edge avg duration jauh lebih rendah dari Origin

**Cleanup:**
```bash
docker compose -f week6/docker-compose-cdn.yml down -v
```

---

## 🧰 Perintah Monitoring Umum

```bash
# Status semua service
docker service ls

# Status per service (node mana yang jalankan)
docker service ps streamfix_frontend
docker service ps streamfix_backend

# Real-time CPU & Memory
docker stats

# Logs real-time
docker service logs -f streamfix_backend
docker service logs -f streamfix_frontend

# Node cluster
docker node ls

# Restart service (force redeploy)
docker service update --force streamfix_backend

# Scale manual
docker service scale streamfix_frontend=5

# Dashboard monitoring lengkap
bash monitoring/metrics.sh
```

---

## 🔄 Reset Penuh Sebelum Demo

```bash
docker stack rm streamfix
sleep 10
docker system prune -f   # Hapus image/container/volume unused
docker stack deploy -c docker-compose.yml streamfix
watch docker service ls  # Tunggu semua X/X
```

---

## 🆘 Troubleshooting Cepat

| Problem | Solusi |
|---------|--------|
| Container tidak start | `docker service ps <svc> --no-trunc` → lihat error |
| Image not found di worker | Build di Node 1, `docker save` + `docker load` di worker |
| DB connection refused | `docker service logs streamfix_postgres-shard1-primary` |
| Redis tidak respond | `docker exec <id> redis-cli PING` |
| k6 tidak connect | Cek IP di load test script, cek firewall `ufw allow 8080/tcp` |
| Node 2 tidak bisa join | Pastikan port 2377, 7946, 4789 terbuka di semua node |

```bash
# Buka port Swarm (jalankan di semua node)
sudo ufw allow 2377/tcp
sudo ufw allow 7946/tcp
sudo ufw allow 7946/udp
sudo ufw allow 4789/udp
sudo ufw allow 8080/tcp
```
