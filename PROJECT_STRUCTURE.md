# StreamFix — Project Structure

## 📁 Struktur Direktori (Aktual)

```
streamfix-project/
│
├── README.md                        # Arsitektur & overview proyek
├── DEPLOYMENT_GUIDE.md              # Setup step-by-step (VM → Swarm → Deploy)
├── QUICK_START.md                   # Cheatsheet demo per week
├── SETUP_VM.md                      # Panduan VirtualBox + network
├── PROJECT_STRUCTURE.md             # File ini
├── IMPLEMENTATION_STATUS.md         # Status implementasi semua komponen
├── SUMMARY.md                       # Ringkasan proyek & tips presentasi
├── docker-compose.yml               # Main Swarm stack deployment
├── .gitignore
│
├── frontend/                        # Nginx Frontend
│   ├── Dockerfile                   # Build image nginx:1.25-alpine
│   ├── nginx.conf                   # Reverse proxy + error handling W4
│   └── public/
│       └── index.html               # SPA: katalog, genre, graceful degradation
│
├── backend/                         # Express/Node.js API
│   ├── Dockerfile                   # Multi-stage build, node:18-alpine
│   ├── package.json                 # Dependencies: express, pg, redis, jwt, bcrypt
│   ├── server.js                    # Entry point: middleware, routes, graceful shutdown
│   ├── .env.example                 # Template environment variables
│   │
│   ├── config/
│   │   ├── database.js              # PostgreSQL pool + shard router (hash mod 2)
│   │   └── redis.js                 # Redis client + cache helper (get/set/del)
│   │
│   ├── routes/
│   │   ├── auth.js                  # POST /register, /login, /logout · GET /me
│   │   ├── catalog.js               # GET /catalog · /:id · /search/:q · /genre/:g
│   │   ├── playback.js              # POST /start · GET /stream/:id · POST /progress
│   │   ├── playlist.js              # CRUD playlist + playlist items
│   │   └── favorites.js             # GET/POST/DELETE favorites
│   │
│   ├── middleware/
│   │   ├── auth.js                  # JWT verify middleware (authenticateToken)
│   │   └── errorHandler.js          # Global error handler (W4: graceful degradation)
│   │
│   └── utils/
│       ├── logger.js                # Structured JSON logger
│       └── shardRouter.js           # Shard utility functions
│
├── database/                        # PostgreSQL Init Scripts
│   ├── init-shard1.sql              # Schema + data: users, videos (ID genap: 2,4,6…)
│   └── init-shard2.sql              # Schema + data: videos (ID ganjil: 1,3,5…)
│
├── scripts/                         # Utility & demo scripts
│   ├── deploy.sh                    # Build images + docker stack deploy
│   ├── setup-test-data.sh           # Buat dummy video file (pakai dd)
│   ├── backup.sh                    # pg_basebackup kedua shard (terjadwal)
│   ├── init-database.sql            # Combined schema (reference)
│   ├── week1-simulate-failure.sh    # Docker node drain → simulasi W1
│   └── week4-kill-backend.sh        # docker service scale backend=0 → W4
│
├── monitoring/
│   └── metrics.sh                   # Dashboard: node ls, service ls, docker stats
│
├── week1/                           # Week 1: Disaster Recovery
│   ├── README.md                    # Instruksi lengkap + indikator sukses
│   └── load-test-week1.js           # k6: 500 VU, 7 menit, catalog/search/video
│
├── week2/                           # Week 2: Auto-Scaling
│   ├── README.md
│   ├── autoscaler.py                # CPU-based scaler (>70% up, <30% down, cooldown 60s)
│   └── load-test-week2.js           # k6: 1 → 1000 VU bertahap
│
├── week3/                           # Week 3: Resource Isolation
│   ├── README.md
│   ├── docker-compose-week3.yml     # Single-host deploy dengan resource limits
│   └── load-test-week3.js           # k6: 1000 VU brutal (sustained 3 menit)
│
├── week4/                           # Week 4: Partial Failure
│   ├── README.md
│   └── load-test-week4.js           # k6: catalog + playback, hitung graceful 503
│
├── week5/                           # Week 5: Redis Caching + Sharding
│   ├── README.md
│   └── load-test-week5.js           # k6: 2 scenario (no_cache vs with_cache, A/B)
│
└── week6/                           # Week 6: CDN Simulation
    ├── README.md
    ├── docker-compose-cdn.yml       # Origin (:8082) + Edge (:8083) stack
    ├── nginx-origin.conf            # Origin: serve file langsung, no-cache header
    ├── nginx-edge.conf              # Edge: proxy_cache, X-Cache-Status header
    ├── load-test-week6.js           # k6: Origin vs Edge (2 scenario A/B)
    └── files/
        └── .gitkeep                 # Placeholder; isi via setup-test-data.sh
```

---

## 🔄 Alur Data (Data Flow)

### Operasi Normal
```
Browser / k6
  │
  ▼ :8080
Swarm Ingress (routing mesh)
  │  Round-robin ke 3 replika Frontend
  ▼
Frontend Nginx
  │  Static: /  → HTML/CSS/JS langsung
  │  API:   /api/* → proxy ke backend:3001
  ▼
Backend Express (salah satu dari 2 replika)
  │
  ├─► Redis GET "catalog:all"
  │     HIT  ──────────────────► return JSON (< 50ms)
  │     MISS ──► Shard Router
  │               │
  │               ├─► Shard 1 (video_id mod 2 = 0) · Node 1
  │               └─► Shard 2 (video_id mod 2 = 1) · Node 2
  │                     │
  │               Merge hasil kedua shard
  │               Redis SET TTL 60s
  └─────────────────────────────► return JSON
```

### Week 4: Backend Mati (Graceful Degradation)
```
Browser
  ▼
Frontend Nginx (tetap hidup)
  ├── GET /           → 200 OK — HTML tetap serve
  └── GET /api/*      → Backend DOWN
                          Nginx proxy_intercept_errors
                          @backend_unavailable handler
                          → 503 JSON {"canBrowse":true}
                          
Frontend JS menangkap error:
  - Katalog: tampil data fallback statis
  - Banner warning: "Playback sementara tidak tersedia"
  - Tombol play: disabled / alert informatif
```

### Week 5: Cache Flow
```
Request ke /api/catalog
  │
  ▼
Redis GET "catalog:all"
  │
  ├── HIT (setelah 60s pertama) ─────► 200 OK · source:"cache" · < 25ms
  │
  └── MISS (pertama kali / TTL expired)
        │
        ▼
  Promise.all([shard1Pool.query(), shard2Pool.query()])
        │
        ▼
  Redis SET "catalog:all" EX 60
        │
        ▼
  200 OK · source:"database" · ~500-2000ms
```

### Week 6: CDN Flow
```
k6 → Edge :8083
       │
       ├── Cache HIT (sesudah warm-up)
       │     X-Cache-Status: HIT
       │     Serve dari /var/cache/nginx (disk/RAM)
       │     Origin network I/O: 0 KB ← INILAH yang dibuktikan
       │
       └── Cache MISS (pertama kali per file)
             proxy_pass → Origin :8082
             Baca file dari /usr/share/nginx/html
             Simpan ke edge-cache volume
             X-Cache-Status: MISS
```

---

## 🏗️ Komponen & Tanggung Jawab

### Frontend (Nginx)
| Aspek | Detail |
|-------|--------|
| Image | nginx:1.25-alpine |
| Replika | 3 (W1-W4), dapat scale 1-10 (W2) |
| Resource limit | 0.5 CPU · 256 MiB |
| Fungsi | Static SPA, reverse proxy ke backend |
| Health check | `GET /health` → 200 JSON |
| Week khusus | W3 (resource limit), W4 (error page) |

### Backend (Express)
| Aspek | Detail |
|-------|--------|
| Image | node:18-alpine |
| Replika | 2 (default), scale 0 untuk W4 |
| Auth | JWT cookie (httpOnly) |
| Fungsi | API: auth, catalog, playback, playlist, favorites |
| Health check | `GET /health` → 200 JSON |
| Week khusus | W4 (graceful 503), W5 (Redis + shard router) |

### PostgreSQL Shards
| Aspek | Shard 1 | Shard 2 |
|-------|---------|---------|
| Primary | Node 1 (Manager) | Node 2 (Worker) |
| Standby | Node 3 (Worker) | Node 1 (Manager) |
| Data | Users + Video ID genap (0,2,4…) | Video ID ganjil (1,3,5…) |
| Resource | 0.5 CPU · 256 MiB | 0.5 CPU · 256 MiB |
| Replication | Streaming replication | Streaming replication |

### Redis
| Aspek | Detail |
|-------|--------|
| Image | redis:7-alpine |
| Replika | 1 (Node 1 Manager) |
| TTL default | 60 detik |
| Eviction | allkeys-lru |
| Cache keys | `catalog:all`, `video:{id}`, `genre:{g}`, `search:{q}` |
| Week | W5 (caching A/B) |

---

## 📦 Docker Images

| Image | Base | Estimasi Size |
|-------|------|--------------|
| streamfix-frontend | nginx:1.25-alpine | ~25 MB |
| streamfix-backend | node:18-alpine | ~160 MB |
| postgres:15-alpine | alpine | ~230 MB |
| redis:7-alpine | alpine | ~30 MB |

---

## 🌐 Jaringan

### Overlay Network: `streamfix-net`
- Driver: overlay (multi-host, dienkripsi Swarm)
- Semua service berkomunikasi via nama service (DNS Swarm)
- Contoh: backend terhubung ke `postgres-shard1-primary:5432`

### CDN Network: `cdn-net`
- Driver: bridge (single host, Week 6 saja)
- Origin & Edge terhubung via nama container

---

## 💾 Volume Persistence

| Volume | Isi | Node |
|--------|-----|------|
| `postgres-shard1-data` | DB Shard 1 primary | Node 1 |
| `postgres-shard1-standby-data` | DB Shard 1 standby | Node 3 |
| `postgres-shard2-data` | DB Shard 2 primary | Node 2 |
| `postgres-shard2-standby-data` | DB Shard 2 standby | Node 1 |
| `redis-data` | Redis AOF persistence | Node 1 |
| `pg-backup` | pg_basebackup output | Node 3 |
| `media-files` | File video backend | Semua worker |
| `edge-cache` | Nginx proxy cache (W6) | Node 1 |

---

## 🧪 Testing

### Load Test per Week
| Week | File | VU | Durasi | Fokus |
|------|------|----|--------|-------|
| W1 | `week1/load-test-week1.js` | 500 | 7 menit | Failover saat node down |
| W2 | `week2/load-test-week2.js` | 1→1000 | 7 menit | Response time vs replika |
| W3 | `week3/load-test-week3.js` | 1000 | 4 menit | CPU cap di docker stats |
| W4 | `week4/load-test-week4.js` | 1000 | 5 menit | Graceful 503 rate |
| W5 | `week5/load-test-week5.js` | 1000 | 7 menit | Cache hit rate, DB CPU |
| W6 | `week6/load-test-week6.js` | 1000 | 5 menit | Origin net I/O vs Edge |

### Manual Verification
```bash
# Health checks
curl http://192.168.56.102:8080/health
curl http://192.168.56.102:8080/api/catalog

# Cache status
docker exec $(docker ps -q -f name=streamfix_redis) redis-cli INFO stats | grep keyspace

# DB shard data
docker exec -it $(docker ps -q -f name=shard1-primary) \
  psql -U streamfix -d streamfix_shard1 -c "SELECT id, title FROM videos;"
```
